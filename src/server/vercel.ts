// Entrada do servidor na Vercel: o mesmo app Express de `npm run servidor`, exportado como
// função serverless (a Vercel chama o app a cada requisição). Os dados ficam em ./data, ao lado
// do arquivo empacotado (ver scripts/build-vercel.ts). A tela estática é servida pela própria
// Vercel, então aqui só existe a API.
import { fileURLToPath } from 'node:url';
import { criarApp } from './app';
import { carregarDadosDeArquivos } from './dados';
import { ClienteSimuladoLocal, criarClienteDoAmbiente } from '../tutor/index';

const dados = carregarDadosDeArquivos(fileURLToPath(new URL('./data', import.meta.url)));
const cliente =
  process.env.LLM_MODO === 'simulado' ? new ClienteSimuladoLocal() : criarClienteDoAmbiente(process.env);

export default criarApp({ dados, cliente });
