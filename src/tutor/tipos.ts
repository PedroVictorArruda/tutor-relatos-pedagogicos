import type { Caso, Conceito, Rubrica } from '../engine/index';

/** Pedido ao LLM: dois textos prontos. A fronteira com o provedor é só esta. */
export interface PedidoLLM {
  system: string;
  user: string;
  /** Cancelado pelo avaliador quando o tempo limite estoura. */
  signal?: AbortSignal;
}

/** Qualquer provedor (ou a versão simulada) implementa só isto e devolve o texto cru da resposta. */
export interface ClienteLLM {
  completar(pedido: PedidoLLM): Promise<string>;
}

export type MotivoCriterio =
  /** O LLM disse que foi atendido e o trecho existe no relato. */
  | 'atendido'
  /** O LLM disse que não foi atendido. */
  | 'nao_atendido'
  /** O LLM não falou deste critério: conta como não atendido. */
  | 'ausente'
  /** O LLM disse que foi atendido, mas o trecho está vazio ou não existe no relato. */
  | 'trecho_invalido'
  /** O LLM se contradisse sobre o mesmo critério. */
  | 'conflito';

export interface DetalheCriterio {
  id: number;
  atendido: boolean;
  /** Trecho do relato que comprova o critério (só quando atendido). */
  trecho: string;
  motivo: MotivoCriterio;
}

/** Resposta do LLM depois de validada pelo código. Só isto chega ao motor. */
export interface RespostaValidada {
  /** Ids dos critérios realmente atendidos (com trecho conferido no relato). */
  criteriosAtendidos: number[];
  /** Um item por critério da rubrica, na ordem da rubrica. */
  detalhes: DetalheCriterio[];
  /** Ids que o LLM devolveu e não existem na rubrica. */
  descartados: number[];
  /** Ids que o LLM disse atendidos e o código derrubou (trecho falso ou contradição). */
  divergencias: number[];
  feedback: string;
}

export type FalhaValidacao = 'json_invalido' | 'formato_invalido';

export type ResultadoValidacao =
  | { ok: true; resposta: RespostaValidada }
  | { ok: false; erro: FalhaValidacao; detalhe: string };

export interface EntradaAvaliacao {
  caso: Caso;
  conceito: Conceito;
  rubrica: Rubrica;
  /** Dicas já usadas no caso antes deste relato. */
  dicasUsadas: number;
  relato: string;
}

export type ErroAvaliacao = 'relato_vazio' | 'resposta_invalida' | 'llm_indisponivel';

export type ResultadoAvaliacao =
  | { ok: true; resposta: RespostaValidada; tentativas: number }
  | { ok: false; erro: ErroAvaliacao; mensagem: string; tentativas: number };
