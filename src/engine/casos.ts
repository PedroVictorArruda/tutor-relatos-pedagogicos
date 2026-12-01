import { conceitoPorId, ehObjeto } from './grafo';
import type { Caso, Grafo, Rubrica } from './tipos';

const CAMPOS_DE_TEXTO = ['cenario', 'pergunta', 'dica_1', 'dica_2', 'relato_modelo'] as const;

/** Valida data/casos.json contra o grafo e as rubricas. Lança Error com mensagem clara. */
export function carregarCasos(bruto: unknown, grafo: Grafo, rubricas: Rubrica[]): Caso[] {
  if (!Array.isArray(bruto)) {
    throw new Error('Casos inválidos: esperada uma lista de casos');
  }

  const ids = new Set<string>();
  return bruto.map((item: unknown, i: number): Caso => {
    if (!ehObjeto(item) || typeof item.id !== 'string' || item.id === '') {
      throw new Error(`Casos inválidos: caso #${i + 1} sem "id"`);
    }
    const id = item.id;
    if (ids.has(id)) throw new Error(`Casos inválidos: id repetido ${id}`);
    ids.add(id);

    if (typeof item.conceito !== 'string') {
      throw new Error(`Casos inválidos: caso ${id} sem "conceito"`);
    }
    const conceito = conceitoPorId(grafo, item.conceito).id; // lança se não existir
    if (!rubricas.some((r) => r.conceito === conceito)) {
      throw new Error(
        `Casos inválidos: caso ${id} é do conceito ${conceito}, que não tem rubrica para avaliar o relato`,
      );
    }

    const textos = {} as Record<(typeof CAMPOS_DE_TEXTO)[number], string>;
    for (const campo of CAMPOS_DE_TEXTO) {
      const valor = item[campo];
      if (typeof valor !== 'string' || valor.trim() === '') {
        throw new Error(`Casos inválidos: caso ${id}, campo "${campo}" vazio ou ausente`);
      }
      textos[campo] = valor;
    }
    return { id, conceito, ...textos };
  });
}

/**
 * Próximo caso do conceito: o primeiro (na ordem do arquivo) que ainda não foi feito.
 * Nunca repete. Null quando os casos acabaram ou o conceito não tem casos.
 */
export function proximoCaso(casos: Caso[], conceito: string, casosFeitos: string[]): Caso | null {
  return casos.find((c) => c.conceito === conceito && !casosFeitos.includes(c.id)) ?? null;
}
