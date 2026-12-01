// Ponto de entrada do servidor: `npm run servidor`. Lê data/, monta o cliente do LLM a
// partir do ambiente (ANTHROPIC_API_KEY, LLM_MODEL) e sobe a API.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { criarApp } from './app';
import { carregarDadosDeArquivos } from './dados';
import { ClienteSimuladoLocal, criarClienteDoAmbiente } from '../tutor/index';

const porta = Number(process.env.PORT) || 3001;

const dados = carregarDadosDeArquivos();
if (dados.conteudoDeExemplo.length > 0) {
  console.warn(
    `Aviso: usando conteúdo de EXEMPLO (${dados.conteudoDeExemplo.join(', ')}). ` +
      'Crie os arquivos de verdade em data/ antes da demonstração.',
  );
}

// LLM_MODO=simulado (ou --simulado) usa um avaliador falso (sem rede, sem chave): serve para desenvolver a
// tela e para demonstrar offline, nunca para avaliar pessoas de verdade.
const simulado = process.env.LLM_MODO === 'simulado' || process.argv.includes('--simulado');
const cliente = simulado ? new ClienteSimuladoLocal() : criarClienteDoAmbiente(process.env);
// Se a tela foi compilada (npm run build), o mesmo servidor a entrega: um comando só para a demonstração.
const pastaWeb = fileURLToPath(new URL('../../dist/web', import.meta.url));
const servirTela = existsSync(pastaWeb);
const app = criarApp({ dados, cliente, pastaWeb: servirTela ? pastaWeb : undefined });

app.listen(porta, () => {
  const quem = cliente instanceof ClienteSimuladoLocal ? 'avaliador SIMULADO (sem LLM)' : `modelo ${cliente.modelo}`;
  console.log(`Tutor de Relatos Pedagógicos: API em http://localhost:${porta} (${quem})`);
  console.log(
    servirTela
      ? `Tela em http://localhost:${porta}`
      : 'Tela não compilada: rode `npm run build` (ou `npm run web` para desenvolver).',
  );
});
