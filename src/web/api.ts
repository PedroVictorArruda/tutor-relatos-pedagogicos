// Cliente da API do tutor. Só fala com o servidor; nenhuma regra de nota mora aqui.
import type { SessaoCaso } from '../engine/index';
import type {
  Dominio,
  EstadoAluno,
  RespostaDiagnostico,
  RespostaDica,
  RespostaIniciar,
  RespostaRelato,
} from './tipos';

export class ErroApi extends Error {
  constructor(
    message: string,
    readonly codigo: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'ErroApi';
  }
}

const MENSAGEM_SEM_SERVIDOR =
  'Não consegui falar com o servidor. Confira se ele está rodando e tente de novo. Sua nota não foi alterada.';

export type Fetch = (entrada: string, init?: RequestInit) => Promise<Response>;

export function criarApi(buscar: Fetch = (entrada, init) => fetch(entrada, init)) {
  async function chamar<T>(caminho: string, corpo?: unknown): Promise<T> {
    let resposta: Response;
    try {
      resposta = await buscar(
        caminho,
        corpo === undefined
          ? undefined
          : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) },
      );
    } catch {
      throw new ErroApi(MENSAGEM_SEM_SERVIDOR, 'sem_servidor', 0);
    }

    let json: unknown = null;
    try {
      json = await resposta.json();
    } catch {
      // corpo vazio ou que não é JSON: tratado abaixo
    }
    if (!resposta.ok) {
      const e = (json ?? {}) as { erro?: unknown; mensagem?: unknown };
      throw new ErroApi(
        typeof e.mensagem === 'string' ? e.mensagem : MENSAGEM_SEM_SERVIDOR,
        typeof e.erro === 'string' ? e.erro : 'desconhecido',
        resposta.status,
      );
    }
    if (json === null) throw new ErroApi(MENSAGEM_SEM_SERVIDOR, 'resposta_vazia', resposta.status);
    return json as T;
  }

  return {
    dominio: () => chamar<Dominio>('/api/dominio'),
    diagnostico: (respostas: { questao: string; escolha: number }[]) =>
      chamar<RespostaDiagnostico>('/api/diagnostico', { respostas }),
    iniciarCaso: (conceito: string, estado: EstadoAluno) =>
      chamar<RespostaIniciar>('/api/caso/iniciar', { conceito, estado }),
    pedirDica: (sessao: SessaoCaso) => chamar<RespostaDica>('/api/caso/dica', { sessao }),
    enviarRelato: (estado: EstadoAluno, sessao: SessaoCaso, relato: string) =>
      chamar<RespostaRelato>('/api/caso/relato', { estado, sessao, relato }),
  };
}

export type Api = ReturnType<typeof criarApi>;
