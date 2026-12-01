import { conceitoPorId, rubricaDoConceito, type Caso } from '../../src/engine/index';
import type { ClienteLLM, PedidoLLM } from '../../src/tutor/index';
import { grafo, rubricas } from '../helpers';

export const conceitoC4 = conceitoPorId(grafo, 'C4');
export const rubricaC4 = rubricaDoConceito(rubricas, 'C4');
export const rubricaC9 = rubricaDoConceito(rubricas, 'C9');

export const casoC4: Caso = {
  id: 'C4-01',
  conceito: 'C4',
  cenario:
    'Na hora do parque, Joãozinho puxou o carrinho da mão de Maria e saiu correndo. A professora chamou duas vezes.',
  pergunta: 'Escreva o relato dessa situação sem rótulos sobre a criança.',
  dica_1: 'DICA-UM-DO-CASO: troque a expressão que classifica pela ação observada.',
  dica_2: 'DICA-DOIS-DO-CASO: em vez de "Ana é mandona", escreva o que Ana disse e fez.',
  relato_modelo: 'RELATO-MODELO-SECRETO: Joãozinho puxou o carrinho da mão de Maria e correu.',
};

export const RELATO_BOM =
  'Na hora do parque, Joãozinho puxou o carrinho da mão de Maria e correu até o escorregador. A professora o chamou duas vezes.';

/** Resposta do LLM em JSON, no formato do contrato. */
export function respostaJson(
  criterios: Array<{ id: number; atendido: boolean; trecho: string }>,
  feedback = 'Bom trabalho.',
): string {
  return JSON.stringify({ criterios, feedback });
}

/** Resposta do LLM em que todos os critérios de C4 foram atendidos, com trechos reais de RELATO_BOM. */
export const RESPOSTA_TUDO_CERTO = respostaJson(
  [
    { id: 1, atendido: true, trecho: 'Joãozinho puxou o carrinho da mão de Maria' },
    { id: 2, atendido: true, trecho: 'correu até o escorregador' },
    { id: 3, atendido: true, trecho: 'A professora o chamou duas vezes' },
  ],
  'Relato descritivo, sem rótulos. Muito bem.',
);

type Passo = string | Error | 'nunca_responde';

/** Cliente de LLM programado: cada chamada consome o próximo passo da lista. */
export class ClienteSimulado implements ClienteLLM {
  readonly pedidos: PedidoLLM[] = [];
  private proximo = 0;

  constructor(private readonly passos: Passo[]) {}

  get chamadas(): number {
    return this.pedidos.length;
  }

  completar(pedido: PedidoLLM): Promise<string> {
    this.pedidos.push(pedido);
    const passo = this.passos[Math.min(this.proximo++, this.passos.length - 1)];
    if (passo === undefined) return Promise.reject(new Error('ClienteSimulado sem passos'));
    if (passo === 'nunca_responde') return new Promise<string>(() => {});
    if (passo instanceof Error) return Promise.reject(passo);
    return Promise.resolve(passo);
  }
}
