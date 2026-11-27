import { conceitoPorId } from './grafo';
import { limitar, PONTOS } from './regras';
import type { Grafo, Notas, RespostaDiagnostico } from './tipos';

/** Soma `delta` à nota do conceito, aplicando o limite 0–100 logo depois da mudança. */
export function somarNota(notas: Notas, conceito: string, delta: number): void {
  notas[conceito] = limitar((notas[conceito] ?? 0) + delta);
}

/**
 * Acerto no diagnóstico: +30 no conceito e +10 em cada pré-requisito direto.
 * Erro: 0. Devolve notas novas; não altera as recebidas.
 */
export function aplicarDiagnostico(
  grafo: Grafo,
  notas: Notas,
  respostas: RespostaDiagnostico[],
): Notas {
  // valida tudo antes de mudar qualquer coisa
  const conceitos = respostas.map((r) => conceitoPorId(grafo, r.conceito));
  const novas: Notas = { ...notas };
  respostas.forEach((resposta, i) => {
    if (!resposta.acertou) return;
    const conceito = conceitos[i]!;
    somarNota(novas, conceito.id, PONTOS.diagnosticoConceito);
    for (const prerequisito of conceito.prerequisitos) {
      somarNota(novas, prerequisito, PONTOS.diagnosticoPrerequisito);
    }
  });
  return novas;
}
