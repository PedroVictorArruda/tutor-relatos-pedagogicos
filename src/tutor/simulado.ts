import type { ClienteLLM, PedidoLLM } from './tipos';

// Palavras que o simulador trata como rótulo e expressões que trata como atribuição de intenção.
const ROTULOS = new Set([
  'agressivo', 'agressiva', 'bagunceiro', 'bagunceira', 'mandona', 'mandão', 'tímido', 'tímida',
  'preguiçoso', 'preguiçosa', 'birrento', 'birrenta', 'terrível', 'malcriado', 'malcriada',
  'difícil', 'hiperativo', 'hiperativa', 'problemático', 'problemática',
]);
const INTENCOES = [
  'de propósito', 'de proposito', 'para provocar', 'de maldade', 'querendo', 'para chamar atenção',
  'porque queria', 'para irritar',
];
const PALAVRAS_MINIMAS = 6;

/**
 * "LLM" falso, sem rede e sem custo. SÓ serve para desenvolver a tela e para demonstrar
 * offline: não entende o texto, aplica regras bobas e se declara simulado no feedback.
 * - relato com menos de 6 palavras: nenhum critério atendido;
 * - palavra de rótulo: o primeiro critério da rubrica falha;
 * - expressão de intenção ("de propósito"): o último critério falha;
 * - nos critérios atendidos cita as 6 primeiras palavras do relato (trecho literal).
 * Não é avaliação de verdade: nunca use nas notas de uma pessoa de fora.
 */
export class ClienteSimuladoLocal implements ClienteLLM {
  completar(pedido: PedidoLLM): Promise<string> {
    return Promise.resolve(this.responder(pedido.user));
  }

  private responder(user: string): string {
    // só a seção da rubrica, para números no início de linha do relato não virarem critério
    const secaoRubrica = /RUBRICA \(critérios numerados\)\n([\s\S]*?)\n\nDicas já usadas/.exec(user)?.[1] ?? '';
    const ids = [...secaoRubrica.matchAll(/^(\d+)\. /gm)].map((m) => Number(m[1]));
    const relato = /<relato_do_aluno>\n([\s\S]*)\n<\/relato_do_aluno>/.exec(user)?.[1] ?? '';

    const trecho = /^\s*(\S+(?:\s+\S+){5})/.exec(relato)?.[1] ?? '';
    const curto = trecho === '' || relato.trim().split(/\s+/).length < PALAVRAS_MINIMAS;
    const minuscula = relato.toLowerCase();
    const temRotulo = (minuscula.match(/\p{L}+/gu) ?? []).some((p) => ROTULOS.has(p));
    const temIntencao = INTENCOES.some((frase) => minuscula.includes(frase));

    const primeiro = Math.min(...ids);
    const ultimo = Math.max(...ids);
    const criterios = ids.map((id) => {
      const falha = curto || (temRotulo && id === primeiro) || (temIntencao && id === ultimo);
      return { id, atendido: !falha, trecho: falha ? '' : trecho };
    });
    const todos = criterios.every((c) => c.atendido);
    const feedback = todos
      ? 'Resposta simulada: o relato atende a todos os critérios.'
      : 'Resposta simulada: algum critério não foi atendido. Releia o relato olhando a rubrica.';
    return JSON.stringify({ criterios, feedback });
  }
}
