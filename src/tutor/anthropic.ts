import Anthropic from '@anthropic-ai/sdk';
import { ESQUEMA_RESPOSTA } from './esquema';
import type { ClienteLLM, PedidoLLM } from './tipos';

/** Modelo da demonstração. Troque com LLM_MODEL (por exemplo claude-haiku-5-5, mais barato). */
export const MODELO_PADRAO = 'claude-sonnet-5-5';

export type Esforco = 'low' | 'medium' | 'high';

/** Só o que o cliente usa do SDK; facilita injetar um SDK falso nos testes. */
export interface SdkAnthropic {
  messages: Pick<Anthropic['messages'], 'create'>;
}

export interface OpcoesClienteAnthropic {
  sdk?: SdkAnthropic;
  modelo?: string;
  /** Quanto o modelo pensa antes de responder. Avaliar contra rubrica é tarefa simples: medium. */
  esforco?: Esforco;
  /** Teto de tokens da resposta, contando o raciocínio do modelo. */
  maxTokens?: number;
}

/**
 * Cliente da API da Anthropic. Pede saída estruturada (JSON com o esquema do contrato)
 * e devolve o texto cru; quem valida é o código (validarResposta).
 * Não envia temperature/top_p/top_k nem tenta desligar o thinking: esses modelos recusam.
 */
export class ClienteAnthropic implements ClienteLLM {
  readonly modelo: string;
  private readonly sdk: SdkAnthropic;
  private readonly esforco: Esforco;
  private readonly maxTokens: number;

  constructor(opcoes: OpcoesClienteAnthropic = {}) {
    this.sdk = opcoes.sdk ?? new Anthropic();
    this.modelo = opcoes.modelo ?? MODELO_PADRAO;
    this.esforco = opcoes.esforco ?? 'medium';
    this.maxTokens = opcoes.maxTokens ?? 8000;
  }

  async completar(pedido: PedidoLLM): Promise<string> {
    const resposta = await this.sdk.messages.create(
      {
        model: this.modelo,
        max_tokens: this.maxTokens,
        system: pedido.system,
        messages: [{ role: 'user', content: pedido.user }],
        output_config: {
          effort: this.esforco,
          format: { type: 'json_schema', schema: ESQUEMA_RESPOSTA },
        },
      },
      { signal: pedido.signal },
    );

    // Recusa por segurança: não há JSON a aproveitar. O avaliador trata como falha do LLM.
    if (resposta.stop_reason === 'refusal') throw new Error('O modelo recusou a requisição');

    return resposta.content
      .map((bloco) => (bloco.type === 'text' ? bloco.text : ''))
      .join('');
  }
}

/** Monta o cliente a partir de variáveis de ambiente (ANTHROPIC_API_KEY e LLM_MODEL). */
export function criarClienteDoAmbiente(
  env: Record<string, string | undefined> = process.env,
): ClienteAnthropic {
  const chave = env.ANTHROPIC_API_KEY?.trim();
  if (!chave) {
    throw new Error(
      'ANTHROPIC_API_KEY não definida. Copie .env.example para .env (que fica fora do git) e preencha a chave.',
    );
  }
  const modelo = env.LLM_MODEL?.trim() || MODELO_PADRAO;
  return new ClienteAnthropic({ sdk: new Anthropic({ apiKey: chave }), modelo });
}
