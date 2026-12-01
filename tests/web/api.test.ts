import { describe, expect, it } from 'vitest';
import { criarApi, ErroApi, type Fetch } from '../../src/web/api';

const resposta = (status: number, corpo: unknown): Response =>
  new Response(typeof corpo === 'string' ? corpo : JSON.stringify(corpo), { status });

describe('cliente da API', () => {
  it('lê o domínio com GET', async () => {
    const chamadas: { url: string; init?: RequestInit }[] = [];
    const buscar: Fetch = async (url, init) => {
      chamadas.push({ url, init });
      return resposta(200, { grafo: { conceitos: [] } });
    };
    const dominio = await criarApi(buscar).dominio();
    expect(dominio.grafo.conceitos).toEqual([]);
    expect(chamadas[0]).toEqual({ url: '/api/dominio', init: undefined });
  });

  it('envia o relato como JSON com estado, sessão e texto', async () => {
    let corpo: unknown;
    const buscar: Fetch = async (_url, init) => {
      corpo = JSON.parse(String(init?.body));
      return resposta(200, { ok: true });
    };
    const estado = { notas: { C4: 5 }, casosFeitos: [] };
    const sessao = { conceito: 'C4', casoId: 'C4-01', dicasUsadas: 0, tentativas: 0, parcialUsado: false, herdadosPenalizados: [], encerrada: false };
    await criarApi(buscar).enviarRelato(estado, sessao, 'meu relato');
    expect(corpo).toEqual({ estado, sessao, relato: 'meu relato' });
  });

  it('transforma erro da API em ErroApi com a mensagem pronta do servidor', async () => {
    const buscar: Fetch = async () =>
      resposta(503, { erro: 'llm_indisponivel', mensagem: 'O tutor não respondeu. Tente de novo.' });
    const erro = await criarApi(buscar).dominio().catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(ErroApi);
    expect(erro).toMatchObject({ codigo: 'llm_indisponivel', status: 503, message: 'O tutor não respondeu. Tente de novo.' });
  });

  it('avisa que a nota não mudou quando não consegue falar com o servidor', async () => {
    const buscar: Fetch = async () => {
      throw new TypeError('Failed to fetch');
    };
    const erro = await criarApi(buscar).dominio().catch((e: unknown) => e);
    expect(erro).toMatchObject({ codigo: 'sem_servidor', status: 0 });
    expect((erro as Error).message).toContain('nota não foi alterada');
  });

  it('trata resposta que não é JSON como falha, sem quebrar', async () => {
    const buscar: Fetch = async () => resposta(502, '<html>Bad gateway</html>');
    const erro = await criarApi(buscar).dominio().catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(ErroApi);
    expect(erro).toMatchObject({ status: 502, codigo: 'desconhecido' });
  });
});
