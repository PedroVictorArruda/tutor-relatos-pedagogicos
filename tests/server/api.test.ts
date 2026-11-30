import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { aplicarDiagnostico, type Notas } from '../../src/engine/index';
import { MENSAGENS_FALHA } from '../../src/tutor/index';
import { grafo, notasCom } from '../helpers';
import {
  ClienteSimulado,
  RELATO_BOM,
  RESPOSTA_TUDO_CERTO,
  respostaJson,
} from '../tutor/helpers';
import { dados, fecharTudo, subir } from './helpers';

afterEach(fecharTudo);

const estado = (notas: Record<string, number> = {}, casosFeitos: string[] = []) => ({
  notas: notasCom(notas),
  casosFeitos,
});

/** Resposta do LLM que dá os 3 critérios de C4 como não atendidos. */
const TUDO_ERRADO = (feedback = 'Tente apontar a ação observável.') =>
  respostaJson(
    [1, 2, 3].map((id) => ({ id, atendido: false, trecho: '' })),
    feedback,
  );

/** Resposta do LLM que mente: diz que tudo foi atendido, com trechos que o aluno não escreveu. */
const MENTIRA = respostaJson(
  [1, 2, 3].map((id) => ({ id, atendido: true, trecho: `frase inventada ${id}` })),
  'Parabéns, relato perfeito!',
);

const RELATO_C9 =
  'Antes, os dois brincavam. João empurrou Pedro e Pedro gritou "para!". Depois, a professora separou.';
/** C9 com o critério 1 (herdado de C4) não atendido. */
const C9_SEM_CRITERIO_1 = respostaJson(
  [
    { id: 1, atendido: false, trecho: '' },
    { id: 2, atendido: true, trecho: 'Pedro gritou "para!"' },
    { id: 3, atendido: true, trecho: 'Antes, os dois brincavam' },
    { id: 4, atendido: true, trecho: 'a professora separou' },
  ],
  'Cuidado com os rótulos.',
);

async function iniciarC4(api: Awaited<ReturnType<typeof subir>>, est = estado()) {
  const r = await api.post('/api/caso/iniciar', { conceito: 'C4', estado: est });
  expect(r.status).toBe(200);
  return r.json as { caso: { id: string }; sessao: Record<string, unknown> };
}

describe('infraestrutura', () => {
  it('GET /api/saude responde ok', async () => {
    const api = await subir(new ClienteSimulado([RESPOSTA_TUDO_CERTO]));
    const r = await api.get('/api/saude');
    expect(r.status).toBe(200);
    expect(r.json).toEqual({ ok: true });
  });

  it('rota que não existe: 404 em JSON', async () => {
    const api = await subir(new ClienteSimulado([RESPOSTA_TUDO_CERTO]));
    const r = await api.get('/api/nao-existe');
    expect(r.status).toBe(404);
    expect(r.json.erro).toBe('nao_encontrado');
  });

  it('JSON malformado: 400 em JSON, sem detalhes internos', async () => {
    const api = await subir(new ClienteSimulado([RESPOSTA_TUDO_CERTO]));
    const r = await api.post('/api/diagnostico', '{ "respostas": [');
    expect(r.status).toBe(400);
    expect(r.json.erro).toBe('requisicao_invalida');
    expect(r.texto).not.toMatch(/SyntaxError|node_modules|at .*\.js/);
  });

  it('corpo que não é um objeto: 400', async () => {
    const api = await subir(new ClienteSimulado([RESPOSTA_TUDO_CERTO]));
    expect((await api.post('/api/diagnostico', '[1,2]')).status).toBe(400);
    expect((await api.post('/api/caso/dica', '"oi"')).status).toBe(400);
  });
});

describe('GET /api/dominio', () => {
  it('entrega grafo, rubricas, questões, casos por conceito e limiares', async () => {
    const api = await subir(new ClienteSimulado([RESPOSTA_TUDO_CERTO]));
    const r = await api.get('/api/dominio');
    expect(r.status).toBe(200);
    expect(r.json.grafo.conceitos).toHaveLength(12);
    expect(r.json.rubricas.map((x: { conceito: string }) => x.conceito)).toEqual(['C4', 'C9']);
    expect(r.json.casosPorConceito).toEqual({ C4: 3, C9: 1 });
    expect(r.json.limiares).toEqual({ iniciante: 30, liberado: 50, dominado: 70 });
    expect(r.json.conteudoDeExemplo).toEqual([]);
    expect(r.json.diagnostico).toHaveLength(3);
  });

  it('as questões do diagnóstico saem sem a resposta correta', async () => {
    const api = await subir(new ClienteSimulado([RESPOSTA_TUDO_CERTO]));
    const { json } = await api.get('/api/dominio');
    for (const q of json.diagnostico) {
      expect(Object.keys(q).sort()).toEqual(['alternativas', 'conceito', 'id', 'pergunta']);
    }
  });

  it('não vaza dicas nem relato modelo dos casos', async () => {
    const api = await subir(new ClienteSimulado([RESPOSTA_TUDO_CERTO]));
    const { texto } = await api.get('/api/dominio');
    expect(texto).not.toMatch(/DICA1-|DICA2-|RELATO-MODELO/);
    expect(texto).not.toMatch(/relato_modelo|dica_1|dica_2/);
  });
});

describe('POST /api/diagnostico', () => {
  it('corrige as respostas e calcula as notas pelo motor', async () => {
    const api = await subir(new ClienteSimulado([RESPOSTA_TUDO_CERTO]));
    const r = await api.post('/api/diagnostico', {
      respostas: [
        { questao: 'D1', escolha: 1 },
        { questao: 'D2', escolha: 0 },
        { questao: 'D3', escolha: 0 }, // errada
      ],
    });
    expect(r.status).toBe(200);
    const esperado = aplicarDiagnostico(grafo, notasCom({}), [
      { conceito: 'C2', acertou: true },
      { conceito: 'C4', acertou: true },
      { conceito: 'C9', acertou: false },
    ]);
    expect(r.json.estado).toEqual({ notas: esperado, casosFeitos: [] });
    expect(r.json.resultados).toEqual([
      { questao: 'D1', conceito: 'C2', acertou: true },
      { questao: 'D2', conceito: 'C4', acertou: true },
      { questao: 'D3', conceito: 'C9', acertou: false },
    ]);
    expect(r.json.recomendado).toBe('C1');
  });

  it('tudo errado ou sem respostas: todas as notas em 0', async () => {
    const api = await subir(new ClienteSimulado([RESPOSTA_TUDO_CERTO]));
    const r = await api.post('/api/diagnostico', { respostas: [] });
    expect(r.status).toBe(200);
    expect(Object.values(r.json.estado.notas).every((n) => n === 0)).toBe(true);
  });

  it.each([
    ['questão que não existe', { respostas: [{ questao: 'D99', escolha: 0 }] }],
    ['escolha fora do intervalo', { respostas: [{ questao: 'D1', escolha: 9 }] }],
    ['escolha que não é inteiro', { respostas: [{ questao: 'D1', escolha: '1' }] }],
    ['questão repetida', { respostas: [{ questao: 'D1', escolha: 1 }, { questao: 'D1', escolha: 1 }] }],
    ['respostas que não é lista', { respostas: 'D1' }],
    ['sem o campo respostas', {}],
  ])('rejeita %s com 400', async (_nome, corpo) => {
    const api = await subir(new ClienteSimulado([RESPOSTA_TUDO_CERTO]));
    const r = await api.post('/api/diagnostico', corpo);
    expect(r.status).toBe(400);
    expect(r.json.erro).toBe('requisicao_invalida');
  });
});

describe('POST /api/caso/iniciar', () => {
  it('devolve o primeiro caso do conceito, só com cenário e pergunta, e a sessão nova', async () => {
    const api = await subir(new ClienteSimulado([RESPOSTA_TUDO_CERTO]));
    const r = await api.post('/api/caso/iniciar', { conceito: 'C4', estado: estado() });
    expect(r.status).toBe(200);
    expect(Object.keys(r.json.caso).sort()).toEqual(['cenario', 'conceito', 'id', 'pergunta']);
    expect(r.json.caso.id).toBe('C4-01');
    expect(r.json.sessao).toEqual({
      conceito: 'C4',
      casoId: 'C4-01',
      dicasUsadas: 0,
      tentativas: 0,
      parcialUsado: false,
      herdadosPenalizados: [],
      encerrada: false,
    });
    expect(r.texto).not.toMatch(/DICA1-|DICA2-|RELATO-MODELO/);
  });

  it('não repete casos já feitos', async () => {
    const api = await subir(new ClienteSimulado([RESPOSTA_TUDO_CERTO]));
    const r = await api.post('/api/caso/iniciar', {
      conceito: 'C4',
      estado: estado({}, ['C4-01', 'C4-02']),
    });
    expect(r.json.caso.id).toBe('C4-03');
  });

  it('quando os casos acabam, avisa e não repete', async () => {
    const api = await subir(new ClienteSimulado([RESPOSTA_TUDO_CERTO]));
    const r = await api.post('/api/caso/iniciar', {
      conceito: 'C4',
      estado: estado({}, ['C4-01', 'C4-02', 'C4-03']),
    });
    expect(r.status).toBe(200);
    expect(r.json.esgotado).toBe(true);
    expect(r.json.mensagem).toMatch(/casos/i);
    expect(r.json.caso).toBeUndefined();
    expect(r.json.sessao).toBeUndefined();
  });

  it('conceito que ainda não tem nenhum caso também avisa', async () => {
    const api = await subir(new ClienteSimulado([RESPOSTA_TUDO_CERTO]));
    const r = await api.post('/api/caso/iniciar', { conceito: 'C1', estado: estado() });
    expect(r.status).toBe(200);
    expect(r.json.esgotado).toBe(true);
  });

  it('sugere revisar pré-requisitos abaixo de 50, mas não bloqueia', async () => {
    const api = await subir(new ClienteSimulado([RESPOSTA_TUDO_CERTO]));
    const fraco = await api.post('/api/caso/iniciar', { conceito: 'C4', estado: estado({ C2: 80 }) });
    expect(fraco.json.caso.id).toBe('C4-01'); // não bloqueou
    expect(fraco.json.sugestaoRevisao).toEqual(['C3']); // C2 está bem, C3 está em 0

    const bem = await api.post('/api/caso/iniciar', {
      conceito: 'C4',
      estado: estado({ C2: 60, C3: 50 }),
    });
    expect(bem.json.sugestaoRevisao).toEqual([]);
  });

  it.each([
    ['conceito que não existe', { conceito: 'C99', estado: estado() }],
    ['sem conceito', { estado: estado() }],
    ['sem estado', { conceito: 'C4' }],
    ['nota acima de 100', { conceito: 'C4', estado: estado({ C4: 101 }) }],
    ['nota negativa', { conceito: 'C4', estado: estado({ C4: -1 }) }],
    ['nota que não é número', { conceito: 'C4', estado: { notas: { C4: '50' }, casosFeitos: [] } }],
    ['nota de conceito desconhecido', { conceito: 'C4', estado: { notas: { C77: 10 }, casosFeitos: [] } }],
    ['casosFeitos com caso desconhecido', { conceito: 'C4', estado: estado({}, ['C4-77']) }],
    ['casosFeitos que não é lista', { conceito: 'C4', estado: { notas: {}, casosFeitos: 'C4-01' } }],
  ])('rejeita %s com 400', async (_nome, corpo) => {
    const api = await subir(new ClienteSimulado([RESPOSTA_TUDO_CERTO]));
    const r = await api.post('/api/caso/iniciar', corpo);
    expect(r.status).toBe(400);
    expect(r.json.erro).toBe('requisicao_invalida');
  });
});

describe('POST /api/caso/dica', () => {
  it('antes de tentar: dica 1, depois dica 2, depois indisponível (e nunca o relato modelo)', async () => {
    const api = await subir(new ClienteSimulado([RESPOSTA_TUDO_CERTO]));
    const { sessao } = await iniciarC4(api);

    const d1 = await api.post('/api/caso/dica', { sessao });
    expect(d1.json).toMatchObject({ acao: 'nova_dica', numeroDica: 1 });
    expect(d1.json.texto).toContain('DICA1-C4-01');
    expect(d1.json.sessao.dicasUsadas).toBe(1);

    const d2 = await api.post('/api/caso/dica', { sessao: d1.json.sessao });
    expect(d2.json).toMatchObject({ acao: 'nova_dica', numeroDica: 2 });
    expect(d2.json.texto).toContain('DICA2-C4-01');

    const d3 = await api.post('/api/caso/dica', { sessao: d2.json.sessao });
    expect(d3.json).toMatchObject({ acao: 'indisponivel', numeroDica: null, texto: null });
    expect(d3.json.sessao.dicasUsadas).toBe(2);

    for (const r of [d1, d2, d3]) expect(r.texto).not.toContain('RELATO-MODELO');
  });

  it('depois de um relato que falhou só reexibe a última dica, sem gastar outra', async () => {
    const api = await subir(new ClienteSimulado([TUDO_ERRADO()]));
    const { sessao } = await iniciarC4(api);
    const falhou = await api.post('/api/caso/relato', { estado: estado(), sessao, relato: 'Joãozinho é agressivo.' });
    expect(falhou.json.sessao.dicasUsadas).toBe(1);

    const r = await api.post('/api/caso/dica', { sessao: falhou.json.sessao });
    expect(r.json).toMatchObject({ acao: 'reexibir', numeroDica: 1 });
    expect(r.json.texto).toContain('DICA1-C4-01');
    expect(r.json.sessao.dicasUsadas).toBe(1);
  });

  it.each([
    ['sem sessão', {}],
    ['dicasUsadas acima do máximo', { sessao: { conceito: 'C4', casoId: 'C4-01', dicasUsadas: 7, tentativas: 0, parcialUsado: false, herdadosPenalizados: [], encerrada: false } }],
    ['caso que não existe', { sessao: { conceito: 'C4', casoId: 'C4-99', dicasUsadas: 0, tentativas: 0, parcialUsado: false, herdadosPenalizados: [], encerrada: false } }],
    ['caso de outro conceito', { sessao: { conceito: 'C4', casoId: 'C9-01', dicasUsadas: 0, tentativas: 0, parcialUsado: false, herdadosPenalizados: [], encerrada: false } }],
    ['sessão sem caso', { sessao: { conceito: 'C4', casoId: null, dicasUsadas: 0, tentativas: 0, parcialUsado: false, herdadosPenalizados: [], encerrada: false } }],
    ['campo com tipo errado', { sessao: { conceito: 'C4', casoId: 'C4-01', dicasUsadas: 0, tentativas: 0, parcialUsado: 'não', herdadosPenalizados: [], encerrada: false } }],
  ])('rejeita %s com 400', async (_nome, corpo) => {
    const api = await subir(new ClienteSimulado([RESPOSTA_TUDO_CERTO]));
    const r = await api.post('/api/caso/dica', corpo);
    expect(r.status).toBe(400);
    expect(r.json.erro).toBe('requisicao_invalida');
  });
});

describe('POST /api/caso/relato', () => {
  it('relato correto de primeira: +20, caso concluído e marcado como feito', async () => {
    const cliente = new ClienteSimulado([RESPOSTA_TUDO_CERTO]);
    const api = await subir(cliente);
    const { sessao } = await iniciarC4(api);
    const r = await api.post('/api/caso/relato', { estado: estado(), sessao, relato: RELATO_BOM });

    expect(r.status).toBe(200);
    expect(r.json.classificacao).toBe('correto');
    expect(r.json.proximaAcao).toBe('concluido');
    expect(r.json.numeroDica).toBeNull();
    expect(r.json.estado.notas.C4).toBe(20);
    expect(r.json.estado.casosFeitos).toEqual(['C4-01']);
    expect(r.json.sessao.encerrada).toBe(true);
    expect(r.json.feedback).toContain('Muito bem');
    expect(r.json.relatoModelo).toBeNull();
    expect(r.json.mudancas).toEqual([{ conceito: 'C4', delta: 20, motivo: 'relato_correto' }]);
    expect(r.json.revisar).toEqual([]);
    expect(r.json.recomendado).toBe('C1');
    expect(r.json.criterios).toEqual([
      { id: 1, texto: 'Não usa rótulo sobre a pessoa', herdado_de: null, atendido: true, trecho: 'Joãozinho puxou o carrinho da mão de Maria' },
      { id: 2, texto: 'Descreve a ação observável', herdado_de: null, atendido: true, trecho: 'correu até o escorregador' },
      { id: 3, texto: 'Não atribui intenção', herdado_de: null, atendido: true, trecho: 'A professora o chamou duas vezes' },
    ]);
    expect(cliente.chamadas).toBe(1);
  });

  it('relato que falha com dicas disponíveis: nota não muda, libera a dica 1 com o feedback do LLM', async () => {
    const api = await subir(new ClienteSimulado([TUDO_ERRADO('Olhe a segunda frase.')]));
    const { sessao } = await iniciarC4(api);
    const r = await api.post('/api/caso/relato', {
      estado: estado({ C4: 40 }),
      sessao,
      relato: 'Joãozinho é agressivo.',
    });
    expect(r.status).toBe(200);
    expect(r.json.classificacao).toBe('incorreto');
    expect(r.json.proximaAcao).toBe('dica');
    expect(r.json.numeroDica).toBe(1);
    expect(r.json.estado.notas.C4).toBe(40);
    expect(r.json.estado.casosFeitos).toEqual([]); // caso ainda em andamento
    expect(r.json.sessao).toMatchObject({ dicasUsadas: 1, tentativas: 1, encerrada: false });
    expect(r.json.feedback).toBe('Olhe a segunda frase.');
    expect(r.json.relatoModelo).toBeNull();
  });

  it('LLM que mente (trechos inventados): nenhum ponto, e o feedback elogioso é trocado pela dica do caso', async () => {
    const api = await subir(new ClienteSimulado([MENTIRA]));
    const { sessao } = await iniciarC4(api);
    const r = await api.post('/api/caso/relato', { estado: estado({ C4: 40 }), sessao, relato: 'Joãozinho é terrível.' });

    expect(r.json.classificacao).toBe('incorreto');
    expect(r.json.estado.notas.C4).toBe(40);
    expect(r.json.feedback).toContain('DICA1-C4-01');
    expect(r.json.feedback).not.toContain('Parabéns');
    expect(r.json.criterios.every((c: { atendido: boolean }) => !c.atendido)).toBe(true);
  });

  it('depois das 2 dicas: −5, mostra o relato modelo e encerra; antes disso o modelo nunca aparece', async () => {
    const api = await subir(new ClienteSimulado([TUDO_ERRADO()]));
    const { sessao } = await iniciarC4(api);
    const corpo = (s: unknown, est: unknown) => ({ estado: est, sessao: s, relato: 'Joãozinho é agressivo.' });

    const r1 = await api.post('/api/caso/relato', corpo(sessao, estado({ C4: 20 })));
    const r2 = await api.post('/api/caso/relato', corpo(r1.json.sessao, r1.json.estado));
    expect(r1.json.numeroDica).toBe(1);
    expect(r2.json.numeroDica).toBe(2);
    expect(r1.texto).not.toContain('RELATO-MODELO');
    expect(r2.texto).not.toContain('RELATO-MODELO');

    const r3 = await api.post('/api/caso/relato', corpo(r2.json.sessao, r2.json.estado));
    expect(r3.json.proximaAcao).toBe('relato_modelo');
    expect(r3.json.relatoModelo).toContain('RELATO-MODELO-C4-01');
    expect(r3.json.estado.notas.C4).toBe(15);
    expect(r3.json.sessao.encerrada).toBe(true);
    expect(r3.json.estado.casosFeitos).toEqual(['C4-01']);
    expect(r3.json.mudancas).toEqual([
      { conceito: 'C4', delta: -5, motivo: 'relato_incorreto_apos_dicas' },
    ]);
  });

  it('pedir as 2 dicas antes de tentar e errar leva direto ao relato modelo', async () => {
    const api = await subir(new ClienteSimulado([TUDO_ERRADO()]));
    const { sessao } = await iniciarC4(api);
    const d1 = await api.post('/api/caso/dica', { sessao });
    const d2 = await api.post('/api/caso/dica', { sessao: d1.json.sessao });
    const r = await api.post('/api/caso/relato', {
      estado: estado({ C4: 20 }),
      sessao: d2.json.sessao,
      relato: 'Joãozinho é agressivo.',
    });
    expect(r.json.proximaAcao).toBe('relato_modelo');
    expect(r.json.estado.notas.C4).toBe(15);
  });

  it('critério herdado não atendido tira 5 do pré-requisito e sugere revisá-lo quando fica abaixo de 50', async () => {
    const api = await subir(new ClienteSimulado([C9_SEM_CRITERIO_1]));
    const ini = await api.post('/api/caso/iniciar', { conceito: 'C9', estado: estado({ C4: 50 }) });
    const r = await api.post('/api/caso/relato', {
      estado: estado({ C4: 50 }),
      sessao: ini.json.sessao,
      relato: RELATO_C9,
    });
    expect(r.status).toBe(200);
    expect(r.json.estado.notas.C4).toBe(45);
    expect(r.json.revisar).toEqual(['C4']);
    expect(r.json.mudancas).toContainEqual({ conceito: 'C4', delta: -5, motivo: 'criterio_herdado' });
    expect(r.json.criterios[0]).toMatchObject({ id: 1, herdado_de: 'C4', atendido: false });
  });

  it('é determinístico: a mesma requisição dá a mesma resposta (servidor sem estado)', async () => {
    const api = await subir(new ClienteSimulado([RESPOSTA_TUDO_CERTO]));
    const { sessao } = await iniciarC4(api);
    const corpo = { estado: estado({ C4: 10 }), sessao, relato: RELATO_BOM };
    const a = await api.post('/api/caso/relato', corpo);
    const b = await api.post('/api/caso/relato', corpo);
    expect(a.json).toEqual(b.json);
    expect(a.json.estado.notas.C4).toBe(30);
  });

  describe('falhas do LLM (a nota nunca muda e nenhum estado novo é devolvido)', () => {
    it('JSON inválido duas vezes: 502 com mensagem fixa', async () => {
      const cliente = new ClienteSimulado(['lixo', 'mais lixo']);
      const api = await subir(cliente);
      const { sessao } = await iniciarC4(api);
      const r = await api.post('/api/caso/relato', { estado: estado({ C4: 40 }), sessao, relato: RELATO_BOM });
      expect(r.status).toBe(502);
      expect(r.json).toEqual({ erro: 'resposta_invalida', mensagem: MENSAGENS_FALHA.resposta_invalida });
      expect(cliente.chamadas).toBe(2);
    });

    it('LLM fora do ar: 503 com mensagem fixa', async () => {
      const api = await subir(new ClienteSimulado([new Error('ECONNRESET')]));
      const { sessao } = await iniciarC4(api);
      const r = await api.post('/api/caso/relato', { estado: estado(), sessao, relato: RELATO_BOM });
      expect(r.status).toBe(503);
      expect(r.json).toEqual({ erro: 'llm_indisponivel', mensagem: MENSAGENS_FALHA.llm_indisponivel });
      expect(r.texto).not.toContain('ECONNRESET');
    });

    it('LLM que demora além do limite: 503', async () => {
      const api = await subir(new ClienteSimulado(['nunca_responde']), { tempoLimiteMs: 20 });
      const { sessao } = await iniciarC4(api);
      const r = await api.post('/api/caso/relato', { estado: estado(), sessao, relato: RELATO_BOM });
      expect(r.status).toBe(503);
    });

    it('um erro e depois sucesso: a nova tentativa é aproveitada', async () => {
      const api = await subir(new ClienteSimulado([new Error('503'), RESPOSTA_TUDO_CERTO]));
      const { sessao } = await iniciarC4(api);
      const r = await api.post('/api/caso/relato', { estado: estado(), sessao, relato: RELATO_BOM });
      expect(r.status).toBe(200);
      expect(r.json.estado.notas.C4).toBe(20);
    });
  });

  describe('entradas inválidas (o LLM nem é chamado)', () => {
    async function tentar(corpo: (sessao: unknown) => unknown, status = 400) {
      const cliente = new ClienteSimulado([RESPOSTA_TUDO_CERTO]);
      const api = await subir(cliente);
      const { sessao } = await iniciarC4(api);
      const r = await api.post('/api/caso/relato', corpo(sessao));
      expect(r.status).toBe(status);
      expect(cliente.chamadas).toBe(0);
      return r;
    }

    it('relato vazio ou só espaços', async () => {
      const r = await tentar((sessao) => ({ estado: estado(), sessao, relato: '   ' }));
      expect(r.json.erro).toBe('relato_vazio');
      expect(r.json.mensagem).toBe(MENSAGENS_FALHA.relato_vazio);
    });

    it('relato que não é texto', async () => {
      await tentar((sessao) => ({ estado: estado(), sessao, relato: 42 }));
    });

    it('relato grande demais (limita o gasto com o LLM)', async () => {
      const r = await tentar((sessao) => ({ estado: estado(), sessao, relato: 'a'.repeat(5001) }));
      expect(r.json.erro).toBe('requisicao_invalida');
    });

    it('caso já encerrado: 409', async () => {
      const r = await tentar(
        (sessao) => ({ estado: estado(), sessao: { ...(sessao as object), encerrada: true }, relato: RELATO_BOM }),
        409,
      );
      expect(r.json.erro).toBe('caso_encerrado');
    });

    it('sessão adulterada (dicas acima do máximo)', async () => {
      await tentar((sessao) => ({ estado: estado(), sessao: { ...(sessao as object), dicasUsadas: 9 }, relato: RELATO_BOM }));
    });

    it('sessão de um caso que não é do conceito dela', async () => {
      await tentar((sessao) => ({ estado: estado(), sessao: { ...(sessao as object), casoId: 'C9-01' }, relato: RELATO_BOM }));
    });

    it('estado com nota fora do intervalo', async () => {
      await tentar((sessao) => ({ estado: estado({ C4: 500 }), sessao, relato: RELATO_BOM }));
    });

    it('sem estado ou sem sessão', async () => {
      await tentar((sessao) => ({ sessao, relato: RELATO_BOM }));
      await tentar(() => ({ estado: estado(), relato: RELATO_BOM }));
    });
  });
});

describe('erros inesperados', () => {
  it('viram 500 genérico, sem vazar detalhes, e são registrados', async () => {
    // dados inconsistentes de propósito: caso de C1, que não tem rubrica
    const registros: string[] = [];
    const quebrado = {
      ...dados,
      casos: [
        ...dados.casos,
        { id: 'C1-01', conceito: 'C1', cenario: 'x', pergunta: 'y', dica_1: 'a', dica_2: 'b', relato_modelo: 'c' },
      ],
    };
    const api = await subir(new ClienteSimulado([RESPOSTA_TUDO_CERTO]), {
      dados: quebrado,
      registrar: (m) => registros.push(m),
    });
    const sessao = { conceito: 'C1', casoId: 'C1-01', dicasUsadas: 0, tentativas: 0, parcialUsado: false, herdadosPenalizados: [], encerrada: false };
    const r = await api.post('/api/caso/relato', { estado: estado(), sessao, relato: RELATO_BOM });
    expect(r.status).toBe(500);
    expect(r.json.erro).toBe('erro_interno');
    expect(r.texto).not.toMatch(/rubrica|C1-01|stack|at /i);
    expect(registros.join(' ')).toMatch(/rubrica/i);
  });
});

describe('jornada completa pela API (LLM simulado)', () => {
  it('quem já sabe: diagnóstico certo em C4 e dois relatos corretos de primeira chegam a 70', async () => {
    const api = await subir(new ClienteSimulado([RESPOSTA_TUDO_CERTO]));

    const diag = await api.post('/api/diagnostico', { respostas: [{ questao: 'D2', escolha: 0 }] });
    let est = diag.json.estado as { notas: Notas; casosFeitos: string[] };
    expect(est.notas.C4).toBe(30);
    expect(est.notas.C2).toBe(10);
    expect(est.notas.C3).toBe(10);

    for (const esperado of [50, 70]) {
      const ini = await api.post('/api/caso/iniciar', { conceito: 'C4', estado: est });
      const r = await api.post('/api/caso/relato', { estado: est, sessao: ini.json.sessao, relato: RELATO_BOM });
      est = r.json.estado;
      expect(est.notas.C4).toBe(esperado);
    }
    expect(est.casosFeitos).toEqual(['C4-01', 'C4-02']);
  });
});

describe('tela compilada', () => {
  it('serve a tela quando recebe a pasta, sem tirar o 404 em JSON da API', async () => {
    const pasta = mkdtempSync(join(tmpdir(), 'tela-'));
    try {
      writeFileSync(join(pasta, 'index.html'), '<!doctype html><title>Tela</title>');
      const api = await subir(new ClienteSimulado([RESPOSTA_TUDO_CERTO]), { pastaWeb: pasta });
      const tela = await api.get('/');
      expect(tela.status).toBe(200);
      expect(tela.texto).toContain('<title>Tela</title>');
      expect((await api.get('/api/saude')).json).toEqual({ ok: true });
      const naoExiste = await api.get('/api/nao-existe');
      expect(naoExiste.status).toBe(404);
      expect(naoExiste.json.erro).toBe('nao_encontrado');
    } finally {
      rmSync(pasta, { recursive: true, force: true });
    }
  });

  it('sem a pasta, a raiz não é servida', async () => {
    const api = await subir(new ClienteSimulado([RESPOSTA_TUDO_CERTO]));
    expect((await api.get('/')).status).toBe(404);
  });
});
