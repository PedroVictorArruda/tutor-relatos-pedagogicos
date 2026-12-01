import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  aplicarRelato,
  carregarCasos,
  carregarDiagnostico,
  carregarGrafo,
  carregarRubricas,
  iniciarCaso,
  rubricaDoConceito,
  type Notas,
  type ResultadoRelato,
  type SessaoCaso,
} from '../src/engine/index';

function lerJson(caminhoRelativo: string): unknown {
  const url = new URL(caminhoRelativo, import.meta.url);
  return JSON.parse(readFileSync(fileURLToPath(url), 'utf8'));
}

// O grafo é o real (os testes dependem dele). As rubricas são fixtures próprias
// (C4 e C9), para não depender do conteúdo que ainda está sendo escrito.
export const grafo = carregarGrafo(lerJson('../data/grafo.json'));
export const rubricas = carregarRubricas(lerJson('./fixtures/rubricas.json'), grafo);
export const casos = carregarCasos(lerJson('./fixtures/casos.json'), grafo, rubricas);
export const diagnostico = carregarDiagnostico(lerJson('./fixtures/diagnostico.json'), grafo);

export { lerJson };

export function todosOsCriterios(conceito: string): number[] {
  return rubricaDoConceito(rubricas, conceito).criterios.map((c) => c.id);
}

export function notasCom(valores: Record<string, number>): Notas {
  const notas: Notas = {};
  for (const c of grafo.conceitos) notas[c.id] = 0;
  return { ...notas, ...valores };
}

/** Um relato avaliado dentro de um caso já iniciado. */
export function relato(
  notas: Notas,
  sessao: SessaoCaso,
  atendidos: number[],
): ResultadoRelato {
  return aplicarRelato(grafo, rubricas, notas, sessao, atendidos);
}

/** Caso resolvido de primeira (todos os critérios atendidos, nenhuma dica). */
export function casoCorretoDePrimeira(notas: Notas, conceito: string): Notas {
  const r = relato(notas, iniciarCaso(conceito), todosOsCriterios(conceito));
  return r.notas;
}
