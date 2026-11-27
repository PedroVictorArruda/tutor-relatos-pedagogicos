// Motor puro do tutor: sem rede e sem LLM. Roda igual no servidor e no navegador.
export * from './tipos';
export * from './regras';
export {
  carregarGrafo,
  compararIds,
  conceitoPorId,
  criarNotas,
  estaLiberado,
  prerequisitosFracos,
  proximoConceito,
  statusConceito,
} from './grafo';
export { aplicarDiagnostico } from './nota';
export { carregarRubricas, classificarRelato, rubricaDoConceito } from './rubricas';
export { aplicarRelato, iniciarCaso, pedirDica } from './caso';
export { carregarCasos, proximoCaso } from './casos';
export { carregarDiagnostico, corrigirDiagnostico } from './diagnostico';
