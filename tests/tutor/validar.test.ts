import { describe, expect, it } from 'vitest';
import { validarResposta } from '../../src/tutor/index';
import { RELATO_BOM, RESPOSTA_TUDO_CERTO, respostaJson, rubricaC4, rubricaC9 } from './helpers';

function validar(texto: string, relato = RELATO_BOM, rubrica = rubricaC4) {
  const r = validarResposta(texto, rubrica, relato);
  if (!r.ok) throw new Error(`esperava resposta válida, veio ${r.erro}: ${r.detalhe}`);
  return r.resposta;
}

describe('validarResposta: caminho feliz', () => {
  it('aceita critérios atendidos com trecho que existe no relato', () => {
    const r = validar(RESPOSTA_TUDO_CERTO);
    expect(r.criteriosAtendidos).toEqual([1, 2, 3]);
    expect(r.descartados).toEqual([]);
    expect(r.divergencias).toEqual([]);
    expect(r.feedback).toBe('Relato descritivo, sem rótulos. Muito bem.');
    expect(r.detalhes.map((d) => d.motivo)).toEqual(['atendido', 'atendido', 'atendido']);
  });

  it('critério não atendido (atendido: false) fica de fora', () => {
    const r = validar(
      respostaJson([
        { id: 1, atendido: true, trecho: 'Joãozinho puxou o carrinho' },
        { id: 2, atendido: false, trecho: '' },
        { id: 3, atendido: false, trecho: '' },
      ]),
    );
    expect(r.criteriosAtendidos).toEqual([1]);
    expect(r.divergencias).toEqual([]);
    expect(r.detalhes[1]).toMatchObject({ id: 2, atendido: false, motivo: 'nao_atendido' });
  });

  it('devolve um detalhe por critério da rubrica, na ordem da rubrica', () => {
    const r = validar(
      respostaJson([
        { id: 3, atendido: false, trecho: '' },
        { id: 1, atendido: false, trecho: '' },
        { id: 2, atendido: false, trecho: '' },
      ]),
    );
    expect(r.detalhes.map((d) => d.id)).toEqual([1, 2, 3]);
  });

  it('aceita o JSON dentro de uma cerca de código (```json)', () => {
    const r = validar('```json\n' + RESPOSTA_TUDO_CERTO + '\n```');
    expect(r.criteriosAtendidos).toEqual([1, 2, 3]);
  });
});

describe('validarResposta: regra 2, critério que não existe na rubrica é descartado', () => {
  it('descarta o critério inventado e não o conta como atendido', () => {
    const r = validar(
      respostaJson([
        { id: 1, atendido: true, trecho: 'Joãozinho puxou o carrinho' },
        { id: 99, atendido: true, trecho: 'Joãozinho puxou o carrinho' },
      ]),
    );
    expect(r.descartados).toEqual([99]);
    expect(r.criteriosAtendidos).toEqual([1]);
    expect(r.detalhes).toHaveLength(3); // só os 3 critérios reais
  });

  it('um critério inventado não ajuda a relato incompleto a virar correto', () => {
    const r = validar(
      respostaJson([
        { id: 1, atendido: true, trecho: 'Joãozinho puxou o carrinho' },
        { id: 4, atendido: true, trecho: 'Joãozinho puxou o carrinho' },
        { id: 5, atendido: true, trecho: 'Joãozinho puxou o carrinho' },
      ]),
    );
    expect(r.criteriosAtendidos).toEqual([1]);
  });

  it('descarta entradas malformadas (id que não é inteiro, atendido que não é booleano)', () => {
    const texto = JSON.stringify({
      criterios: [
        { id: '1', atendido: true, trecho: 'Joãozinho puxou o carrinho' },
        { id: 2, atendido: 'true', trecho: 'correu até o escorregador' },
        { id: 3, atendido: true, trecho: 'A professora o chamou duas vezes' },
        null,
        'texto solto',
      ],
      feedback: 'ok',
    });
    const r = validar(texto);
    expect(r.criteriosAtendidos).toEqual([3]);
  });
});

describe('validarResposta: regra 3, o trecho precisa existir no relato do aluno', () => {
  it('trecho que não existe derruba o critério e vira divergência', () => {
    const r = validar(
      respostaJson([
        { id: 1, atendido: true, trecho: 'Joãozinho puxou o carrinho' },
        { id: 2, atendido: true, trecho: 'ele agrediu a colega de propósito' }, // não está no relato
        { id: 3, atendido: true, trecho: 'A professora o chamou duas vezes' },
      ]),
    );
    expect(r.criteriosAtendidos).toEqual([1, 3]);
    expect(r.divergencias).toEqual([2]);
    expect(r.detalhes[1]).toMatchObject({ id: 2, atendido: false, motivo: 'trecho_invalido' });
  });

  it('tolera diferença de maiúsculas e minúsculas', () => {
    const r = validar(
      respostaJson([{ id: 1, atendido: true, trecho: 'JOÃOZINHO PUXOU O CARRINHO' }]),
    );
    expect(r.criteriosAtendidos).toEqual([1]);
  });

  it('tolera espaços e quebras de linha diferentes', () => {
    const relato = 'Joãozinho   puxou\no carrinho\n\nda mão de Maria.';
    const r = validar(
      respostaJson([{ id: 1, atendido: true, trecho: '  joãozinho puxou o   carrinho da mão  ' }]),
      relato,
    );
    expect(r.criteriosAtendidos).toEqual([1]);
  });

  it('não tolera palavras diferentes nem ordem trocada', () => {
    const r = validar(
      respostaJson([
        { id: 1, atendido: true, trecho: 'Joãozinho pegou o carrinho' },
        { id: 2, atendido: true, trecho: 'carrinho puxou Joãozinho o' },
      ]),
    );
    expect(r.criteriosAtendidos).toEqual([]);
    expect(r.divergencias).toEqual([1, 2]);
  });

  it('trecho vazio com atendido: true não vale (vazio "existe" em qualquer texto)', () => {
    const r = validar(
      respostaJson([
        { id: 1, atendido: true, trecho: '' },
        { id: 2, atendido: true, trecho: '   ' },
      ]),
    );
    expect(r.criteriosAtendidos).toEqual([]);
    expect(r.divergencias).toEqual([1, 2]);
  });

  it('trecho ausente (campo faltando) com atendido: true não vale', () => {
    const texto = JSON.stringify({ criterios: [{ id: 1, atendido: true }], feedback: 'ok' });
    const r = validar(texto);
    expect(r.criteriosAtendidos).toEqual([]);
    expect(r.divergencias).toEqual([1]);
  });

  it('o LLM dizer que todos foram atendidos, sem trechos reais, não rende nenhum critério', () => {
    const r = validar(
      respostaJson([
        { id: 1, atendido: true, trecho: 'trecho inventado um' },
        { id: 2, atendido: true, trecho: 'trecho inventado dois' },
        { id: 3, atendido: true, trecho: 'trecho inventado três' },
      ]),
    );
    expect(r.criteriosAtendidos).toEqual([]);
    expect(r.divergencias).toEqual([1, 2, 3]);
  });
});

describe('validarResposta: regra 4, critério que não veio conta como não atendido', () => {
  it('critério ausente aparece como "ausente" e não entra nos atendidos', () => {
    const r = validar(respostaJson([{ id: 1, atendido: true, trecho: 'Joãozinho puxou o carrinho' }]));
    expect(r.criteriosAtendidos).toEqual([1]);
    expect(r.detalhes[1]).toMatchObject({ id: 2, atendido: false, motivo: 'ausente' });
    expect(r.detalhes[2]).toMatchObject({ id: 3, atendido: false, motivo: 'ausente' });
    expect(r.divergencias).toEqual([]); // ausência não é divergência: o LLM não afirmou nada
  });

  it('lista de critérios vazia: nenhum atendido', () => {
    expect(validar(respostaJson([])).criteriosAtendidos).toEqual([]);
  });
});

describe('validarResposta: critério repetido', () => {
  it('se o LLM se contradiz sobre o mesmo critério, ele não conta como atendido', () => {
    const r = validar(
      respostaJson([
        { id: 1, atendido: true, trecho: 'Joãozinho puxou o carrinho' },
        { id: 1, atendido: false, trecho: '' },
      ]),
    );
    expect(r.criteriosAtendidos).toEqual([]);
    expect(r.divergencias).toEqual([1]);
    expect(r.detalhes[0]).toMatchObject({ id: 1, atendido: false, motivo: 'conflito' });
  });

  it('repetição consistente (mesmo veredito válido) conta uma vez só', () => {
    const r = validar(
      respostaJson([
        { id: 1, atendido: true, trecho: 'Joãozinho puxou o carrinho' },
        { id: 1, atendido: true, trecho: 'da mão de Maria' },
      ]),
    );
    expect(r.criteriosAtendidos).toEqual([1]);
  });
});

describe('validarResposta: regra 1, JSON inválido', () => {
  it('texto que não é JSON', () => {
    const r = validarResposta('Claro! Aqui está a avaliação do relato.', rubricaC4, RELATO_BOM);
    expect(r).toMatchObject({ ok: false, erro: 'json_invalido' });
  });

  it('JSON cortado no meio (resposta truncada)', () => {
    const r = validarResposta(RESPOSTA_TUDO_CERTO.slice(0, 60), rubricaC4, RELATO_BOM);
    expect(r).toMatchObject({ ok: false, erro: 'json_invalido' });
  });

  it('texto vazio', () => {
    expect(validarResposta('', rubricaC4, RELATO_BOM)).toMatchObject({ ok: false });
  });

  it.each([
    ['JSON que não é objeto', '[1, 2, 3]'],
    ['sem "criterios"', JSON.stringify({ feedback: 'ok' })],
    ['"criterios" que não é lista', JSON.stringify({ criterios: 'tudo certo', feedback: 'ok' })],
    ['sem "feedback"', JSON.stringify({ criterios: [] })],
    ['"feedback" que não é texto', JSON.stringify({ criterios: [], feedback: 7 })],
    ['null', 'null'],
  ])('formato inválido: %s', (_nome, texto) => {
    expect(validarResposta(texto, rubricaC4, RELATO_BOM)).toMatchObject({
      ok: false,
      erro: 'formato_invalido',
    });
  });
});

describe('validarResposta: rubrica de 4 critérios (C9)', () => {
  it('valida todos os critérios, inclusive os herdados', () => {
    const relato = 'Antes, os dois brincavam. João empurrou Pedro e Pedro gritou "para!". Depois, a professora separou.';
    const r = validar(
      respostaJson([
        { id: 1, atendido: true, trecho: 'João empurrou Pedro' },
        { id: 2, atendido: true, trecho: 'Pedro gritou "para!"' },
        { id: 3, atendido: true, trecho: 'Antes, os dois brincavam' },
        { id: 4, atendido: true, trecho: 'a professora separou' },
      ]),
      relato,
      rubricaC9,
    );
    expect(r.criteriosAtendidos).toEqual([1, 2, 3, 4]);
  });
});
