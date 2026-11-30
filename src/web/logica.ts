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
  /** Folga nas laterais, onde correm as setas que pulam níveis. */
  margemX: number;
}

export const MEDIDAS_GRAFO: MedidasGrafo = { largura: 740, altura: 720, margemY: 50, margemX: 60 };

/**
 * Distribui os conceitos em linhas por nível (pré-requisitos em cima, objetivos embaixo).
 * Dentro de cada nível a ordem segue a média da posição dos pré-requisitos, o que reduz
 * cruzamento de setas; o desempate é a ordem numérica do id.
 */
export function posicionar(grafo: Grafo, medidas: MedidasGrafo = MEDIDAS_GRAFO): Record<string, Posicao> {
  const niveis = [...new Set(grafo.conceitos.map((c) => c.nivel))].sort((a, b) => a - b);
  const posicoes: Record<string, Posicao> = {};
  const maxPorNivel = Math.max(...niveis.map((n) => grafo.conceitos.filter((c) => c.nivel === n).length));
  // mesmo espaçamento em todas as linhas, cada linha centralizada
  const passoX = (medidas.largura - 2 * medidas.margemX) / maxPorNivel;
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
        x: medidas.largura / 2 + (i - (doNivel.length - 1) / 2) * passoX,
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

export const TAMANHO_NO = { largura: 180, altura: 86 };

/** Seta entre níveis vizinhos: curva suave. */
export interface Curva {
  p0: Posicao;
  p1: Posicao;
  p2: Posicao;
  p3: Posicao;
}

/**
 * Seta que pula níveis: vai por corredores livres (a faixa entre linhas e uma coluna sem nós),
 * para não passar por cima dos nós do meio.
 */
export type Trajeto = { tipo: 'curva'; curva: Curva } | { tipo: 'rota'; pontos: Posicao[] };

/** Ponto da curva de Bézier cúbica no instante t (0 a 1). */
export function pontoDaCurva({ p0, p1, p2, p3 }: Curva, t: number): Posicao {
  const u = 1 - t;
  const k0 = u * u * u;
  const k1 = 3 * u * u * t;
  const k2 = 3 * u * t * t;
  const k3 = t * t * t;
  return {
    x: k0 * p0.x + k1 * p1.x + k2 * p2.x + k3 * p3.x,
    y: k0 * p0.y + k1 * p1.y + k2 * p2.y + k3 * p3.y,
  };
}

const FOLGA_LATERAL = 12;

/**
 * Trajeto do pré-requisito `de` até o conceito `para`: sai da base de um nó e chega ao topo do outro.
 * Entre níveis vizinhos é uma curva; ao pular níveis, a coluna de descida é a mais próxima das
 * duas pontas que não toca nenhum nó dos níveis do meio.
 */
export function trajetoDaSeta(
  de: string,
  para: string,
  posicoes: Record<string, Posicao>,
  largura: number = MEDIDAS_GRAFO.largura,
): Trajeto {
  const a = posicoes[de]!;
  const b = posicoes[para]!;
  const p0 = { x: a.x, y: a.y + TAMANHO_NO.altura / 2 };
  const p3 = { x: b.x, y: b.y - TAMANHO_NO.altura / 2 - 3 };

  const doMeio = Object.entries(posicoes)
    .filter(([id, p]) => id !== de && id !== para && p.y > a.y + 1 && p.y < b.y - 1)
    .map(([, p]) => p);
  if (doMeio.length === 0) {
    const meio = (p0.y + p3.y) / 2;
    return { tipo: 'curva', curva: { p0, p1: { x: p0.x, y: meio }, p2: { x: p3.x, y: meio }, p3 } };
  }

  // faixas livres logo abaixo do pré-requisito e logo acima do conceito
  const yDesce = p0.y + 14;
  const yChega = p3.y - 14;
  let melhor: number | null = null;
  let custo = Infinity;
  for (let x = 16; x <= largura - 16; x += 4) {
    if (doMeio.some((o) => Math.abs(x - o.x) < TAMANHO_NO.largura / 2 + FOLGA_LATERAL)) continue;
    const c = Math.abs(x - p0.x) + Math.abs(x - p3.x);
    if (c < custo) {
      custo = c;
      melhor = x;
    }
  }
  const coluna = melhor ?? p3.x;
  return {
    tipo: 'rota',
    pontos: [p0, { x: p0.x, y: yDesce }, { x: coluna, y: yDesce }, { x: coluna, y: yChega }, { x: p3.x, y: yChega }, p3],
  };
}

/** Pontos ao longo do trajeto, para conferir que ele não toca em nós (usado nos testes). */
export function amostrarTrajeto(trajeto: Trajeto): Posicao[] {
  if (trajeto.tipo === 'curva') {
    const pontos: Posicao[] = [];
    for (let t = 0; t <= 1.0001; t += 0.02) pontos.push(pontoDaCurva(trajeto.curva, t));
    return pontos;
  }
  const pontos: Posicao[] = [];
  for (let i = 1; i < trajeto.pontos.length; i++) {
    const a = trajeto.pontos[i - 1]!;
    const b = trajeto.pontos[i]!;
    const passos = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 4));
    for (let k = 0; k <= passos; k++) {
      pontos.push({ x: a.x + ((b.x - a.x) * k) / passos, y: a.y + ((b.y - a.y) * k) / passos });
    }
  }
  return pontos;
}

const arredondar = (v: number) => Math.round(v * 10) / 10;

/** Caminho SVG do trajeto (cantos da rota arredondados). */
export function caminhoSVG(trajeto: Trajeto, raio = 10): string {
  if (trajeto.tipo === 'curva') {
    const { p0, p1, p2, p3 } = trajeto.curva;
    return `M ${arredondar(p0.x)} ${arredondar(p0.y)} C ${arredondar(p1.x)} ${arredondar(p1.y)}, ${arredondar(p2.x)} ${arredondar(p2.y)}, ${arredondar(p3.x)} ${arredondar(p3.y)}`;
  }
  const { pontos } = trajeto;
  let d = `M ${arredondar(pontos[0]!.x)} ${arredondar(pontos[0]!.y)}`;
  for (let i = 1; i < pontos.length - 1; i++) {
    const antes = pontos[i - 1]!;
    const canto = pontos[i]!;
    const depois = pontos[i + 1]!;
    const r = Math.min(raio, Math.hypot(canto.x - antes.x, canto.y - antes.y) / 2, Math.hypot(depois.x - canto.x, depois.y - canto.y) / 2);
    const ent = unitario(antes, canto);
    const sai = unitario(canto, depois);
    d += ` L ${arredondar(canto.x - ent.x * r)} ${arredondar(canto.y - ent.y * r)} Q ${arredondar(canto.x)} ${arredondar(canto.y)} ${arredondar(canto.x + sai.x * r)} ${arredondar(canto.y + sai.y * r)}`;
  }
  const fim = pontos[pontos.length - 1]!;
  return `${d} L ${arredondar(fim.x)} ${arredondar(fim.y)}`;
}

function unitario(de: Posicao, para: Posicao): Posicao {
  const comprimento = Math.hypot(para.x - de.x, para.y - de.y) || 1;
  return { x: (para.x - de.x) / comprimento, y: (para.y - de.y) / comprimento };
}
