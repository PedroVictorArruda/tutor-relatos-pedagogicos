import { useEffect, useRef } from 'react';
import type { SessaoCaso } from '../../engine/index';
import { ROTULO_CLASSIFICACAO, rotuloBotaoDica, textoMudanca } from '../logica';
import type { CasoPublico, RespostaRelato } from '../tipos';

export type Mensagem =
  | { tipo: 'caso'; caso: CasoPublico }
  | { tipo: 'aluno'; texto: string }
  | { tipo: 'avaliacao'; resposta: RespostaRelato }
  | { tipo: 'dica'; numero: number; texto: string; reexibida: boolean }
  | { tipo: 'aviso'; texto: string }
  | { tipo: 'erro'; texto: string };

interface Props {
  mensagens: Mensagem[];
  sessao: SessaoCaso | null;
  nomes: Record<string, string>;
  rascunho: string;
  enviando: boolean;
  /** Sugestões de revisão (pré-requisitos fracos) ainda não tratadas. */
  revisar: string[];
  onRascunho: (texto: string) => void;
  onEnviar: () => void;
  onDica: () => void;
  onRevisar: (conceito: string) => void;
  onDispensarRevisao: () => void;
}

export const TAMANHO_MAXIMO_RELATO = 5000;

export function Chat(props: Props) {
  const { mensagens, sessao, nomes, rascunho, enviando, revisar } = props;
  const fim = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // jsdom e navegadores antigos podem não ter scrollIntoView
    fim.current?.scrollIntoView?.({ behavior: 'smooth', block: 'end' });
  }, [mensagens.length, enviando]);

  const ativo = sessao !== null && !sessao.encerrada;
  const dica = sessao ? rotuloBotaoDica(sessao) : null;
  const podeEnviar = ativo && !enviando && rascunho.trim() !== '';

  return (
    <section className="chat" aria-label="Conversa com o tutor">
      <div className="chat__log" role="log" aria-live="polite">
        {mensagens.map((m, i) => (
          <MensagemView key={i} mensagem={m} nomes={nomes} />
        ))}
        {enviando && <p className="balao balao--tutor balao--espera">Lendo seu relato…</p>}
        <div ref={fim} />
      </div>

      {revisar.length > 0 && (
        <div className="sugestao" role="status">
          <p>
            Antes de seguir, vale revisar{' '}
            {revisar.map((id) => `${id} (${nomes[id] ?? id})`).join(', ')}: a nota está abaixo de 50. A decisão é sua.
          </p>
          <div className="acoes">
            {revisar.map((id) => (
              <button key={id} type="button" className="botao botao--secundario" onClick={() => props.onRevisar(id)}>
                Revisar {id}
              </button>
            ))}
            <button type="button" className="botao botao--link" onClick={props.onDispensarRevisao}>
              Continuar assim mesmo
            </button>
          </div>
        </div>
      )}

      {ativo && (
        <form
          className="chat__entrada"
          onSubmit={(e) => {
            e.preventDefault();
            if (podeEnviar) props.onEnviar();
          }}
        >
          <label htmlFor="relato" className="so-leitor">Seu relato</label>
          <textarea
            id="relato"
            rows={5}
            value={rascunho}
            maxLength={TAMANHO_MAXIMO_RELATO}
            placeholder="Escreva aqui o seu relato…"
            disabled={enviando}
            onChange={(e) => props.onRascunho(e.target.value)}
          />
          <div className="chat__rodape">
            <span className="contador">{rascunho.length} / {TAMANHO_MAXIMO_RELATO}</span>
            <div className="acoes">
              <button type="button" className="botao botao--secundario" disabled={!dica?.ativo || enviando} onClick={props.onDica}>
                {dica?.texto}
              </button>
              <button type="submit" className="botao" disabled={!podeEnviar}>
                {enviando ? 'Enviando…' : 'Enviar relato'}
              </button>
            </div>
          </div>
        </form>
      )}
    </section>
  );
}

function MensagemView({ mensagem: m, nomes }: { mensagem: Mensagem; nomes: Record<string, string> }) {
  switch (m.tipo) {
    case 'caso':
      return (
        <article className="balao balao--tutor">
          <p className="balao__rotulo">Caso {m.caso.id} · {nomes[m.caso.conceito] ?? m.caso.conceito}</p>
          <p>{m.caso.cenario}</p>
          <p><strong>{m.caso.pergunta}</strong></p>
        </article>
      );
    case 'aluno':
      return (
        <article className="balao balao--aluno">
          <p className="balao__rotulo">Seu relato</p>
          <p className="texto-livre">{m.texto}</p>
        </article>
      );
    case 'dica':
      return (
        <article className="balao balao--dica">
          <p className="balao__rotulo">{m.reexibida ? `Dica ${m.numero} (de novo)` : `Dica ${m.numero}`}</p>
          <p>{m.texto}</p>
        </article>
      );
    case 'aviso':
      return <p className="balao balao--aviso">{m.texto}</p>;
    case 'erro':
      return <p className="balao balao--erro" role="alert">{m.texto}</p>;
    case 'avaliacao':
      return <Avaliacao r={m.resposta} />;
  }
}

function Avaliacao({ r }: { r: RespostaRelato }) {
  const rotuloDica = r.proximaAcao === 'dica' ? ` · dica ${r.numeroDica}` : '';
  return (
    <article className="balao balao--tutor">
      <p className={`selo selo--${r.classificacao}`}>
        {ROTULO_CLASSIFICACAO[r.classificacao]}
        {rotuloDica}
      </p>
      <p>{r.feedback}</p>

      <ul className="criterios">
        {r.criterios.map((c) => (
          <li key={c.id} className={c.atendido ? 'criterio criterio--ok' : 'criterio criterio--falta'}>
            <span className="criterio__marca" aria-hidden="true">{c.atendido ? '✔' : '✘'}</span>
            <span>
              <span className="so-leitor">{c.atendido ? 'Atendido: ' : 'Não atendido: '}</span>
              {c.texto}
              {c.herdado_de && <span className="criterio__heranca"> (herdado de {c.herdado_de})</span>}
              {c.atendido && c.trecho && <q className="criterio__trecho">{c.trecho}</q>}
            </span>
          </li>
        ))}
      </ul>

      {r.mudancas.length > 0 && (
        <p className="mudancas">
          Notas: {r.mudancas.map(textoMudanca).join(' · ')}
        </p>
      )}

      {r.relatoModelo && (
        <div className="modelo">
          <p className="balao__rotulo">Relato modelo</p>
          <p className="texto-livre">{r.relatoModelo}</p>
        </div>
      )}
    </article>
  );
}
