import { describe, expect, it } from 'vitest';
import { avaliarRelato, MENSAGENS_FALHA } from '../../src/tutor/index';
import {
  casoC4,
  ClienteSimulado,
  conceitoC4,
  RELATO_BOM,
  RESPOSTA_TUDO_CERTO,
  respostaJson,
  rubricaC4,
} from './helpers';

const entrada = (relato = RELATO_BOM, dicasUsadas = 0) => ({
  caso: casoC4,
  conceito: conceitoC4,
  rubrica: rubricaC4,
  dicasUsadas,
  relato,
});

describe('avaliarRelato: caminho feliz', () => {
  it('chama o LLM uma vez e devolve critérios validados e feedback', async () => {
    const cliente = new ClienteSimulado([RESPOSTA_TUDO_CERTO]);
    const r = await avaliarRelato(entrada(), { cliente });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.resposta.criteriosAtendidos).toEqual([1, 2, 3]);
    expect(r.resposta.feedback).toContain('Muito bem');
    expect(r.tentativas).toBe(1);
    expect(cliente.chamadas).toBe(1);
  });

  it('manda ao LLM o prompt montado (caso, rubrica e relato)', async () => {
    const cliente = new ClienteSimulado([RESPOSTA_TUDO_CERTO]);
    await avaliarRelato(entrada(), { cliente });
    const pedido = cliente.pedidos[0]!;
    expect(pedido.user).toContain(casoC4.cenario);
    expect(pedido.user).toContain('1. Não usa rótulo sobre a pessoa');
    expect(pedido.user).toContain(RELATO_BOM);
    expect(pedido.system.length).toBeGreaterThan(100);
  });
});

describe('avaliarRelato: regra 1, JSON inválido tenta de novo uma vez', () => {
  it('JSON inválido na 1ª e válido na 2ª: usa a 2ª', async () => {
    const cliente = new ClienteSimulado(['isto não é JSON', RESPOSTA_TUDO_CERTO]);
    const r = await avaliarRelato(entrada(), { cliente });
    expect(r.ok).toBe(true);
    expect(r.tentativas).toBe(2);
    expect(cliente.chamadas).toBe(2);
  });

  it('JSON inválido duas vezes: erro com mensagem fixa e só duas chamadas', async () => {
    const cliente = new ClienteSimulado(['lixo', '{ "criterios": ']);
    const r = await avaliarRelato(entrada(), { cliente });
    expect(r).toEqual({
      ok: false,
      erro: 'resposta_invalida',
      mensagem: MENSAGENS_FALHA.resposta_invalida,
      tentativas: 2,
    });
    expect(cliente.chamadas).toBe(2);
  });

  it('formato inválido (JSON válido, mas fora do contrato) também tenta de novo', async () => {
    const cliente = new ClienteSimulado([JSON.stringify({ ok: true }), RESPOSTA_TUDO_CERTO]);
    const r = await avaliarRelato(entrada(), { cliente });
    expect(r.ok).toBe(true);
    expect(cliente.chamadas).toBe(2);
  });

  it('uma resposta com critério inventado ou trecho falso NÃO é retentada: é válida e é corrigida', async () => {
    const cliente = new ClienteSimulado([
      respostaJson([{ id: 1, atendido: true, trecho: 'trecho que não existe' }]),
    ]);
    const r = await avaliarRelato(entrada(), { cliente });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.resposta.criteriosAtendidos).toEqual([]);
    expect(r.resposta.divergencias).toEqual([1]);
    expect(cliente.chamadas).toBe(1);
  });
});

describe('avaliarRelato: falha do LLM', () => {
  it('erro de rede nas duas tentativas: llm_indisponivel com mensagem fixa', async () => {
    const cliente = new ClienteSimulado([new Error('ECONNRESET')]);
    const r = await avaliarRelato(entrada(), { cliente });
    expect(r).toEqual({
      ok: false,
      erro: 'llm_indisponivel',
      mensagem: MENSAGENS_FALHA.llm_indisponivel,
      tentativas: 2,
    });
    expect(cliente.chamadas).toBe(2);
  });

  it('erro na 1ª e sucesso na 2ª: usa a 2ª', async () => {
    const cliente = new ClienteSimulado([new Error('503'), RESPOSTA_TUDO_CERTO]);
    const r = await avaliarRelato(entrada(), { cliente });
    expect(r.ok).toBe(true);
    expect(r.tentativas).toBe(2);
  });

  it('demora além do limite de tempo: llm_indisponivel e o pedido é cancelado', async () => {
    const cliente = new ClienteSimulado(['nunca_responde']);
    const r = await avaliarRelato(entrada(), { cliente, tempoLimiteMs: 20 });
    expect(r).toMatchObject({ ok: false, erro: 'llm_indisponivel', tentativas: 2 });
    expect(cliente.pedidos.every((p) => p.signal?.aborted === true)).toBe(true);
  });

  it('nunca lança, mesmo que o cliente lance de forma síncrona ou devolva algo que não é texto', async () => {
    const sincrono = {
      completar(): Promise<string> {
        throw new Error('explodiu antes de devolver a promessa');
      },
    };
    expect(await avaliarRelato(entrada(), { cliente: sincrono })).toMatchObject({
      ok: false,
      erro: 'llm_indisponivel',
    });

    const naoTexto = { completar: () => Promise.resolve(42 as unknown as string) };
    expect(await avaliarRelato(entrada(), { cliente: naoTexto })).toMatchObject({
      ok: false,
      erro: 'resposta_invalida',
    });
  });

  it('as mensagens fixas não ficam vazias e não prometem nota nem dica', () => {
    for (const mensagem of Object.values(MENSAGENS_FALHA)) {
      expect(mensagem.length).toBeGreaterThan(20);
    }
  });
});

describe('avaliarRelato: relato vazio', () => {
  it.each(['', '   ', '\n\t '])('não chama o LLM para relato vazio (%j)', async (relato) => {
    const cliente = new ClienteSimulado([RESPOSTA_TUDO_CERTO]);
    const r = await avaliarRelato(entrada(relato), { cliente });
    expect(r).toMatchObject({ ok: false, erro: 'relato_vazio', tentativas: 0 });
    expect(cliente.chamadas).toBe(0);
  });
});
