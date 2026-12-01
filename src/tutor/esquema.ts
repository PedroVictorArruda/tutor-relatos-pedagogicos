/**
 * Esquema JSON da resposta do LLM (contrato do CLAUDE.md). Usado na saída estruturada
 * do provedor. Só usa recursos que a API aceita: nada de minimum/maximum,
 * minLength/maxLength ou oneOf. O esquema garante o formato, não a verdade:
 * a validação do código (trecho existe no relato etc.) continua obrigatória.
 */
export const ESQUEMA_RESPOSTA = {
  type: 'object',
  properties: {
    criterios: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          atendido: { type: 'boolean' },
          trecho: { type: 'string' },
        },
        required: ['id', 'atendido', 'trecho'],
        additionalProperties: false,
      },
    },
    feedback: { type: 'string' },
  },
  required: ['criterios', 'feedback'],
  additionalProperties: false,
} as const;
