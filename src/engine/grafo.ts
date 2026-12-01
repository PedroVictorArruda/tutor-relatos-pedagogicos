import { LIMIARES } from './regras';
import type { Conceito, Grafo, Notas, StatusConceito } from './tipos';

type Objeto = Record<string, unknown>;

export function ehObjeto(valor: unknown): valor is Objeto {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

/**
 * Compara ids como "C2" e "C10" pela parte numérica ("C2" vem antes de "C10").
 * Ids sem número caem na comparação alfabética.
 */
export function compararIds(a: string, b: string): number {
  const numero = (id: string) => {
    const m = /\d+/.exec(id);
    return m ? Number(m[0]) : Number.NaN;
  };
  const na = numero(a);
  const nb = numero(b);
  if (!Number.isNaN(na) && !Number.isNaN(nb) && na !== nb) return na - nb;
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Valida o JSON do grafo e devolve um Grafo. Lança Error com mensagem clara se estiver errado. */
export function carregarGrafo(bruto: unknown): Grafo {
  if (!ehObjeto(bruto) || !Array.isArray(bruto.conceitos) || bruto.conceitos.length === 0) {
    throw new Error('Grafo inválido: esperado { "conceitos": [ ... ] } com pelo menos um conceito');
  }

  const conceitos: Conceito[] = bruto.conceitos.map((item: unknown, i: number) => {
    if (!ehObjeto(item)) throw new Error(`Grafo inválido: conceito #${i + 1} não é um objeto`);
    const { id, nome, nivel, prerequisitos, objetivo } = item;
    if (typeof id !== 'string' || id === '') {
      throw new Error(`Grafo inválido: conceito #${i + 1} sem "id"`);
    }
    if (typeof nome !== 'string' || nome === '') {
      throw new Error(`Grafo inválido: ${id} sem "nome"`);
    }
    if (typeof nivel !== 'number' || !Number.isInteger(nivel) || nivel < 0) {
      throw new Error(`Grafo inválido: ${id} com "nivel" que não é inteiro >= 0`);
    }
    if (!Array.isArray(prerequisitos) || prerequisitos.some((p) => typeof p !== 'string')) {
      throw new Error(`Grafo inválido: ${id} com "prerequisitos" que não é lista de ids`);
    }
    if (objetivo !== null && typeof objetivo !== 'number') {
      throw new Error(`Grafo inválido: ${id} com "objetivo" que não é número nem null`);
    }
    return { id, nome, nivel, prerequisitos: [...(prerequisitos as string[])], objetivo };
  });

  const porId = new Map<string, Conceito>();
  for (const c of conceitos) {
    if (porId.has(c.id)) throw new Error(`Grafo inválido: id repetido ${c.id}`);
    porId.set(c.id, c);
  }
  for (const c of conceitos) {
    for (const p of c.prerequisitos) {
      const pre = porId.get(p);
      if (!pre) throw new Error(`Grafo inválido: ${c.id} tem pré-requisito ${p}, que não existe`);
      // pré-requisito sempre em nível menor: isso também impede ciclos
      if (pre.nivel >= c.nivel) {
        throw new Error(
          `Grafo inválido: pré-requisito ${p} (nível ${pre.nivel}) deveria estar em nível menor que ${c.id} (nível ${c.nivel})`,
        );
      }
    }
  }
  return { conceitos };
}

export function conceitoPorId(grafo: Grafo, id: string): Conceito {
  const conceito = grafo.conceitos.find((c) => c.id === id);
  if (!conceito) throw new Error(`Conceito inexistente: ${id}`);
  return conceito;
}

/** Todos os conceitos começam em 0. */
export function criarNotas(grafo: Grafo): Notas {
  const notas: Notas = {};
  for (const c of grafo.conceitos) notas[c.id] = 0;
  return notas;
}

export function statusConceito(nota: number): StatusConceito {
  if (nota < LIMIARES.iniciante) return 'iniciante';
  if (nota < LIMIARES.dominado) return 'em_progresso';
  return 'dominado';
}

/** Pré-requisitos diretos com nota abaixo de 50, na ordem do grafo. */
export function prerequisitosFracos(grafo: Grafo, notas: Notas, id: string): string[] {
  return conceitoPorId(grafo, id).prerequisitos.filter(
    (p) => (notas[p] ?? 0) < LIMIARES.liberado,
  );
}

/** Liberado quando todos os pré-requisitos diretos têm nota 50 ou mais. */
export function estaLiberado(grafo: Grafo, notas: Notas, id: string): boolean {
  return prerequisitosFracos(grafo, notas, id).length === 0;
}

/**
 * Laço externo: recomenda o conceito de menor nível que está liberado e ainda
 * não está dominado. Empate no mesmo nível: ordem numérica do id. Null se
 * todos estão dominados.
 */
export function proximoConceito(grafo: Grafo, notas: Notas): string | null {
  const candidatos = grafo.conceitos
    .filter((c) => (notas[c.id] ?? 0) < LIMIARES.dominado && estaLiberado(grafo, notas, c.id))
    .sort((a, b) => a.nivel - b.nivel || compararIds(a.id, b.id));
  return candidatos[0]?.id ?? null;
}
