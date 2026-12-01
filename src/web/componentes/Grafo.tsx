import { useMemo } from 'react';
import { estaLiberado, statusConceito, type Grafo as GrafoDominio, type Notas } from '../../engine/index';
import { caminhoSVG, MEDIDAS_GRAFO, posicionar, ROTULO_STATUS, TAMANHO_NO, trajetoDaSeta } from '../logica';

const LARGURA_NO = TAMANHO_NO.largura;
const ALTURA_NO = TAMANHO_NO.altura;

interface Props {
  grafo: GrafoDominio;
  notas: Notas;
  recomendado: string | null;
  selecionado: string | null;
  /** Conceitos cuja nota mudou na última resposta (para destacar). */
  mudaram: string[];
  onSelecionar: (id: string) => void;
}

export function Grafo({ grafo, notas, recomendado, selecionado, mudaram, onSelecionar }: Props) {
  const posicoes = useMemo(() => posicionar(grafo), [grafo]);
  const { largura, altura } = MEDIDAS_GRAFO;

  const setas = grafo.conceitos.flatMap((c) =>
    c.prerequisitos.map((p) => ({ de: p, para: c.id })),
  );

  return (
    <div className="grafo-rolagem">
      <div className="grafo" style={{ width: largura, height: altura }}>
        <svg className="grafo__setas" width={largura} height={altura} aria-hidden="true">
          <defs>
            <marker id="ponta" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" className="seta__ponta" />
            </marker>
            <marker id="ponta-forte" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" className="seta__ponta seta__ponta--forte" />
            </marker>
          </defs>
          {setas.map(({ de, para }) => {
            if (!posicoes[de] || !posicoes[para]) return null;
            const forte = selecionado === de || selecionado === para;
            return (
              <path
                key={`${de}-${para}`}
                d={caminhoSVG(trajetoDaSeta(de, para, posicoes))}
                className={forte ? 'seta seta--forte' : 'seta'}
                markerEnd={forte ? 'url(#ponta-forte)' : 'url(#ponta)'}
              />
            );
          })}
        </svg>

        {grafo.conceitos.map((c) => {
          const pos = posicoes[c.id];
          if (!pos) return null;
          const nota = notas[c.id] ?? 0;
          const status = statusConceito(nota);
          const liberado = estaLiberado(grafo, notas, c.id);
          const classes = [
            'no',
            `no--${status}`,
            liberado ? '' : 'no--bloqueado',
            selecionado === c.id ? 'no--selecionado' : '',
            recomendado === c.id ? 'no--recomendado' : '',
            mudaram.includes(c.id) ? 'no--mudou' : '',
          ]
            .filter(Boolean)
            .join(' ');
          const descricao =
            `${c.id}: ${c.nome}. Nota ${nota} de 100, ${ROTULO_STATUS[status]}.` +
            (liberado ? '' : ' Tem pré-requisito abaixo de 50: vale revisar antes.') +
            (recomendado === c.id ? ' Recomendado agora.' : '');
          return (
            <button
              key={c.id}
              type="button"
              className={classes}
              style={{ left: pos.x - LARGURA_NO / 2, top: pos.y - ALTURA_NO / 2, width: LARGURA_NO, height: ALTURA_NO }}
              onClick={() => onSelecionar(c.id)}
              aria-label={descricao}
              aria-pressed={selecionado === c.id}
            >
              <span className="no__topo">
                <span className="no__id">{c.id}</span>
                <span className="no__status">{ROTULO_STATUS[status]}</span>
                <span className="no__nota">{nota}</span>
              </span>
              <span className="no__nome">{c.nome}</span>
              {recomendado === c.id && <span className="no__selo">Recomendado</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function LegendaGrafo() {
  return (
    <ul className="legenda" aria-label="Legenda do grafo">
      <li><span className="legenda__cor legenda__cor--iniciante" /> Iniciante (menos de 30)</li>
      <li><span className="legenda__cor legenda__cor--em_progresso" /> Em progresso (30 a 69)</li>
      <li><span className="legenda__cor legenda__cor--dominado" /> Dominado (70 ou mais)</li>
      <li><span className="legenda__cor legenda__cor--tracejado" /> Pré-requisito abaixo de 50</li>
    </ul>
  );
}
