import type { ErroAvaliacao } from './tipos';

/**
 * Textos fixos para quando o LLM falha ou demora. Ficam no código, não vêm do LLM,
 * e não prometem nota nem dica: nenhuma nota muda quando a avaliação falha.
 */
export const MENSAGENS_FALHA: Record<ErroAvaliacao, string> = {
  relato_vazio: 'Escreva o seu relato antes de enviar. Ele não pode ficar em branco.',
  resposta_invalida:
    'Não consegui avaliar o seu relato desta vez. Sua nota não foi alterada. Tente enviar de novo em instantes.',
  llm_indisponivel:
    'O tutor está demorando para responder. Sua nota não foi alterada. Tente enviar o relato de novo em instantes.',
};
