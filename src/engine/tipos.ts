// Tipos do motor. Tudo aqui é dado simples (serializável em JSON), para o mesmo
// código rodar no servidor e no navegador e para o estado poder trafegar entre os dois.

export interface Conceito {
  id: string;
  nome: string;
  nivel: number;
  prerequisitos: string[];
  /** Objetivo final (1, 2 ou 3) que o conceito representa, ou null. */
  objetivo: number | null;
}

export interface Grafo {
  conceitos: Conceito[];
}

/** Nota de 0 a 100 por id de conceito. */
export type Notas = Record<string, number>;

export interface Criterio {
  id: number;
  texto: string;
  /** Id do pré-requisito dono do critério, ou null se o critério é do próprio conceito. */
  herdado_de: string | null;
}

export interface Rubrica {
  conceito: string;
  criterios: Criterio[];
}

/** Caso fictício de data/casos.json. */
export interface Caso {
  id: string;
  conceito: string;
  cenario: string;
  pergunta: string;
  dica_1: string;
  dica_2: string;
  relato_modelo: string;
}

/** Questão de múltipla escolha de data/diagnostico.json. */
export interface Questao {
  id: string;
  conceito: string;
  pergunta: string;
  /** Sempre 4 alternativas. */
  alternativas: string[];
  /** Índice (0 a 3) da alternativa correta. */
  correta: number;
}

/** Resposta de quem faz o diagnóstico: a alternativa escolhida (0 a 3) em uma questão. */
export interface RespostaQuestao {
  questao: string;
  escolha: number;
}

export type StatusConceito = 'iniciante' | 'em_progresso' | 'dominado';

export type Classificacao = 'correto' | 'parcial' | 'incorreto';

export interface RespostaDiagnostico {
  conceito: string;
  acertou: boolean;
}

/** Estado do caso em andamento. Termina quando `encerrada` fica true. */
export interface SessaoCaso {
  conceito: string;
  casoId: string | null;
  /** Dicas já usadas neste caso (pedidas ou liberadas por um relato que falhou). */
  dicasUsadas: number;
  /** Relatos já avaliados neste caso. */
  tentativas: number;
  /** O +5 de relato parcial já foi dado neste caso. */
  parcialUsado: boolean;
  /** Ids dos critérios herdados que já descontaram 5 neste caso. */
  herdadosPenalizados: number[];
  encerrada: boolean;
}

export type MotivoMudanca =
  | 'diagnostico_acerto'
  | 'diagnostico_prerequisito'
  | 'relato_correto'
  | 'relato_parcial'
  | 'relato_incorreto_apos_dicas'
  | 'criterio_herdado';

/** Uma mudança de nota, com o valor nominal da tabela (antes do limite 0–100). */
export interface MudancaNota {
  conceito: string;
  delta: number;
  motivo: MotivoMudanca;
}

export type ProximaAcao = 'concluido' | 'dica' | 'relato_modelo';

export interface ResultadoRelato {
  notas: Notas;
  sessao: SessaoCaso;
  classificacao: Classificacao;
  mudancas: MudancaNota[];
  proximaAcao: ProximaAcao;
  /** Número da dica liberada (1 ou 2) quando `proximaAcao` é 'dica'. */
  numeroDica: 1 | 2 | null;
  /** Pré-requisitos abaixo de 50 que o tutor deve sugerir revisar (critério herdado falhou). */
  revisar: string[];
}

export type AcaoDica = 'nova_dica' | 'reexibir' | 'indisponivel';

export interface ResultadoDica {
  sessao: SessaoCaso;
  acao: AcaoDica;
  numeroDica: 1 | 2 | null;
}
