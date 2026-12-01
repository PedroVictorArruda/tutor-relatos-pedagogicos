import { conceitoPorId, ehObjeto } from './grafo';
import type { Grafo, Questao, RespostaDiagnostico, RespostaQuestao } from './tipos';

const NUMERO_DE_ALTERNATIVAS = 4;

/** Valida data/diagnostico.json contra o grafo. Lança Error com mensagem clara. */
export function carregarDiagnostico(bruto: unknown, grafo: Grafo): Questao[] {
  if (!Array.isArray(bruto)) {
    throw new Error('Diagnóstico inválido: esperada uma lista de questões');
  }

  const ids = new Set<string>();
  const conceitos = new Set<string>();
  return bruto.map((item: unknown, i: number): Questao => {
    if (!ehObjeto(item) || typeof item.id !== 'string' || item.id === '') {
      throw new Error(`Diagnóstico inválido: questão #${i + 1} sem "id"`);
    }
    const id = item.id;
    if (ids.has(id)) throw new Error(`Diagnóstico inválido: id repetido ${id}`);
    ids.add(id);

    if (typeof item.conceito !== 'string') {
      throw new Error(`Diagnóstico inválido: questão ${id} sem "conceito"`);
    }
    const conceito = conceitoPorId(grafo, item.conceito).id; // lança se não existir
    if (conceitos.has(conceito)) {
      throw new Error(`Diagnóstico inválido: o conceito ${conceito} tem mais de uma questão (${id})`);
    }
    conceitos.add(conceito);

    if (typeof item.pergunta !== 'string' || item.pergunta.trim() === '') {
      throw new Error(`Diagnóstico inválido: questão ${id} sem "pergunta"`);
    }
    const { alternativas, correta } = item;
    if (
      !Array.isArray(alternativas) ||
      alternativas.length !== NUMERO_DE_ALTERNATIVAS ||
      alternativas.some((a) => typeof a !== 'string' || a.trim() === '')
    ) {
      throw new Error(
        `Diagnóstico inválido: questão ${id} precisa de exatamente ${NUMERO_DE_ALTERNATIVAS} alternativas de texto`,
      );
    }
    if (
      typeof correta !== 'number' ||
      !Number.isInteger(correta) ||
      correta < 0 ||
      correta >= NUMERO_DE_ALTERNATIVAS
    ) {
      throw new Error(
        `Diagnóstico inválido: questão ${id}, "correta" deve ser um inteiro de 0 a ${NUMERO_DE_ALTERNATIVAS - 1}`,
      );
    }
    return { id, conceito, pergunta: item.pergunta, alternativas: alternativas as string[], correta };
  });
}

/**
 * Corrige as respostas e devolve acerto ou erro por conceito, na ordem recebida.
 * Questão sem resposta simplesmente não aparece (não vale nada). Lança Error se uma
 * resposta apontar para questão que não existe, alternativa inválida ou questão repetida.
 */
export function corrigirDiagnostico(
  questoes: Questao[],
  respostas: RespostaQuestao[],
): RespostaDiagnostico[] {
  const vistas = new Set<string>();
  return respostas.map(({ questao: id, escolha }) => {
    const questao = questoes.find((q) => q.id === id);
    if (!questao) throw new Error(`Questão inexistente: ${id}`);
    if (vistas.has(id)) throw new Error(`Questão ${id} respondida mais de uma vez`);
    vistas.add(id);
    if (!Number.isInteger(escolha) || escolha < 0 || escolha >= questao.alternativas.length) {
      throw new Error(`Questão ${id}: alternativa inválida`);
    }
    return { conceito: questao.conceito, acertou: escolha === questao.correta };
  });
}
