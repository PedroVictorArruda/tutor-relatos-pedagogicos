// Funções puras da tela (sem React e sem rede), para poder testar. Regra de nota não mora
// aqui: a tela só mostra o que o motor e o servidor decidiram.
import {
  compararIds,
  type Classificacao,
  type Grafo,
  type MotivoMudanca,
  type MudancaNota,
  type SessaoCaso,
  type StatusConceito,
} from '../engine/index';

export interface Posicao {
  /** Centro do nó, em pixels do quadro do grafo. */
  x: number;
  y: number;
}

export interface MedidasGrafo {
  largura: number;
  altura: number;
  /** Folga vertical entre a borda do quadro e a primeira/última linha. */
  margemY: number;
}

export const MEDIDAS_GRAFO: MedidasGrafo = { largura: 740, altura: 720, margemY: 50 };

/**
 * Distribui os conceitos em linhas por nível (pré-requisitos em cima, objetivos embaixo).
 * Dentro de cada nível a ordem segue a média da posição dos pré-requisitos, o que reduz
 * cruzamento de setas; o desempate é a ordem numérica do id.
 */
export function posicionar(grafo: Grafo, medidas: MedidasGrafo = MEDIDAS_GRAFO): Record<string, Posicao> {
  const niveis = [...new Set(grafo.conceitos.map((c) => c.nivel))].sort((a, b) => a - b);
  const posicoes: Record<string, Posicao> = {};
  const passoY = niveis.length > 1 ? (medidas.altura - 2 * medidas.margemY) / (niveis.length - 1) : 0;

  niveis.forEach((nivel, linha) => {
    const doNivel = grafo.conceitos.filter((c) => c.nivel === nivel);
    const media = (id: string) => {
      const xs = (grafo.conceitos.find((c) => c.id === id)?.prerequisitos ?? [])
        .map((p) => posicoes[p]?.x)
        .filter((x): x is number => x !== undefined);
      return xs.length === 0 ? null : xs.reduce((a, b) => a + b, 0) / xs.length;
    };
    doNivel.sort((a, b) => {
      const ma = media(a.id);
      const mb = media(b.id);
      if (ma !== null && mb !== null && ma !== mb) return ma - mb;
      return compararIds(a.id, b.id);
    });
    doNivel.forEach((c, i) => {
      posicoes[c.id] = {
        x: ((i + 1) / (doNivel.length + 1)) * medidas.largura,
        y: medidas.margemY + linha * passoY,
      };
    });
  });
  return posicoes;
}

export const ROTULO_STATUS: Record<StatusConceito, string> = {
  iniciante: 'Iniciante',
  em_progresso: 'Em progresso',
  dominado: 'Dominado',
};

export const ROTULO_CLASSIFICACAO: Record<Classificacao, string> = {
  correto: 'Relato correto',
  parcial: 'Relato parcial',
  incorreto: 'Relato incorreto',
};

const ROTULO_MOTIVO: Record<MotivoMudanca, string> = {
  diagnostico_acerto: 'acerto no diagnóstico',
  diagnostico_prerequisito: 'pré-requisito do diagnóstico',
  relato_correto: 'relato correto',
  relato_parcial: 'relato parcial',
  relato_incorreto_apos_dicas: 'relato incorreto depois das dicas',
  criterio_herdado: 'critério herdado não atendido',
};

/** Ex.: "C4 +5 (relato parcial)". Valor nominal, como a API devolve. */
export function textoMudanca(m: MudancaNota): string {
  const sinal = m.delta > 0 ? '+' : m.delta < 0 ? '−' : '';
  return `${m.conceito} ${sinal}${Math.abs(m.delta)} (${ROTULO_MOTIVO[m.motivo]})`;
}

/** Texto do botão de dica, conforme o estado do caso (a decisão de verdade é do motor). */
export function rotuloBotaoDica(sessao: SessaoCaso): { texto: string; ativo: boolean } {
  if (sessao.encerrada || sessao.dicasUsadas >= 2) {
    return { texto: `Dicas usadas: ${Math.min(sessao.dicasUsadas, 2)} de 2`, ativo: false };
  }
  if (sessao.tentativas > 0 && sessao.dicasUsadas > 0) return { texto: 'Rever a última dica', ativo: true };
  return { texto: `Pedir dica (${sessao.dicasUsadas} de 2 usadas)`, ativo: true };
}
