import { conceitoPorId, ehObjeto } from './grafo';
import type { Classificacao, Criterio, Grafo, Rubrica } from './tipos';

const MIN_CRITERIOS = 3;
const MAX_CRITERIOS = 4;

/** Todos os pré-requisitos de um conceito, diretos e indiretos. */
function prerequisitosTransitivos(grafo: Grafo, id: string): Set<string> {
  const achados = new Set<string>();
  const pilha = [...conceitoPorId(grafo, id).prerequisitos];
  while (pilha.length > 0) {
    const atual = pilha.pop()!;
    if (achados.has(atual)) continue;
    achados.add(atual);
    pilha.push(...conceitoPorId(grafo, atual).prerequisitos);
  }
  return achados;
}

/** Valida o JSON das rubricas contra o grafo. Lança Error com mensagem clara se estiver errado. */
export function carregarRubricas(bruto: unknown, grafo: Grafo): Rubrica[] {
  if (!Array.isArray(bruto)) {
    throw new Error('Rubricas inválidas: esperada uma lista de { "conceito", "criterios" }');
  }

  const vistos = new Set<string>();
  return bruto.map((item: unknown, i: number): Rubrica => {
    if (!ehObjeto(item) || typeof item.conceito !== 'string' || !Array.isArray(item.criterios)) {
      throw new Error(`Rubricas inválidas: item #${i + 1} precisa de "conceito" e "criterios"`);
    }
    const conceito = item.conceito;
    conceitoPorId(grafo, conceito); // lança se não existir no grafo
    if (vistos.has(conceito)) throw new Error(`Rubricas inválidas: ${conceito} tem duas rubricas`);
    vistos.add(conceito);

    if (item.criterios.length < MIN_CRITERIOS || item.criterios.length > MAX_CRITERIOS) {
      throw new Error(
        `Rubricas inválidas: ${conceito} tem ${item.criterios.length} critérios; o esperado é de ${MIN_CRITERIOS} a ${MAX_CRITERIOS}`,
      );
    }

    const ancestrais = prerequisitosTransitivos(grafo, conceito);
    const ids = new Set<number>();
    const criterios = item.criterios.map((c: unknown): Criterio => {
      if (!ehObjeto(c) || typeof c.id !== 'number' || !Number.isInteger(c.id)) {
        throw new Error(`Rubricas inválidas: ${conceito} tem critério sem "id" inteiro`);
      }
      if (typeof c.texto !== 'string' || c.texto === '') {
        throw new Error(`Rubricas inválidas: ${conceito}, critério ${c.id} sem "texto"`);
      }
      if (ids.has(c.id)) {
        throw new Error(`Rubricas inválidas: ${conceito} repete o critério ${c.id}`);
      }
      ids.add(c.id);

      const herdado = c.herdado_de ?? null;
      if (herdado !== null) {
        if (typeof herdado !== 'string') {
          throw new Error(`Rubricas inválidas: ${conceito}, critério ${c.id}, "herdado_de" inválido`);
        }
        conceitoPorId(grafo, herdado); // lança se não existir no grafo
        if (!ancestrais.has(herdado)) {
          throw new Error(
            `Rubricas inválidas: ${conceito}, critério ${c.id}, herdado de ${herdado}, que não é pré-requisito de ${conceito}`,
          );
        }
      }
      return { id: c.id, texto: c.texto, herdado_de: herdado };
    });

    return { conceito, criterios };
  });
}

export function rubricaDoConceito(rubricas: Rubrica[], conceito: string): Rubrica {
  const rubrica = rubricas.find((r) => r.conceito === conceito);
  if (!rubrica) throw new Error(`Não há rubrica para o conceito ${conceito}`);
  return rubrica;
}

/**
 * Correto: todos os critérios atendidos. Parcial: pelo menos metade.
 * Incorreto: menos da metade. Ids repetidos ou fora da rubrica são ignorados.
 */
export function classificarRelato(rubrica: Rubrica, atendidos: number[]): Classificacao {
  const validos = new Set(rubrica.criterios.map((c) => c.id));
  const contados = new Set(atendidos.filter((id) => validos.has(id)));
  const total = rubrica.criterios.length;
  if (contados.size === total) return 'correto';
  if (contados.size * 2 >= total) return 'parcial';
  return 'incorreto';
}
