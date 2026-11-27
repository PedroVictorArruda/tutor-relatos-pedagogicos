import { MAX_DICAS, type Caso, type Notas, type SessaoCaso } from '../engine/index';
import { ehObjeto } from '../engine/grafo';
import type { Dados } from './dados';

/** Requisição inválida: vira resposta 400 (ou o status indicado) em JSON. */
export class ErroRequisicao extends Error {
  constructor(
    mensagem: string,
    readonly status = 400,
    readonly codigo = 'requisicao_invalida',
  ) {
    super(mensagem);
  }
}

export const TAMANHO_MAXIMO_RELATO = 5000;

/** Estado que o navegador guarda e devolve a cada chamada (o servidor não guarda nada). */
export interface EstadoAluno {
  notas: Notas;
  casosFeitos: string[];
}

function invalido(mensagem: string): never {
  throw new ErroRequisicao(mensagem);
}

export function lerCorpo(corpo: unknown): Record<string, unknown> {
  if (!ehObjeto(corpo)) invalido('O corpo da requisição deve ser um objeto JSON.');
  return corpo;
}

function inteiro(valor: unknown, campo: string, minimo: number, maximo: number): number {
  if (typeof valor !== 'number' || !Number.isInteger(valor) || valor < minimo || valor > maximo) {
    invalido(`"${campo}" deve ser um inteiro entre ${minimo} e ${maximo}.`);
  }
  return valor;
}

export function lerConceito(dados: Dados, bruto: unknown): string {
  if (typeof bruto !== 'string' || !dados.grafo.conceitos.some((c) => c.id === bruto)) {
    invalido('"conceito" não existe.');
  }
  return bruto;
}

/** Notas: só conceitos do grafo, inteiros de 0 a 100. Conceito que falta vale 0. */
export function lerEstado(dados: Dados, bruto: unknown): EstadoAluno {
  if (!ehObjeto(bruto)) invalido('"estado" deve ser um objeto { notas, casosFeitos }.');
  const { notas: notasBrutas, casosFeitos: feitosBrutos } = bruto;
  if (!ehObjeto(notasBrutas)) invalido('"estado.notas" deve ser um objeto.');
  if (!Array.isArray(feitosBrutos)) invalido('"estado.casosFeitos" deve ser uma lista.');

  const ids = new Set(dados.grafo.conceitos.map((c) => c.id));
  for (const id of Object.keys(notasBrutas)) {
    if (!ids.has(id)) invalido(`"estado.notas" tem o conceito ${id}, que não existe.`);
  }
  const notas: Notas = {};
  for (const id of ids) {
    notas[id] = id in notasBrutas ? inteiro(notasBrutas[id], `estado.notas.${id}`, 0, 100) : 0;
  }

  const idsDeCasos = new Set(dados.casos.map((c) => c.id));
  const casosFeitos: string[] = [];
  for (const id of feitosBrutos as unknown[]) {
    if (typeof id !== 'string' || !idsDeCasos.has(id)) {
      invalido('"estado.casosFeitos" tem um caso que não existe.');
    }
    if (!casosFeitos.includes(id)) casosFeitos.push(id);
  }
  return { notas, casosFeitos };
}

/** Sessão de um caso em andamento. Confere todos os campos e que o caso existe e é do conceito. */
export function lerSessao(dados: Dados, bruto: unknown): { sessao: SessaoCaso; caso: Caso } {
  if (!ehObjeto(bruto)) invalido('"sessao" deve ser um objeto.');
  const conceito = lerConceito(dados, bruto.conceito);

  if (typeof bruto.casoId !== 'string') invalido('"sessao.casoId" é obrigatório.');
  const caso = dados.casos.find((c) => c.id === bruto.casoId);
  if (!caso) invalido('"sessao.casoId" não existe.');
  if (caso.conceito !== conceito) invalido('"sessao.casoId" não é um caso deste conceito.');

  if (typeof bruto.parcialUsado !== 'boolean') invalido('"sessao.parcialUsado" deve ser verdadeiro ou falso.');
  if (typeof bruto.encerrada !== 'boolean') invalido('"sessao.encerrada" deve ser verdadeiro ou falso.');
  const penalizados = bruto.herdadosPenalizados;
  if (!Array.isArray(penalizados) || penalizados.length > 10) {
    invalido('"sessao.herdadosPenalizados" deve ser uma lista de números.');
  }
  const herdadosPenalizados = penalizados.map((id: unknown) =>
    inteiro(id, 'sessao.herdadosPenalizados', 1, 1000),
  );

  const sessao: SessaoCaso = {
    conceito,
    casoId: caso.id,
    dicasUsadas: inteiro(bruto.dicasUsadas, 'sessao.dicasUsadas', 0, MAX_DICAS),
    tentativas: inteiro(bruto.tentativas, 'sessao.tentativas', 0, 100),
    parcialUsado: bruto.parcialUsado,
    herdadosPenalizados,
    encerrada: bruto.encerrada,
  };
  return { sessao, caso };
}

export function lerRelato(bruto: unknown): string {
  if (typeof bruto !== 'string') invalido('"relato" deve ser um texto.');
  if (bruto.length > TAMANHO_MAXIMO_RELATO) {
    invalido(`O relato passou de ${TAMANHO_MAXIMO_RELATO} caracteres.`);
  }
  return bruto;
}
