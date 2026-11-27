import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { criarApp, type OpcoesApp } from '../../src/server/app';
import type { Dados } from '../../src/server/dados';
import type { ClienteLLM } from '../../src/tutor/index';
import { casos, diagnostico, grafo, rubricas } from '../helpers';

export const dados: Dados = { grafo, rubricas, casos, diagnostico, conteudoDeExemplo: [] };

export interface Resposta {
  status: number;
  /** Corpo já convertido de JSON (null se não for JSON). */
  json: any; // eslint-disable-line @typescript-eslint/no-explicit-any
  texto: string;
}

const abertos: Server[] = [];

/** Fecha todos os servidores abertos pelos testes. Use em afterEach. */
export async function fecharTudo(): Promise<void> {
  await Promise.all(
    abertos.splice(0).map((s) => new Promise<void>((resolver) => s.close(() => resolver()))),
  );
}

/** Sobe o app numa porta livre, com o cliente de LLM informado (normalmente o simulado). */
export async function subir(cliente: ClienteLLM, extra: Partial<OpcoesApp> = {}) {
  const app = criarApp({
    dados,
    cliente,
    tempoLimiteMs: 200,
    registrar: () => {},
    ...extra,
  });
  const servidor = await new Promise<Server>((resolver) => {
    const s = app.listen(0, '127.0.0.1', () => resolver(s));
  });
  abertos.push(servidor);
  const base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;

  async function chamar(metodo: string, caminho: string, corpo?: unknown): Promise<Resposta> {
    const r = await fetch(base + caminho, {
      method: metodo,
      headers: { 'content-type': 'application/json' },
      body: corpo === undefined ? undefined : typeof corpo === 'string' ? corpo : JSON.stringify(corpo),
    });
    const texto = await r.text();
    let json: unknown = null;
    try {
      json = JSON.parse(texto);
    } catch {
      // corpo que não é JSON
    }
    return { status: r.status, json, texto };
  }

  return {
    get: (caminho: string) => chamar('GET', caminho),
    post: (caminho: string, corpo?: unknown) => chamar('POST', caminho, corpo),
  };
}
