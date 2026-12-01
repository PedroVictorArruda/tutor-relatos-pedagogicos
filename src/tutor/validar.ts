import { ehObjeto } from '../engine/grafo';
import type { Rubrica } from '../engine/index';
import type { DetalheCriterio, ResultadoValidacao } from './tipos';

/** Tira a cerca de código (```json ... ```) que alguns modelos põem em volta do JSON. */
function extrairJson(texto: string): string {
  const limpo = texto.trim();
  const cerca = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(limpo);
  return cerca ? cerca[1]! : limpo;
}

/** Comparação tolerante a espaços (e quebras de linha) e a maiúsculas. */
function normalizar(texto: string): string {
  return texto.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();
}

interface Registro {
  afirmou: boolean;
  negou: boolean;
  trechoInvalido: boolean;
  trechoValido: string;
}

/**
 * Validação obrigatória da resposta do LLM antes de o motor usar qualquer coisa:
 * 1. parsear o JSON (se falhar, quem chama tenta de novo);
 * 2. descartar critérios cujo id não existe na rubrica;
 * 3. critério "atendido" só vale se o trecho existe de fato no relato do aluno;
 * 4. critério da rubrica que não veio conta como não atendido.
 * Se o LLM se contradiz sobre um critério, ele não conta como atendido.
 */
export function validarResposta(texto: string, rubrica: Rubrica, relato: string): ResultadoValidacao {
  let bruto: unknown;
  try {
    bruto = JSON.parse(extrairJson(texto));
  } catch {
    return { ok: false, erro: 'json_invalido', detalhe: 'A resposta não é um JSON válido' };
  }
  if (!ehObjeto(bruto) || !Array.isArray(bruto.criterios) || typeof bruto.feedback !== 'string') {
    return {
      ok: false,
      erro: 'formato_invalido',
      detalhe: 'Esperado { "criterios": [...], "feedback": "..." }',
    };
  }

  const idsDaRubrica = new Set(rubrica.criterios.map((c) => c.id));
  const relatoNormalizado = normalizar(relato);
  const descartados: number[] = [];
  const registros = new Map<number, Registro>();

  for (const entrada of bruto.criterios as unknown[]) {
    if (
      !ehObjeto(entrada) ||
      typeof entrada.id !== 'number' ||
      !Number.isInteger(entrada.id) ||
      typeof entrada.atendido !== 'boolean'
    ) {
      continue; // entrada malformada: é como se o LLM não tivesse falado desse critério
    }
    const id = entrada.id;
    if (!idsDaRubrica.has(id)) {
      if (!descartados.includes(id)) descartados.push(id);
      continue;
    }

    const registro = registros.get(id) ?? {
      afirmou: false,
      negou: false,
      trechoInvalido: false,
      trechoValido: '',
    };
    if (entrada.atendido) {
      registro.afirmou = true;
      const trecho = typeof entrada.trecho === 'string' ? entrada.trecho : '';
      const procurado = normalizar(trecho);
      if (procurado !== '' && relatoNormalizado.includes(procurado)) {
        if (registro.trechoValido === '') registro.trechoValido = trecho.trim();
      } else {
        registro.trechoInvalido = true;
      }
    } else {
      registro.negou = true;
    }
    registros.set(id, registro);
  }

  const criteriosAtendidos: number[] = [];
  const divergencias: number[] = [];
  const detalhes: DetalheCriterio[] = rubrica.criterios.map(({ id }): DetalheCriterio => {
    const registro = registros.get(id);
    if (!registro) return { id, atendido: false, trecho: '', motivo: 'ausente' };
    if (!registro.afirmou) return { id, atendido: false, trecho: '', motivo: 'nao_atendido' };
    if (registro.negou) {
      divergencias.push(id);
      return { id, atendido: false, trecho: '', motivo: 'conflito' };
    }
    if (registro.trechoInvalido) {
      divergencias.push(id);
      return { id, atendido: false, trecho: '', motivo: 'trecho_invalido' };
    }
    criteriosAtendidos.push(id);
    return { id, atendido: true, trecho: registro.trechoValido, motivo: 'atendido' };
  });

  return {
    ok: true,
    resposta: {
      criteriosAtendidos,
      detalhes,
      descartados,
      divergencias,
      feedback: bruto.feedback.trim(),
    },
  };
}
