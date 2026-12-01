import { describe, expect, it } from 'vitest';
import type { SessaoCaso } from '../../src/engine/index';
import {
  amostrarTrajeto,
  caminhoSVG,
  MEDIDAS_GRAFO,
  posicionar,
  rotuloBotaoDica,
  TAMANHO_NO,
  textoMudanca,
  trajetoDaSeta,
} from '../../src/web/logica';
import { grafo } from '../helpers';

const sessao = (parcial: Partial<SessaoCaso> = {}): SessaoCaso => ({
  conceito: 'C4',
  casoId: 'C4-01',
  dicasUsadas: 0,
  tentativas: 0,
  parcialUsado: false,
  herdadosPenalizados: [],
  encerrada: false,
  ...parcial,
});

describe('posicionar', () => {
  const pos = posicionar(grafo);

  it('dá uma posição a cada conceito, com o nó inteiro dentro do quadro', () => {
    for (const c of grafo.conceitos) {
      const p = pos[c.id];
      expect(p, c.id).toBeDefined();
      expect(p!.x - TAMANHO_NO.largura / 2, c.id).toBeGreaterThanOrEqual(0);
      expect(p!.x + TAMANHO_NO.largura / 2, c.id).toBeLessThanOrEqual(MEDIDAS_GRAFO.largura);
      expect(p!.y - TAMANHO_NO.altura / 2, c.id).toBeGreaterThanOrEqual(0);
      expect(p!.y + TAMANHO_NO.altura / 2, c.id).toBeLessThanOrEqual(MEDIDAS_GRAFO.altura);
    }
  });

  it('põe pré-requisitos sempre acima do conceito que dependem deles', () => {
    for (const c of grafo.conceitos) {
      for (const p of c.prerequisitos) expect(pos[p]!.y, `${p} -> ${c.id}`).toBeLessThan(pos[c.id]!.y);
    }
  });

  it('mantém conceitos do mesmo nível na mesma linha, sem nós sobrepostos', () => {
    for (const nivel of new Set(grafo.conceitos.map((c) => c.nivel))) {
      const xs = grafo.conceitos
        .filter((c) => c.nivel === nivel)
        .map((c) => pos[c.id]!)
        .sort((a, b) => a.x - b.x);
      for (const p of xs) expect(p.y).toBe(xs[0]!.y);
      for (let i = 1; i < xs.length; i++) expect(xs[i]!.x - xs[i - 1]!.x).toBeGreaterThan(TAMANHO_NO.largura + 8);
    }
  });

  it('é determinística', () => {
    expect(posicionar(grafo)).toEqual(pos);
  });
});

describe('textoMudanca', () => {
  it('mostra sinal, valor e motivo', () => {
    expect(textoMudanca({ conceito: 'C4', delta: 5, motivo: 'relato_parcial' })).toBe('C4 +5 (relato parcial)');
    expect(textoMudanca({ conceito: 'C2', delta: -5, motivo: 'criterio_herdado' })).toBe(
      'C2 −5 (critério herdado não atendido)',
    );
  });
});

describe('rotuloBotaoDica', () => {
  it('antes de tentar, oferece pedir dica', () => {
    expect(rotuloBotaoDica(sessao())).toEqual({ texto: 'Pedir dica (0 de 2 usadas)', ativo: true });
  });

  it('depois de um relato que falhou, só revê a última dica', () => {
    expect(rotuloBotaoDica(sessao({ tentativas: 1, dicasUsadas: 1 }))).toEqual({
      texto: 'Rever a última dica',
      ativo: true,
    });
  });

  it('desativa com as 2 dicas usadas ou com o caso encerrado', () => {
    expect(rotuloBotaoDica(sessao({ dicasUsadas: 2 })).ativo).toBe(false);
    expect(rotuloBotaoDica(sessao({ encerrada: true, dicasUsadas: 1 })).ativo).toBe(false);
  });
});

describe('trajetoDaSeta', () => {
  const pos = posicionar(grafo);
  const setas = grafo.conceitos.flatMap((c) => c.prerequisitos.map((p) => ({ de: p, para: c.id })));

  it('há uma seta por pré-requisito do grafo (18)', () => {
    expect(setas).toHaveLength(18);
  });

  it.each(setas.map((s) => [`${s.de} -> ${s.para}`, s.de, s.para] as const))(
    'a seta %s não passa por dentro de outro nó',
    (_nome, de, para) => {
      for (const p of amostrarTrajeto(trajetoDaSeta(de, para, pos))) {
        expect(p.x).toBeGreaterThan(0);
        expect(p.x).toBeLessThan(MEDIDAS_GRAFO.largura);
        for (const [id, o] of Object.entries(pos)) {
          if (id === de || id === para) continue;
          const dentro =
            Math.abs(p.x - o.x) < TAMANHO_NO.largura / 2 && Math.abs(p.y - o.y) < TAMANHO_NO.altura / 2;
          expect(dentro, `${de}->${para} atravessa ${id}`).toBe(false);
        }
      }
    },
  );

  it('entre níveis vizinhos é uma curva; ao pular níveis é uma rota por corredores', () => {
    expect(trajetoDaSeta('C2', 'C3', pos).tipo).toBe('curva');
    expect(trajetoDaSeta('C2', 'C4', pos).tipo).toBe('rota');
  });

  it('começa na base do pré-requisito e termina perto do topo do conceito', () => {
    for (const [de, para] of [['C2', 'C3'], ['C1', 'C10']] as const) {
      const pontos = amostrarTrajeto(trajetoDaSeta(de, para, pos));
      expect(pontos[0]).toEqual({ x: pos[de]!.x, y: pos[de]!.y + TAMANHO_NO.altura / 2 });
      const ultimo = pontos[pontos.length - 1]!;
      expect(ultimo.x).toBeCloseTo(pos[para]!.x, 5);
      expect(ultimo.y).toBeLessThan(pos[para]!.y);
    }
  });

  it('gera um caminho SVG para os dois tipos', () => {
    expect(caminhoSVG(trajetoDaSeta('C2', 'C3', pos))).toMatch(/^M [\d.]+ [\d.]+ C /);
    expect(caminhoSVG(trajetoDaSeta('C2', 'C4', pos))).toMatch(/^M [\d.]+ [\d.]+ L .* Q /);
  });
});
