import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import {
  carregarCasos,
  carregarDiagnostico,
  carregarGrafo,
  carregarRubricas,
  type Caso,
  type Grafo,
  type Questao,
  type Rubrica,
} from '../engine/index';

export interface Dados {
  grafo: Grafo;
  rubricas: Rubrica[];
  casos: Caso[];
  diagnostico: Questao[];
  /** Arquivos de exemplo (data/*.exemplo.json) usados porque o arquivo de verdade não existe. */
  conteudoDeExemplo: string[];
}

export const PASTA_DATA_PADRAO = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../data',
);

function lerJson(pasta: string, arquivo: string): unknown {
  const caminho = path.join(pasta, arquivo);
  try {
    return JSON.parse(readFileSync(caminho, 'utf8'));
  } catch (erro) {
    throw new Error(`data/${arquivo}: ${erro instanceof Error ? erro.message : String(erro)}`, {
      cause: erro,
    });
  }
}

/**
 * Lê e valida os arquivos de data/. O grafo é obrigatório. Rubricas, casos e diagnóstico
 * usam o arquivo `.exemplo.json` quando o de verdade ainda não existe (útil enquanto o
 * conteúdo está sendo escrito), e isso fica registrado em `conteudoDeExemplo`.
 * Qualquer erro de formato lança com o nome do arquivo e do item com problema.
 */
export function carregarDadosDeArquivos(pasta: string = PASTA_DATA_PADRAO): Dados {
  const conteudoDeExemplo: string[] = [];
  const ler = (base: string): unknown => {
    if (existsSync(path.join(pasta, `${base}.json`))) return lerJson(pasta, `${base}.json`);
    conteudoDeExemplo.push(`${base}.exemplo.json`);
    return lerJson(pasta, `${base}.exemplo.json`);
  };
  const com = <T>(arquivo: string, carregar: () => T): T => {
    try {
      return carregar();
    } catch (erro) {
      throw new Error(`data/${arquivo}: ${erro instanceof Error ? erro.message : String(erro)}`, {
        cause: erro,
      });
    }
  };

  const grafo = com('grafo.json', () => carregarGrafo(lerJson(pasta, 'grafo.json')));
  const rubricas = com('rubricas.json', () => carregarRubricas(ler('rubricas'), grafo));
  const casos = com('casos.json', () => carregarCasos(ler('casos'), grafo, rubricas));
  const diagnostico = com('diagnostico.json', () => carregarDiagnostico(ler('diagnostico'), grafo));
  return { grafo, rubricas, casos, diagnostico, conteudoDeExemplo };
}
