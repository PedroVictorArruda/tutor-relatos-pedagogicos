import { describe, expect, it } from 'vitest';
import { carregarRubricas, classificarRelato, rubricaDoConceito } from '../../src/engine/index';
import { grafo, rubricas } from '../helpers';

const criterio = (id: number, herdado_de: string | null = null) => ({
  id,
  texto: `critério ${id}`,
  herdado_de,
});

describe('carregarRubricas (validação)', () => {
  it('aceita as rubricas de exemplo (C4 com 3 critérios, C9 com 4)', () => {
    expect(rubricaDoConceito(rubricas, 'C4').criterios).toHaveLength(3);
    expect(rubricaDoConceito(rubricas, 'C9').criterios).toHaveLength(4);
  });

  it('rejeita rubrica com menos de 3 ou mais de 4 critérios', () => {
    const com = (n: number) => [
      { conceito: 'C4', criterios: Array.from({ length: n }, (_, i) => criterio(i + 1)) },
    ];
    expect(() => carregarRubricas(com(2), grafo)).toThrow(/C4/);
    expect(() => carregarRubricas(com(5), grafo)).toThrow(/C4/);
    expect(() => carregarRubricas(com(3), grafo)).not.toThrow();
    expect(() => carregarRubricas(com(4), grafo)).not.toThrow();
  });

  it('rejeita conceito que não existe no grafo', () => {
    const r = [{ conceito: 'C99', criterios: [criterio(1), criterio(2), criterio(3)] }];
    expect(() => carregarRubricas(r, grafo)).toThrow(/C99/);
  });

  it('rejeita conceito com duas rubricas', () => {
    const r = { conceito: 'C4', criterios: [criterio(1), criterio(2), criterio(3)] };
    expect(() => carregarRubricas([r, r], grafo)).toThrow(/C4/);
  });

  it('rejeita id de critério repetido', () => {
    const r = [{ conceito: 'C4', criterios: [criterio(1), criterio(1), criterio(2)] }];
    expect(() => carregarRubricas(r, grafo)).toThrow();
  });

  it('rejeita critério herdado de conceito que não existe', () => {
    const r = [{ conceito: 'C9', criterios: [criterio(1, 'C99'), criterio(2), criterio(3)] }];
    expect(() => carregarRubricas(r, grafo)).toThrow(/C99/);
  });

  it('rejeita critério herdado do próprio conceito', () => {
    const r = [{ conceito: 'C9', criterios: [criterio(1, 'C9'), criterio(2), criterio(3)] }];
    expect(() => carregarRubricas(r, grafo)).toThrow(/C9/);
  });

  it('rejeita critério herdado de conceito que não é pré-requisito (nem indireto)', () => {
    // C9 não é pré-requisito de C4
    const r = [{ conceito: 'C4', criterios: [criterio(1, 'C9'), criterio(2), criterio(3)] }];
    expect(() => carregarRubricas(r, grafo)).toThrow(/C9/);
  });

  it('aceita critério herdado de pré-requisito indireto (C2 é pré-requisito de C9 via C4)', () => {
    const r = [{ conceito: 'C9', criterios: [criterio(1, 'C2'), criterio(2), criterio(3)] }];
    expect(() => carregarRubricas(r, grafo)).not.toThrow();
  });

  it('rejeita conteúdo fora do formato', () => {
    expect(() => carregarRubricas({}, grafo)).toThrow();
    expect(() => carregarRubricas([{ conceito: 'C4' }], grafo)).toThrow();
  });
});

describe('rubricaDoConceito', () => {
  it('falha com mensagem clara se o conceito não tem rubrica', () => {
    expect(() => rubricaDoConceito(rubricas, 'C1')).toThrow(/C1/);
  });
});

describe('classificarRelato', () => {
  const c4 = rubricaDoConceito(rubricas, 'C4'); // 3 critérios
  const c9 = rubricaDoConceito(rubricas, 'C9'); // 4 critérios

  it('correto: todos os critérios atendidos', () => {
    expect(classificarRelato(c4, [1, 2, 3])).toBe('correto');
    expect(classificarRelato(c9, [1, 2, 3, 4])).toBe('correto');
  });

  it('parcial: pelo menos metade atendida', () => {
    expect(classificarRelato(c4, [1, 2])).toBe('parcial'); // 2 de 3
    expect(classificarRelato(c9, [1, 2])).toBe('parcial'); // 2 de 4 = exatamente metade
    expect(classificarRelato(c9, [1, 2, 3])).toBe('parcial');
  });

  it('incorreto: menos da metade atendida', () => {
    expect(classificarRelato(c4, [1])).toBe('incorreto'); // 1 de 3
    expect(classificarRelato(c9, [4])).toBe('incorreto'); // 1 de 4
    expect(classificarRelato(c4, [])).toBe('incorreto');
  });

  it('ignora ids repetidos e ids que não existem na rubrica', () => {
    expect(classificarRelato(c4, [1, 1, 1])).toBe('incorreto'); // conta 1 critério só
    expect(classificarRelato(c4, [1, 99, 98])).toBe('incorreto'); // 99 e 98 não existem
    expect(classificarRelato(c4, [1, 2, 3, 99])).toBe('correto');
  });
});
