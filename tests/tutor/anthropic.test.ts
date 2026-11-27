import { describe, expect, it, vi } from 'vitest';
import {
  avaliarRelato,
  ClienteAnthropic,
  criarClienteDoAmbiente,
  ESQUEMA_RESPOSTA,
  MODELO_PADRAO,
  type SdkAnthropic,
} from '../../src/tutor/index';
import { casoC4, conceitoC4, RELATO_BOM, RESPOSTA_TUDO_CERTO, rubricaC4 } from './helpers';

type Resposta = { stop_reason: string | null; content: Array<{ type: string; text?: string }> };

/** SDK falso: registra a requisição e devolve a resposta programada. Sem rede. */
function sdkFalso(resposta: Resposta | Error) {
  const create = vi.fn((_params: unknown, _opcoes?: unknown) =>
    resposta instanceof Error ? Promise.reject(resposta) : Promise.resolve(resposta),
  );
  const sdk = { messages: { create } } as unknown as SdkAnthropic;
  return { sdk, create };
}

const pedido = { system: 'SISTEMA', user: 'USUARIO' };
const texto = (t: string): Resposta => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: t }] });

describe('ClienteAnthropic: requisição', () => {
  it('usa o modelo informado, o prompt e a saída estruturada com o esquema do contrato', async () => {
    const { sdk, create } = sdkFalso(texto('{}'));
    await new ClienteAnthropic({ sdk, modelo: 'claude-haiku-5-5' }).completar(pedido);

    const params = create.mock.calls[0]![0] as Record<string, unknown>;
    expect(params.model).toBe('claude-haiku-5-5');
    expect(params.system).toBe('SISTEMA');
    expect(params.messages).toEqual([{ role: 'user', content: 'USUARIO' }]);
    expect(params.max_tokens).toBeGreaterThanOrEqual(4000);
    expect(params.output_config).toMatchObject({
      format: { type: 'json_schema', schema: ESQUEMA_RESPOSTA },
    });
  });

  it('usa o modelo padrão quando nenhum é informado', async () => {
    const { sdk, create } = sdkFalso(texto('{}'));
    await new ClienteAnthropic({ sdk }).completar(pedido);
    expect((create.mock.calls[0]![0] as { model: string }).model).toBe(MODELO_PADRAO);
    expect(MODELO_PADRAO).toBe('claude-sonnet-5-5');
  });

  it('não envia parâmetros que esses modelos rejeitam (temperature, top_p, top_k, thinking desligado, prefill)', async () => {
    const { sdk, create } = sdkFalso(texto('{}'));
    await new ClienteAnthropic({ sdk }).completar(pedido);
    const params = create.mock.calls[0]![0] as Record<string, unknown>;
    for (const proibido of ['temperature', 'top_p', 'top_k', 'thinking', 'tool_choice']) {
      expect(params).not.toHaveProperty(proibido);
    }
    expect((params.messages as Array<{ role: string }>).at(-1)?.role).toBe('user');
  });

  it('repassa o sinal de cancelamento ao SDK', async () => {
    const { sdk, create } = sdkFalso(texto('{}'));
    const controller = new AbortController();
    await new ClienteAnthropic({ sdk }).completar({ ...pedido, signal: controller.signal });
    expect(create.mock.calls[0]![1]).toMatchObject({ signal: controller.signal });
  });
});

describe('ClienteAnthropic: resposta', () => {
  it('devolve o texto do bloco de texto', async () => {
    const { sdk } = sdkFalso(texto('{"a":1}'));
    expect(await new ClienteAnthropic({ sdk }).completar(pedido)).toBe('{"a":1}');
  });

  it('ignora blocos que não são texto (thinking) e junta os de texto', async () => {
    const { sdk } = sdkFalso({
      stop_reason: 'end_turn',
      content: [{ type: 'thinking' }, { type: 'text', text: '{"a":' }, { type: 'text', text: '1}' }],
    });
    expect(await new ClienteAnthropic({ sdk }).completar(pedido)).toBe('{"a":1}');
  });

  it('recusa do modelo (stop_reason refusal) vira erro, que o avaliador trata como falha do LLM', async () => {
    const { sdk } = sdkFalso({ stop_reason: 'refusal', content: [] });
    await expect(new ClienteAnthropic({ sdk }).completar(pedido)).rejects.toThrow(/recus/i);
  });

  it('erro do SDK é propagado', async () => {
    const { sdk } = sdkFalso(new Error('401'));
    await expect(new ClienteAnthropic({ sdk }).completar(pedido)).rejects.toThrow('401');
  });
});

describe('ClienteAnthropic dentro do avaliador', () => {
  const entrada = { caso: casoC4, conceito: conceitoC4, rubrica: rubricaC4, dicasUsadas: 0, relato: RELATO_BOM };

  it('resposta boa do modelo vira avaliação válida', async () => {
    const { sdk } = sdkFalso(texto(RESPOSTA_TUDO_CERTO));
    const r = await avaliarRelato(entrada, { cliente: new ClienteAnthropic({ sdk }) });
    expect(r.ok && r.resposta.criteriosAtendidos).toEqual([1, 2, 3]);
  });

  it('recusa do modelo vira falha com mensagem fixa, sem alterar nada', async () => {
    const { sdk, create } = sdkFalso({ stop_reason: 'refusal', content: [] });
    const r = await avaliarRelato(entrada, { cliente: new ClienteAnthropic({ sdk }) });
    expect(r).toMatchObject({ ok: false, erro: 'llm_indisponivel' });
    expect(create).toHaveBeenCalledTimes(2);
  });
});

describe('criarClienteDoAmbiente', () => {
  it('exige ANTHROPIC_API_KEY e explica onde configurar', () => {
    expect(() => criarClienteDoAmbiente({})).toThrow(/ANTHROPIC_API_KEY/);
    expect(() => criarClienteDoAmbiente({ ANTHROPIC_API_KEY: '' })).toThrow(/\.env/);
  });

  it('lê o modelo de LLM_MODEL, com o padrão claude-sonnet-5-5', () => {
    expect(criarClienteDoAmbiente({ ANTHROPIC_API_KEY: 'chave-de-teste' }).modelo).toBe(
      'claude-sonnet-5-5',
    );
    expect(
      criarClienteDoAmbiente({ ANTHROPIC_API_KEY: 'chave-de-teste', LLM_MODEL: 'claude-haiku-5-5' })
        .modelo,
    ).toBe('claude-haiku-5-5');
    expect(
      criarClienteDoAmbiente({ ANTHROPIC_API_KEY: 'chave-de-teste', LLM_MODEL: '  ' }).modelo,
    ).toBe('claude-sonnet-5-5');
  });

  it('a mensagem de erro nunca contém a chave', () => {
    try {
      criarClienteDoAmbiente({ ANTHROPIC_API_KEY: '' });
    } catch (e) {
      expect(String(e)).not.toMatch(/sk-ant/);
    }
  });
});
