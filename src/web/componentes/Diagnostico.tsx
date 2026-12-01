import { useState } from 'react';
import type { QuestaoPublica } from '../tipos';

interface Props {
  questoes: QuestaoPublica[];
  nomes: Record<string, string>;
  enviando: boolean;
  erro: string | null;
  onEnviar: (respostas: { questao: string; escolha: number }[]) => void;
  onPular: () => void;
}

export function Diagnostico({ questoes, nomes, enviando, erro, onEnviar, onPular }: Props) {
  const [indice, setIndice] = useState(0);
  const [escolhas, setEscolhas] = useState<Record<string, number>>({});
  const questao = questoes[indice];
  if (!questao) return null;

  const ultima = indice === questoes.length - 1;
  const respondidas = Object.keys(escolhas).length;

  const enviar = () =>
    onEnviar(Object.entries(escolhas).map(([questao, escolha]) => ({ questao, escolha })));

  return (
    <section className="cartao diagnostico" aria-labelledby="titulo-questao">
      <p className="diagnostico__progresso">
        Questão {indice + 1} de {questoes.length} · {respondidas} respondida{respondidas === 1 ? '' : 's'}
      </p>
      <progress value={indice + 1} max={questoes.length} aria-label="Progresso do diagnóstico" />
      <h2 id="titulo-questao">{questao.pergunta}</h2>
      {nomes[questao.conceito] && <p className="diagnostico__conceito">Conceito: {nomes[questao.conceito]}</p>}

      <fieldset className="alternativas" disabled={enviando}>
        <legend className="so-leitor">Alternativas</legend>
        {questao.alternativas.map((texto, i) => (
          <label key={i} className={escolhas[questao.id] === i ? 'alternativa alternativa--marcada' : 'alternativa'}>
            <input
              type="radio"
              name={questao.id}
              checked={escolhas[questao.id] === i}
              onChange={() => setEscolhas({ ...escolhas, [questao.id]: i })}
            />
            <span>{texto}</span>
          </label>
        ))}
      </fieldset>

      {erro && <p className="erro" role="alert">{erro}</p>}

      <div className="acoes">
        <button type="button" className="botao botao--secundario" disabled={indice === 0 || enviando} onClick={() => setIndice(indice - 1)}>
          Anterior
        </button>
        {ultima ? (
          <button type="button" className="botao" disabled={enviando || respondidas === 0} onClick={enviar}>
            {enviando ? 'Corrigindo…' : 'Ver meu resultado'}
          </button>
        ) : (
          <button type="button" className="botao" disabled={enviando} onClick={() => setIndice(indice + 1)}>
            {escolhas[questao.id] === undefined ? 'Pular esta' : 'Próxima'}
          </button>
        )}
        <button type="button" className="botao botao--link" disabled={enviando} onClick={onPular}>
          Pular o diagnóstico
        </button>
      </div>
    </section>
  );
}
