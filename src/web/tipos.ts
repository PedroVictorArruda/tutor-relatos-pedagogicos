// Tipos das respostas da API (docs/api.md). Os tipos do motor são reaproveitados porque
// o mesmo código roda no servidor e no navegador.
import type {
  AcaoDica,
  Classificacao,
  Grafo,
  MudancaNota,
  Notas,
  ProximaAcao,
  Rubrica,
  SessaoCaso,
} from '../engine/index';

export interface EstadoAluno {
  notas: Notas;
  casosFeitos: string[];
}

export interface QuestaoPublica {
  id: string;
  conceito: string;
  pergunta: string;
  alternativas: string[];
}

export interface Dominio {
  grafo: Grafo;
  rubricas: Rubrica[];
  diagnostico: QuestaoPublica[];
  casosPorConceito: Record<string, number>;
  limiares: { iniciante: number; liberado: number; dominado: number };
  conteudoDeExemplo: string[];
}

export interface CasoPublico {
  id: string;
  conceito: string;
  cenario: string;
  pergunta: string;
}

export interface RespostaDiagnostico {
  estado: EstadoAluno;
  resultados: { questao: string; conceito: string; acertou: boolean }[];
  recomendado: string | null;
}

export type RespostaIniciar =
  | { caso: CasoPublico; sessao: SessaoCaso; sugestaoRevisao: string[]; esgotado?: undefined }
  | { esgotado: true; mensagem: string; sugestaoRevisao: string[]; caso?: undefined; sessao?: undefined };

export interface RespostaDica {
  sessao: SessaoCaso;
  acao: AcaoDica;
  numeroDica: 1 | 2 | null;
  texto: string | null;
}

export interface CriterioAvaliado {
  id: number;
  texto: string;
  herdado_de: string | null;
  atendido: boolean;
  trecho: string;
}

export interface RespostaRelato {
  estado: EstadoAluno;
  sessao: SessaoCaso;
  classificacao: Classificacao;
  proximaAcao: ProximaAcao;
  numeroDica: 1 | 2 | null;
  feedback: string;
  criterios: CriterioAvaliado[];
  mudancas: MudancaNota[];
  revisar: string[];
  relatoModelo: string | null;
  recomendado: string | null;
}
