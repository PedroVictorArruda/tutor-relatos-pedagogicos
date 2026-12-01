import { describe, expect, it } from 'vitest';
import { aplicarRelato, iniciarCaso, type Notas } from '../../src/engine/index';
import { avaliarRelato } from '../../src/tutor/index';
import { grafo, notasCom, rubricas } from '../helpers';
import {
  casoC4,
  ClienteSimulado,
  conceitoC4,
  RELATO_BOM,
  RESPOSTA_TUDO_CERTO,
  respostaJson,
  rubricaC4,
} from './helpers';

/** Fluxo completo de um relato: avaliador (LLM validado) e depois motor. É o que o servidor fará. */
async function processar(notas: Notas, resposta: Array<string | Error>, relato = RELATO_BOM) {
  const cliente = new ClienteSimulado(resposta);
  const sessao = iniciarCaso('C4', casoC4.id);
  const avaliacao = await avaliarRelato(
    { caso: casoC4, conceito: conceitoC4, rubrica: rubricaC4, dicasUsadas: sessao.dicasUsadas, relato },
    { cliente },
  );
  if (!avaliacao.ok) return { avaliacao, notas };
  const resultado = aplicarRelato(grafo, rubricas, notas, sessao, avaliacao.resposta.criteriosAtendidos);
  return { avaliacao, resultado, notas: resultado.notas };
}

describe('um erro do LLM não muda a lógica do sistema', () => {
  it('relato bom, resposta correta do LLM: +20', async () => {
    const { notas, resultado } = await processar(notasCom({}), [RESPOSTA_TUDO_CERTO]);
    expect(resultado?.classificacao).toBe('correto');
    expect(notas.C4).toBe(20);
  });

  it('LLM diz que tudo foi atendido, mas inventa os trechos: nenhum ponto', async () => {
    const mentira = respostaJson(
      [
        { id: 1, atendido: true, trecho: 'frase que o aluno não escreveu' },
        { id: 2, atendido: true, trecho: 'outra frase que o aluno não escreveu' },
        { id: 3, atendido: true, trecho: 'mais uma frase inventada' },
      ],
      'Parabéns, relato perfeito!',
    );
    const { notas, resultado, avaliacao } = await processar(notasCom({ C4: 40 }), [mentira]);
    expect(resultado?.classificacao).toBe('incorreto');
    expect(notas.C4).toBe(40); // nada mudou: primeiro erro, ainda há dicas
    expect(resultado?.proximaAcao).toBe('dica');
    // a camada de cima fica sabendo que o feedback do LLM contradiz o veredito do código
    expect(avaliacao.ok && avaliacao.resposta.divergencias).toEqual([1, 2, 3]);
  });

  it('LLM inventa critérios extras: nada muda no resultado', async () => {
    const comExtras = respostaJson([
      { id: 1, atendido: true, trecho: 'Joãozinho puxou o carrinho' },
      { id: 2, atendido: true, trecho: 'correu até o escorregador' },
      { id: 3, atendido: true, trecho: 'A professora o chamou duas vezes' },
      { id: 7, atendido: true, trecho: 'Joãozinho puxou o carrinho' },
    ]);
    const { notas } = await processar(notasCom({}), [comExtras]);
    expect(notas.C4).toBe(20);
  });

  it('JSON inválido duas vezes: o avaliador falha e as notas ficam exatamente como estavam', async () => {
    const antes = notasCom({ C4: 35, C2: 60 });
    const copia = { ...antes };
    const { avaliacao, notas } = await processar(antes, ['lixo', 'mais lixo']);
    expect(avaliacao.ok).toBe(false);
    expect(notas).toEqual(copia);
  });

  it('LLM fora do ar: as notas ficam exatamente como estavam', async () => {
    const antes = notasCom({ C4: 35 });
    const { avaliacao, notas } = await processar(antes, [new Error('falha de rede')]);
    expect(avaliacao.ok).toBe(false);
    expect(notas).toEqual(notasCom({ C4: 35 }));
  });
});
