import { describe, expect, it } from 'vitest';
import {
  carregarCasos,
  carregarDiagnostico,
  corrigirDiagnostico,
  proximoCaso,
} from '../../src/engine/index';
import { casos, diagnostico, grafo, rubricas } from '../helpers';

const caso = (sobrescrever: Record<string, unknown> = {}) => ({
  id: 'C4-09',
  conceito: 'C4',
  cenario: 'cena',
  pergunta: 'pergunta',
  dica_1: 'dica 1',
  dica_2: 'dica 2',
  relato_modelo: 'modelo',
  ...sobrescrever,
});

const questao = (sobrescrever: Record<string, unknown> = {}) => ({
  id: 'D9',
  conceito: 'C2',
  pergunta: 'pergunta?',
  alternativas: ['a', 'b', 'c', 'd'],
  correta: 2,
  ...sobrescrever,
});

describe('carregarCasos (validação)', () => {
  it('aceita os casos da fixture', () => {
    expect(casos.map((c) => c.id)).toEqual(['C4-01', 'C4-02', 'C4-03', 'C9-01']);
  });

  it('rejeita conteúdo que não é uma lista', () => {
    expect(() => carregarCasos({}, grafo, rubricas)).toThrow();
    expect(() => carregarCasos(null, grafo, rubricas)).toThrow();
  });

  it('rejeita id repetido', () => {
    expect(() => carregarCasos([caso(), caso()], grafo, rubricas)).toThrow(/C4-09/);
  });

  it('rejeita conceito que não existe no grafo', () => {
    expect(() => carregarCasos([caso({ conceito: 'C99' })], grafo, rubricas)).toThrow(/C99/);
  });

  it('rejeita caso de conceito que não tem rubrica (o avaliador não teria como corrigir)', () => {
    expect(() => carregarCasos([caso({ conceito: 'C1' })], grafo, rubricas)).toThrow(/C1/);
  });

  it.each(['cenario', 'pergunta', 'dica_1', 'dica_2', 'relato_modelo'])(
    'rejeita caso sem o campo %s (ausente ou vazio)',
    (campo) => {
      expect(() => carregarCasos([caso({ [campo]: '' })], grafo, rubricas)).toThrow(
        new RegExp(`C4-09.*${campo}`),
      );
      expect(() => carregarCasos([caso({ [campo]: undefined })], grafo, rubricas)).toThrow(/C4-09/);
    },
  );

  it('aceita lista vazia (conteúdo ainda não escrito)', () => {
    expect(carregarCasos([], grafo, rubricas)).toEqual([]);
  });
});

describe('proximoCaso', () => {
  it('devolve o primeiro caso do conceito que a pessoa ainda não fez', () => {
    expect(proximoCaso(casos, 'C4', [])?.id).toBe('C4-01');
    expect(proximoCaso(casos, 'C4', ['C4-01'])?.id).toBe('C4-02');
    expect(proximoCaso(casos, 'C4', ['C4-01', 'C4-02'])?.id).toBe('C4-03');
  });

  it('só considera casos do conceito pedido', () => {
    expect(proximoCaso(casos, 'C9', ['C4-01'])?.id).toBe('C9-01');
  });

  it('devolve null quando todos os casos do conceito já foram feitos (não repete)', () => {
    expect(proximoCaso(casos, 'C4', ['C4-01', 'C4-02', 'C4-03'])).toBeNull();
  });

  it('devolve null para conceito sem nenhum caso', () => {
    expect(proximoCaso(casos, 'C1', [])).toBeNull();
  });
});

describe('carregarDiagnostico (validação)', () => {
  it('aceita as questões da fixture', () => {
    expect(diagnostico.map((q) => q.id)).toEqual(['D1', 'D2', 'D3']);
  });

  it('rejeita conteúdo que não é uma lista', () => {
    expect(() => carregarDiagnostico({}, grafo)).toThrow();
  });

  it('rejeita id repetido e dois itens para o mesmo conceito (é uma questão por conceito)', () => {
    expect(() => carregarDiagnostico([questao(), questao()], grafo)).toThrow(/D9/);
    expect(() => carregarDiagnostico([questao(), questao({ id: 'D8' })], grafo)).toThrow(/C2/);
  });

  it('rejeita conceito que não existe', () => {
    expect(() => carregarDiagnostico([questao({ conceito: 'C99' })], grafo)).toThrow(/C99/);
  });

  it('exige exatamente 4 alternativas de texto', () => {
    expect(() => carregarDiagnostico([questao({ alternativas: ['a', 'b', 'c'] })], grafo)).toThrow(/D9/);
    expect(() =>
      carregarDiagnostico([questao({ alternativas: ['a', 'b', 'c', 'd', 'e'] })], grafo),
    ).toThrow(/D9/);
    expect(() => carregarDiagnostico([questao({ alternativas: ['a', 'b', 'c', 4] })], grafo)).toThrow(
      /D9/,
    );
  });

  it('exige "correta" inteiro entre 0 e 3', () => {
    for (const correta of [-1, 4, 1.5, '2', null]) {
      expect(() => carregarDiagnostico([questao({ correta })], grafo)).toThrow(/D9/);
    }
    expect(() => carregarDiagnostico([questao({ correta: 0 })], grafo)).not.toThrow();
    expect(() => carregarDiagnostico([questao({ correta: 3 })], grafo)).not.toThrow();
  });

  it('exige pergunta', () => {
    expect(() => carregarDiagnostico([questao({ pergunta: '' })], grafo)).toThrow(/D9/);
  });
});

describe('corrigirDiagnostico', () => {
  it('compara cada escolha com a alternativa correta', () => {
    const r = corrigirDiagnostico(diagnostico, [
      { questao: 'D1', escolha: 1 }, // certa
      { questao: 'D2', escolha: 3 }, // errada
      { questao: 'D3', escolha: 3 }, // certa
    ]);
    expect(r).toEqual([
      { conceito: 'C2', acertou: true },
      { conceito: 'C4', acertou: false },
      { conceito: 'C9', acertou: true },
    ]);
  });

  it('aceita respostas parciais (questão sem resposta não vale nada)', () => {
    expect(corrigirDiagnostico(diagnostico, [{ questao: 'D2', escolha: 0 }])).toEqual([
      { conceito: 'C4', acertou: true },
    ]);
    expect(corrigirDiagnostico(diagnostico, [])).toEqual([]);
  });

  it('rejeita questão que não existe, escolha fora do intervalo e questão repetida', () => {
    expect(() => corrigirDiagnostico(diagnostico, [{ questao: 'D99', escolha: 0 }])).toThrow(/D99/);
    expect(() => corrigirDiagnostico(diagnostico, [{ questao: 'D1', escolha: 4 }])).toThrow(/D1/);
    expect(() => corrigirDiagnostico(diagnostico, [{ questao: 'D1', escolha: -1 }])).toThrow(/D1/);
    expect(() => corrigirDiagnostico(diagnostico, [{ questao: 'D1', escolha: 1.5 }])).toThrow(/D1/);
    expect(() =>
      corrigirDiagnostico(diagnostico, [
        { questao: 'D1', escolha: 1 },
        { questao: 'D1', escolha: 1 },
      ]),
    ).toThrow(/D1/);
  });
});
