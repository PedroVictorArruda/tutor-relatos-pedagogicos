// Avaliador: monta o prompt, chama o LLM e valida a resposta. O LLM só lê o relato
// contra a rubrica; nota, classificação e escolha do conceito ficam em src/engine.
export * from './tipos';
export { ESQUEMA_RESPOSTA } from './esquema';
export { MENSAGENS_FALHA } from './mensagens';
export { montarPrompt, TAG_RELATO } from './prompt';
export { validarResposta } from './validar';
export { ClienteSimuladoLocal } from './simulado';
export { avaliarRelato, TEMPO_LIMITE_PADRAO_MS, type OpcoesAvaliacao } from './avaliador';
export {
  ClienteAnthropic,
  criarClienteDoAmbiente,
  MODELO_PADRAO,
  type Esforco,
  type OpcoesClienteAnthropic,
  type SdkAnthropic,
} from './anthropic';
