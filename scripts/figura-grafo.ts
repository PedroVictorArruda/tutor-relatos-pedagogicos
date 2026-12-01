// Gera a figura do grafo de conceitos em TikZ a partir de data/grafo.json, para o mini-artigo.
// Níveis em colunas, pré-requisito -> conceito. Cada seta tenta curvaturas crescentes até
// não cruzar nenhum outro nó. Preto e branco: objetivos finais têm borda dupla.
// Uso: `npm run figura-grafo`. Escreve docs/artigo/gerado/grafo.tex.
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { compararIds } from '../src/engine';
import { carregarDadosDeArquivos } from '../src/server/dados';

const DX = 2.6; // cm entre colunas (níveis)
const DY = 1.5; // cm entre nós da mesma coluna
const RAIO = 0.45; // cm
const FOLGA = 0.2; // cm de distância mínima entre a seta e um nó que não é dela
const ANGULOS = [0, 15, -15, 30, -30, 45, -45, 60, -60];

const { grafo } = carregarDadosDeArquivos();
const niveis = [...new Set(grafo.conceitos.map((c) => c.nivel))].sort((a, b) => a - b);

interface Ponto {
  x: number;
  y: number;
}

/** Pontos da curva que o TikZ desenha com `bend left=graus` entre a e b (Bézier cúbica). */
function curva(a: Ponto, b: Ponto, graus: number): Ponto[] {
  const teta = Math.atan2(b.y - a.y, b.x - a.x);
  const ang = (graus * Math.PI) / 180;
  const d = 0.3915 * Math.hypot(b.x - a.x, b.y - a.y);
  const p1 = { x: a.x + d * Math.cos(teta + ang), y: a.y + d * Math.sin(teta + ang) };
  const p2 = { x: b.x + d * Math.cos(teta + Math.PI - ang), y: b.y + d * Math.sin(teta + Math.PI - ang) };
  const pontos: Ponto[] = [];
  for (let i = 0; i <= 40; i += 1) {
    const t = i / 40;
    const u = 1 - t;
    pontos.push({
      x: u ** 3 * a.x + 3 * u ** 2 * t * p1.x + 3 * u * t ** 2 * p2.x + t ** 3 * b.x,
      y: u ** 3 * a.y + 3 * u ** 2 * t * p1.y + 3 * u * t ** 2 * p2.y + t ** 3 * b.y,
    });
  }
  return pontos;
}

function permutacoes<T>(itens: T[]): T[][] {
  if (itens.length <= 1) return [itens];
  return itens.flatMap((item, i) =>
    permutacoes([...itens.slice(0, i), ...itens.slice(i + 1)]).map((resto) => [item, ...resto]),
  );
}

interface Layout {
  posicao: Map<string, Ponto>;
  /** Curvatura escolhida para cada seta "pre->conceito"; undefined se nenhuma ficou livre. */
  curvas: Map<string, number | undefined>;
  custo: number;
}

function avaliar(ordem: string[][]): Layout {
  const posicao = new Map<string, Ponto>();
  ordem.forEach((coluna, k) => {
    coluna.forEach((id, i) => {
      posicao.set(id, { x: niveis[k]! * DX, y: ((coluna.length - 1) / 2 - i) * DY });
    });
  });
  const livre = (pontos: Ponto[], origem: string, destino: string): boolean => {
    for (const [id, centro] of posicao) {
      if (id === origem || id === destino) continue;
      if (pontos.some((p) => Math.hypot(p.x - centro.x, p.y - centro.y) < RAIO + FOLGA)) return false;
    }
    return true;
  };
  const curvas = new Map<string, number | undefined>();
  let custo = 0;
  for (const c of grafo.conceitos) {
    for (const pre of c.prerequisitos) {
      const graus = ANGULOS.find((g) => livre(curva(posicao.get(pre)!, posicao.get(c.id)!, g), pre, c.id));
      curvas.set(`${pre}->${c.id}`, graus);
      custo += graus === undefined ? 1000 : Math.abs(graus);
    }
  }
  return { posicao, curvas, custo };
}

const colunas = niveis.map((nivel) =>
  grafo.conceitos
    .filter((c) => c.nivel === nivel)
    .map((c) => c.id)
    .sort(compararIds),
);
let melhor: Layout | null = null;
const combinar = (k: number, escolhidas: string[][]): void => {
  if (k === colunas.length) {
    const candidato = avaliar(escolhidas);
    if (melhor === null || candidato.custo < melhor.custo) melhor = candidato;
    return;
  }
  for (const ordem of permutacoes(colunas[k]!)) combinar(k + 1, [...escolhidas, ordem]);
};
combinar(0, []);
const { posicao, curvas } = melhor as unknown as Layout;

const setas: string[] = [];
const semSolucao: string[] = [];
for (const c of grafo.conceitos) {
  for (const pre of c.prerequisitos) {
    const graus = curvas.get(`${pre}->${c.id}`);
    if (graus === undefined) semSolucao.push(`${pre}->${c.id}`);
    const curvatura = graus === undefined || graus === 0 ? '' : graus > 0 ? `[bend left=${graus}]` : `[bend right=${-graus}]`;
    setas.push(`\\draw[seta] (${pre}) to${curvatura} (${c.id});`);
  }
}

const topo = Math.max(...[...posicao.values()].map((p) => p.y)) + 1.1;
const linhas = [
  '\\begin{tikzpicture}[',
  '  no/.style={circle, draw, thick, minimum size=0.9cm, inner sep=0pt, font=\\small, fill=white},',
  '  objetivo/.style={no, double, double distance=1.2pt},',
  '  seta/.style={-{Stealth[length=2mm]}, shorten >=1pt, shorten <=1pt}]',
  ...niveis.map((n) => `  \\node[font=\\footnotesize] at (${(n * DX).toFixed(2)}, ${topo.toFixed(2)}) {Nível ${n}};`),
  ...grafo.conceitos.map((c) => {
    const p = posicao.get(c.id)!;
    const estilo = c.objetivo === null ? 'no' : 'objetivo';
    return `  \\node[${estilo}] (${c.id}) at (${p.x.toFixed(2)}, ${p.y.toFixed(2)}) {${c.id}};`;
  }),
  ...setas.map((s) => `  ${s}`),
  '\\end{tikzpicture}',
  '',
];

const saida = path.resolve(import.meta.dirname, '..', 'docs', 'artigo', 'gerado');
mkdirSync(saida, { recursive: true });
writeFileSync(path.join(saida, 'grafo.tex'), linhas.join('\n'), 'utf8');
const total = grafo.conceitos.reduce((n, c) => n + c.prerequisitos.length, 0);
console.log(`${grafo.conceitos.length} conceitos, ${niveis.length} níveis, ${total} setas.`);
if (semSolucao.length > 0) {
  console.log(`ATENÇÃO: sem curva livre para ${semSolucao.join(', ')}; conferir a figura.`);
  process.exitCode = 1;
} else {
  console.log('Nenhuma seta cruza outro nó.');
}
