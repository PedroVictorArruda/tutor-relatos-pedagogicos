import { describe, expect, it } from 'vitest';
import {
  carregarGrafo,
  criarNotas,
  estaLiberado,
  prerequisitosFracos,
  proximoConceito,
  statusConceito,
} from '../../src/engine/index';
import { grafo, notasCom } from '../helpers';

describe('grafo real (data/grafo.json)', () => {
  it('tem 12 conceitos, 6 níveis e 18 setas', () => {
    expect(grafo.conceitos).toHaveLength(12);
    expect(new Set(grafo.conceitos.map((c) => c.nivel)).size).toBe(6);
    const setas = grafo.conceitos.reduce((n, c) => n + c.prerequisitos.length, 0);
    expect(setas).toBe(18);
  });

  it('todo pré-requisito está em um nível menor que o do conceito', () => {
    const nivelDe = new Map(grafo.conceitos.map((c) => [c.id, c.nivel]));
    for (const c of grafo.conceitos) {
      for (const p of c.prerequisitos) {
        expect(nivelDe.get(p)!).toBeLessThan(c.nivel);
      }
    }
  });

  it('criarNotas começa todos os conceitos em 0', () => {
    const notas = criarNotas(grafo);
    expect(Object.keys(notas)).toHaveLength(12);
    expect(Object.values(notas).every((n) => n === 0)).toBe(true);
  });
});

describe('carregarGrafo (validação)', () => {
  const base = (conceitos: unknown) => ({ conceitos });
  const c = (id: string, nivel: number, prerequisitos: string[] = []) => ({
    id,
    nome: `Conceito ${id}`,
    nivel,
    prerequisitos,
    objetivo: null,
  });

  it('aceita um grafo bem formado', () => {
    expect(() => carregarGrafo(base([c('C1', 0), c('C2', 1, ['C1'])]))).not.toThrow();
  });

  it('rejeita grafo vazio ou fora do formato', () => {
    expect(() => carregarGrafo(base([]))).toThrow();
    expect(() => carregarGrafo(null)).toThrow();
    expect(() => carregarGrafo({})).toThrow();
  });

  it('rejeita id repetido', () => {
    expect(() => carregarGrafo(base([c('C1', 0), c('C1', 0)]))).toThrow(/C1/);
  });

  it('rejeita pré-requisito que não existe', () => {
    expect(() => carregarGrafo(base([c('C1', 0), c('C2', 1, ['C9'])]))).toThrow(/C9/);
  });

  it('rejeita pré-requisito que não está em nível menor (evita ciclo)', () => {
    expect(() => carregarGrafo(base([c('C1', 1, ['C2']), c('C2', 1)]))).toThrow();
  });
});

describe('statusConceito (limiares)', () => {
  it('menos de 30 é iniciante', () => {
    expect(statusConceito(0)).toBe('iniciante');
    expect(statusConceito(29)).toBe('iniciante');
  });

  it('de 30 a 69 é em progresso', () => {
    expect(statusConceito(30)).toBe('em_progresso');
    expect(statusConceito(69)).toBe('em_progresso');
  });

  it('70 ou mais é dominado', () => {
    expect(statusConceito(70)).toBe('dominado');
    expect(statusConceito(100)).toBe('dominado');
  });
});

describe('estaLiberado', () => {
  it('conceito sem pré-requisito está sempre liberado', () => {
    expect(estaLiberado(grafo, notasCom({}), 'C1')).toBe(true);
    expect(estaLiberado(grafo, notasCom({}), 'C2')).toBe(true);
  });

  it('exige nota 50 ou mais no pré-requisito (49 não basta)', () => {
    expect(estaLiberado(grafo, notasCom({ C2: 49 }), 'C3')).toBe(false);
    expect(estaLiberado(grafo, notasCom({ C2: 50 }), 'C3')).toBe(true);
  });

  it('exige todos os pré-requisitos diretos, não só um', () => {
    // C4 depende de C2 e C3
    expect(estaLiberado(grafo, notasCom({ C2: 80, C3: 49 }), 'C4')).toBe(false);
    expect(estaLiberado(grafo, notasCom({ C2: 49, C3: 80 }), 'C4')).toBe(false);
    expect(estaLiberado(grafo, notasCom({ C2: 50, C3: 50 }), 'C4')).toBe(true);
  });

  it('só olha pré-requisitos diretos', () => {
    // C4 liberado mesmo com C1 em 0 (C1 não é pré-requisito direto de C4)
    expect(estaLiberado(grafo, notasCom({ C2: 60, C3: 60, C1: 0 }), 'C4')).toBe(true);
  });

  it('rejeita conceito inexistente', () => {
    expect(() => estaLiberado(grafo, notasCom({}), 'C99')).toThrow(/C99/);
  });
});

describe('prerequisitosFracos', () => {
  it('lista os pré-requisitos diretos abaixo de 50, na ordem do grafo', () => {
    // C9 depende de C4, C5, C6
    expect(prerequisitosFracos(grafo, notasCom({ C4: 49, C5: 50, C6: 0 }), 'C9')).toEqual([
      'C4',
      'C6',
    ]);
  });

  it('devolve lista vazia quando todos estão em 50 ou mais', () => {
    expect(prerequisitosFracos(grafo, notasCom({ C4: 50, C5: 90, C6: 70 }), 'C9')).toEqual([]);
  });

  it('devolve lista vazia para conceito sem pré-requisito', () => {
    expect(prerequisitosFracos(grafo, notasCom({}), 'C1')).toEqual([]);
  });
});

describe('proximoConceito', () => {
  it('sem nenhuma nota, recomenda C1 (menor nível, menor id)', () => {
    expect(proximoConceito(grafo, notasCom({}))).toBe('C1');
  });

  it('ao chegar a 70 o conceito deixa de ser recomendado', () => {
    expect(proximoConceito(grafo, notasCom({ C1: 69 }))).toBe('C1');
    expect(proximoConceito(grafo, notasCom({ C1: 70 }))).toBe('C2');
  });

  it('escolhe o conceito de menor nível que está liberado e não dominado', () => {
    // C1 e C2 dominados: C3 e C7 (nível 1) estão liberados
    expect(proximoConceito(grafo, notasCom({ C1: 70, C2: 70 }))).toBe('C3');
  });

  it('não recomenda conceito bloqueado, mesmo sendo de nível baixo', () => {
    // C3 (nível 1) está bloqueado porque C2 < 50; C2 (nível 0) vem antes
    expect(proximoConceito(grafo, notasCom({ C1: 70, C2: 40 }))).toBe('C2');
    // C7 está liberado por C1 >= 50, mas C2 (nível 0) ainda não foi dominado
    expect(proximoConceito(grafo, notasCom({ C1: 70, C2: 69 }))).toBe('C2');
  });

  it('prefere o nível mais baixo mesmo havendo conceito mais alto liberado', () => {
    // C3 dominado; C7 (nível 1) vence C4 (nível 2), que também está liberado
    const notas = notasCom({ C1: 70, C2: 70, C3: 70 });
    expect(estaLiberado(grafo, notas, 'C4')).toBe(true);
    expect(proximoConceito(grafo, notas)).toBe('C7');
  });

  it('dentro do mesmo nível, desempata pela ordem numérica do id', () => {
    // C3 antes de C7 (nível 1)
    expect(proximoConceito(grafo, notasCom({ C1: 70, C2: 70 }))).toBe('C3');
    // nível 2 com C4, C5 e C6 liberados: C4 primeiro
    expect(proximoConceito(grafo, notasCom({ C1: 70, C2: 70, C3: 70, C7: 70 }))).toBe('C4');
  });

  it('a ordem numérica não é a alfabética (C2 vem antes de C10)', () => {
    const g = carregarGrafo({
      conceitos: [
        { id: 'C10', nome: 'dez', nivel: 0, prerequisitos: [], objetivo: null },
        { id: 'C2', nome: 'dois', nivel: 0, prerequisitos: [], objetivo: null },
      ],
    });
    expect(proximoConceito(g, { C10: 0, C2: 0 })).toBe('C2');
  });

  it('devolve null quando todos os conceitos estão dominados', () => {
    const tudo: Record<string, number> = {};
    for (const c of grafo.conceitos) tudo[c.id] = 70;
    expect(proximoConceito(grafo, tudo)).toBeNull();
  });

  it('percorre o grafo inteiro na ordem esperada quando cada recomendado é dominado', () => {
    const notas = notasCom({});
    const ordem: string[] = [];
    for (let i = 0; i < 20; i++) {
      const proximo = proximoConceito(grafo, notas);
      if (proximo === null) break;
      ordem.push(proximo);
      notas[proximo] = 70;
    }
    expect(ordem).toEqual(['C1', 'C2', 'C3', 'C7', 'C4', 'C5', 'C6', 'C8', 'C9', 'C10', 'C11', 'C12']);
  });
});
