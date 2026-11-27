// Única fonte das regras de pontuação. Nada disso vive em prompt.
// Tabela de referência: CLAUDE.md, "Regra de atualização da nota".

export const NOTA_MINIMA = 0;
export const NOTA_MAXIMA = 100;

export const LIMIARES = {
  /** Abaixo disso o conceito é iniciante. */
  iniciante: 30,
  /** A partir disso o conceito é dominado e deixa de ser recomendado. */
  dominado: 70,
  /** Nota mínima dos pré-requisitos diretos para liberar um conceito. */
  liberado: 50,
} as const;

export const PONTOS = {
  diagnosticoConceito: 30,
  diagnosticoPrerequisito: 10,
  /** Relato correto, indexado pelo número de dicas usadas (0, 1, 2). */
  corretoPorDicas: [20, 10, 5],
  parcial: 5,
  incorretoAposDicas: -5,
  criterioHerdado: -5,
} as const;

/** Máximo de dicas por caso. */
export const MAX_DICAS = 2;

export function limitar(nota: number): number {
  return Math.min(NOTA_MAXIMA, Math.max(NOTA_MINIMA, nota));
}
