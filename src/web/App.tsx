import { useEffect, useMemo, useState } from 'react';
import {
  conceitoPorId,
  estaLiberado,
  prerequisitosFracos,
  proximoConceito,
  statusConceito,
  type SessaoCaso,
} from '../engine/index';
import { criarApi, ErroApi } from './api';
import { Chat, type Mensagem } from './componentes/Chat';
import { Diagnostico } from './componentes/Diagnostico';
import { Grafo, LegendaGrafo } from './componentes/Grafo';
import { ROTULO_STATUS } from './logica';
import type { Dominio, EstadoAluno, RespostaDiagnostico } from './tipos';

const api = criarApi();

type Fase = 'carregando' | 'falha' | 'inicio' | 'diagnostico' | 'resultado' | 'principal';

const ESTADO_VAZIO = (dominio: Dominio): EstadoAluno => ({
  notas: Object.fromEntries(dominio.grafo.conceitos.map((c) => [c.id, 0])),
  casosFeitos: [],
});

function mensagemDe(erro: unknown): string {
  return erro instanceof ErroApi ? erro.message : 'Algo inesperado aconteceu. Sua nota não foi alterada.';
}

export function App() {
  const [fase, setFase] = useState<Fase>('carregando');
  const [dominio, setDominio] = useState<Dominio | null>(null);
  const [falha, setFalha] = useState('');
  const [estado, setEstado] = useState<EstadoAluno | null>(null);
  const [resultadoDiag, setResultadoDiag] = useState<RespostaDiagnostico | null>(null);
  const [erroDiag, setErroDiag] = useState<string | null>(null);

  const [selecionado, setSelecionado] = useState<string | null>(null);
  const [sessao, setSessao] = useState<SessaoCaso | null>(null);
  const [mensagens, setMensagens] = useState<Mensagem[]>([]);
  const [rascunho, setRascunho] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [revisar, setRevisar] = useState<string[]>([]);
  const [mudaram, setMudaram] = useState<string[]>([]);

  const carregar = () => {
    setFase('carregando');
    api
      .dominio()
      .then((d) => {
        setDominio(d);
        setEstado(ESTADO_VAZIO(d));
        setFase('inicio');
      })
      .catch((e: unknown) => {
        setFalha(mensagemDe(e));
        setFase('falha');
      });
  };
  useEffect(carregar, []);

  const nomes = useMemo(
    () => Object.fromEntries((dominio?.grafo.conceitos ?? []).map((c) => [c.id, c.nome])),
    [dominio],
  );

  if (fase === 'carregando') return <Casca><p className="cartao">Carregando…</p></Casca>;
  if (fase === 'falha' || !dominio || !estado) {
    return (
      <Casca>
        <div className="cartao">
          <p className="erro" role="alert">{falha}</p>
          <button type="button" className="botao" onClick={carregar}>Tentar de novo</button>
        </div>
      </Casca>
    );
  }

  const casoAtivo = sessao !== null && !sessao.encerrada;

  const avisoExemplo =
    dominio.conteudoDeExemplo.length > 0 ? (
      <p className="faixa" role="note">
        Conteúdo de exemplo em uso ({dominio.conteudoDeExemplo.join(', ')}). Não use em testes com pessoas de fora.
      </p>
    ) : null;

  // O motor roda no navegador: o recomendado sai das notas atuais (a API devolve o mesmo valor).
  const recomendado = proximoConceito(dominio.grafo, estado.notas);

  // ---------- início e diagnóstico ----------
  if (fase === 'inicio') {
    return (
      <Casca>
        {avisoExemplo}
        <section className="cartao inicio">
          <h2>Escrever sobre crianças sem rótulos</h2>
          <p>
            Este tutor ajuda você a escrever relatos pedagógicos que descrevem o que a criança fez e disse, sem
            julgamentos, e que sejam úteis para quem lê depois.
          </p>
          <p>
            Você pode começar por um diagnóstico rápido de {dominio.diagnostico.length} {dominio.diagnostico.length === 1 ? 'questão' : 'questões'}, para o tutor saber por onde
            começar, ou ir direto para o mapa de conceitos. Nada fica guardado: ao fechar a página, o progresso some.
          </p>
          <div className="acoes">
            <button type="button" className="botao" disabled={dominio.diagnostico.length === 0} onClick={() => setFase('diagnostico')}>
              Fazer o diagnóstico
            </button>
            <button type="button" className="botao botao--secundario" onClick={irParaPrincipal}>
              Ir direto para o mapa
            </button>
          </div>
        </section>
      </Casca>
    );
  }

  if (fase === 'diagnostico') {
    return (
      <Casca>
        {avisoExemplo}
        <Diagnostico
          questoes={dominio.diagnostico}
          nomes={nomes}
          enviando={ocupado}
          erro={erroDiag}
          onPular={irParaPrincipal}
          onEnviar={(respostas) => {
            setOcupado(true);
            setErroDiag(null);
            api
              .diagnostico(respostas)
              .then((r) => {
                setResultadoDiag(r);
                setEstado(r.estado);
                setFase('resultado');
              })
              .catch((e: unknown) => setErroDiag(mensagemDe(e)))
              .finally(() => setOcupado(false));
          }}
        />
      </Casca>
    );
  }

  if (fase === 'resultado' && resultadoDiag) {
    const acertos = resultadoDiag.resultados.filter((r) => r.acertou).length;
    return (
      <Casca>
        <section className="cartao inicio">
          <h2>Diagnóstico concluído</h2>
          <p>
            Você acertou {acertos} de {resultadoDiag.resultados.length} questões respondidas.
          </p>
          <ul className="lista-resultado">
            {resultadoDiag.resultados.map((r) => (
              <li key={r.questao}>
                <span aria-hidden="true">{r.acertou ? '✔' : '✘'}</span> {nomes[r.conceito] ?? r.conceito}{' '}
                <span className="so-leitor">{r.acertou ? '(acertou)' : '(errou)'}</span>
              </li>
            ))}
          </ul>
          {recomendado && (
            <p>
              O tutor sugere começar por <strong>{recomendado}: {nomes[recomendado]}</strong>.
            </p>
          )}
          <button type="button" className="botao" onClick={irParaPrincipal}>Ver o mapa de conceitos</button>
        </section>
      </Casca>
    );
  }

  // ---------- tela principal ----------
  const conceitoSel = selecionado ? conceitoPorId(dominio.grafo, selecionado) : null;

  function irParaPrincipal() {
    setSelecionado((atual) => atual ?? recomendado);
    setFase('principal');
  }

  function abrirCaso(conceito: string) {
    if (!estado) return;
    setOcupado(true);
    setSelecionado(conceito);
    setRevisar([]);
    setMudaram([]);
    api
      .iniciarCaso(conceito, estado)
      .then((r) => {
        if (r.esgotado) {
          setSessao(null);
          setMensagens([{ tipo: 'aviso', texto: r.mensagem }]);
          setRevisar(r.sugestaoRevisao);
          return;
        }
        setSessao(r.sessao);
        setMensagens([{ tipo: 'caso', caso: r.caso }]);
        setRevisar(r.sugestaoRevisao);
        setRascunho('');
      })
      .catch((e: unknown) => setMensagens([{ tipo: 'erro', texto: mensagemDe(e) }]))
      .finally(() => setOcupado(false));
  }

  function enviarRelato() {
    if (!estado || !sessao) return;
    const texto = rascunho;
    setOcupado(true);
    api
      .enviarRelato(estado, sessao, texto)
      .then((r) => {
        setMensagens((ms) => [...ms, { tipo: 'aluno', texto }, { tipo: 'avaliacao', resposta: r }]);
        setMudaram(r.mudancas.map((m) => m.conceito));
        setEstado(r.estado);
        setSessao(r.sessao);
        setRevisar(r.revisar);
        setRascunho('');
      })
      // Em falha do LLM nada mudou no servidor: o relato continua na caixa para reenviar.
      .catch((e: unknown) => setMensagens((ms) => [...ms, { tipo: 'erro', texto: mensagemDe(e) }]))
      .finally(() => setOcupado(false));
  }

  function pedirDica() {
    if (!sessao) return;
    setOcupado(true);
    api
      .pedirDica(sessao)
      .then((r) => {
        setSessao(r.sessao);
        if (r.acao !== 'indisponivel' && r.texto && r.numeroDica) {
          const { texto, numeroDica } = r;
          setMensagens((ms) => [...ms, { tipo: 'dica', numero: numeroDica, texto, reexibida: r.acao === 'reexibir' }]);
        }
      })
      .catch((e: unknown) => setMensagens((ms) => [...ms, { tipo: 'erro', texto: mensagemDe(e) }]))
      .finally(() => setOcupado(false));
  }

  const nota = (id: string) => estado.notas[id] ?? 0;
  const fracos = selecionado ? prerequisitosFracos(dominio.grafo, estado.notas, selecionado) : [];
  const temCasos = (id: string) => (dominio.casosPorConceito[id] ?? 0) > 0;

  return (
    <Casca>
      {avisoExemplo}
      <div className="principal">
        <section className="painel painel--grafo" aria-label="Mapa de conceitos">
          <header className="painel__cabecalho">
            <h2>Mapa de conceitos</h2>
            {recomendado ? (
              <p>
                Próximo sugerido: <strong>{recomendado}</strong>
                <button type="button" className="botao botao--link" onClick={() => setSelecionado(recomendado)}>ver</button>
              </p>
            ) : (
              <p>Todos os conceitos estão dominados. Parabéns!</p>
            )}
          </header>
          <Grafo
            grafo={dominio.grafo}
            notas={estado.notas}
            recomendado={recomendado}
            selecionado={selecionado}
            mudaram={mudaram}
            onSelecionar={setSelecionado}
          />
          <LegendaGrafo />
        </section>

        <section className="painel painel--tutor" aria-label="Tutor">
          {conceitoSel ? (
            <div className="cartao ficha">
              <h2>{conceitoSel.id}: {conceitoSel.nome}</h2>
              <p>
                Nota <strong>{nota(conceitoSel.id)}</strong> de 100 · {ROTULO_STATUS[statusConceito(nota(conceitoSel.id))]}
                {conceitoSel.prerequisitos.length > 0 && (
                  <> · Pré-requisitos: {conceitoSel.prerequisitos.map((p) => `${p} (${nota(p)})`).join(', ')}</>
                )}
              </p>
              {!estaLiberado(dominio.grafo, estado.notas, conceitoSel.id) && (
                <p className="faixa faixa--aviso">
                  {fracos.join(', ')} {fracos.length === 1 ? 'está' : 'estão'} abaixo de 50. Vale revisar antes, mas você pode começar
                  por aqui se quiser.
                </p>
              )}
              {!temCasos(conceitoSel.id) && <p className="faixa">Ainda não há casos para este conceito.</p>}
              <div className="acoes">
                <button
                  type="button"
                  className="botao"
                  disabled={ocupado || casoAtivo || !temCasos(conceitoSel.id)}
                  onClick={() => abrirCaso(conceitoSel.id)}
                >
                  Praticar este conceito
                </button>
                {casoAtivo && (
                  <button
                    type="button"
                    className="botao botao--secundario"
                    disabled={ocupado}
                    onClick={() => {
                      setSessao(null);
                      setMensagens([{ tipo: 'aviso', texto: 'Caso abandonado. A nota não mudou.' }]);
                      setRevisar([]);
                    }}
                  >
                    Abandonar o caso
                  </button>
                )}
              </div>
            </div>
          ) : (
            <p className="cartao">Escolha um conceito no mapa para ver a nota e praticar.</p>
          )}

          {mensagens.length > 0 || casoAtivo ? (
            <Chat
              mensagens={mensagens}
              sessao={sessao}
              nomes={nomes}
              rascunho={rascunho}
              enviando={ocupado}
              revisar={revisar}
              onRascunho={setRascunho}
              onEnviar={enviarRelato}
              onDica={pedirDica}
              onRevisar={(id) => {
                setSessao(null);
                abrirCaso(id);
              }}
              onDispensarRevisao={() => setRevisar([])}
            />
          ) : null}

          {sessao?.encerrada && (
            <div className="acoes acoes--fim">
              {selecionado && temCasos(selecionado) && (
                <button type="button" className="botao botao--secundario" disabled={ocupado} onClick={() => abrirCaso(selecionado)}>
                  Outro caso de {selecionado}
                </button>
              )}
              {recomendado && (
                <button type="button" className="botao" disabled={ocupado} onClick={() => abrirCaso(recomendado)}>
                  Seguir a sugestão: {recomendado}
                </button>
              )}
            </div>
          )}
        </section>
      </div>
    </Casca>
  );
}

function Casca({ children }: { children: React.ReactNode }) {
  return (
    <div className="casca">
      <header className="topo">
        <h1>Tutor de Relatos Pedagógicos</h1>
      </header>
      <main>{children}</main>
    </div>
  );
}
