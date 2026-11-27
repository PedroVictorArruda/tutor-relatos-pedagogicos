import { MENSAGENS_FALHA } from './mensagens';
import { montarPrompt } from './prompt';
import type { ClienteLLM, EntradaAvaliacao, ErroAvaliacao, ResultadoAvaliacao } from './tipos';
import { validarResposta } from './validar';

export const TEMPO_LIMITE_PADRAO_MS = 30_000;
/** Uma chamada e, se falhar, uma nova tentativa. */
const MAX_TENTATIVAS = 2;

export interface OpcoesAvaliacao {
  cliente: ClienteLLM;
  /** Tempo máximo de cada chamada ao LLM. */
  tempoLimiteMs?: number;
}

async function comTempoLimite<T>(
  executar: (signal: AbortSignal) => Promise<T>,
  ms: number,
): Promise<T> {
  const controller = new AbortController();
  let temporizador: ReturnType<typeof setTimeout> | undefined;
  const limite = new Promise<never>((_, rejeitar) => {
    temporizador = setTimeout(() => {
      controller.abort();
      rejeitar(new Error('Tempo limite excedido'));
    }, ms);
  });
  try {
    // Promise.resolve().then() também captura erro lançado de forma síncrona
    return await Promise.race([Promise.resolve().then(() => executar(controller.signal)), limite]);
  } finally {
    clearTimeout(temporizador);
  }
}

function falha(erro: ErroAvaliacao, tentativas: number): ResultadoAvaliacao {
  return { ok: false, erro, mensagem: MENSAGENS_FALHA[erro], tentativas };
}

/**
 * Lê o relato contra a rubrica pelo LLM e devolve só o que o código aceitou.
 * Nunca lança. Se o LLM falhar, demorar ou responder fora do contrato, tenta
 * mais uma vez e depois devolve erro com mensagem fixa. Em erro, quem chama não
 * deve alterar nenhuma nota.
 */
export async function avaliarRelato(
  entrada: EntradaAvaliacao,
  opcoes: OpcoesAvaliacao,
): Promise<ResultadoAvaliacao> {
  if (entrada.relato.trim() === '') return falha('relato_vazio', 0);

  const { system, user } = montarPrompt(entrada);
  const tempoLimite = opcoes.tempoLimiteMs ?? TEMPO_LIMITE_PADRAO_MS;
  let ultimoErro: ErroAvaliacao = 'llm_indisponivel';

  for (let tentativa = 1; tentativa <= MAX_TENTATIVAS; tentativa++) {
    let texto: unknown;
    try {
      texto = await comTempoLimite(
        (signal) => opcoes.cliente.completar({ system, user, signal }),
        tempoLimite,
      );
    } catch {
      ultimoErro = 'llm_indisponivel';
      continue;
    }

    if (typeof texto !== 'string') {
      ultimoErro = 'resposta_invalida';
      continue;
    }
    const validacao = validarResposta(texto, entrada.rubrica, entrada.relato);
    if (validacao.ok) return { ok: true, resposta: validacao.resposta, tentativas: tentativa };
    ultimoErro = 'resposta_invalida';
  }

  return falha(ultimoErro, MAX_TENTATIVAS);
}
