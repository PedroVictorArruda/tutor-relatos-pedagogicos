import { describe, expect, it } from 'vitest';
import { iniciarCaso, pedirDica } from '../../src/engine/index';
import { notasCom, relato, todosOsCriterios } from '../helpers';

describe('pedirDica antes de tentar', () => {
  it('a primeira ajuda libera a dica 1 e conta como uma dica usada', () => {
    const r = pedirDica(iniciarCaso('C4'));
    expect(r.acao).toBe('nova_dica');
    expect(r.numeroDica).toBe(1);
    expect(r.sessao.dicasUsadas).toBe(1);
  });

  it('a segunda ajuda libera a dica 2', () => {
    const r = pedirDica(pedirDica(iniciarCaso('C4')).sessao);
    expect(r.acao).toBe('nova_dica');
    expect(r.numeroDica).toBe(2);
    expect(r.sessao.dicasUsadas).toBe(2);
  });

  it('com as 2 dicas gastas o botão fica indisponível e nada muda', () => {
    const duas = pedirDica(pedirDica(iniciarCaso('C4')).sessao).sessao;
    const r = pedirDica(duas);
    expect(r.acao).toBe('indisponivel');
    expect(r.numeroDica).toBeNull();
    expect(r.sessao).toEqual(duas);
  });

  it('é puro: não altera a sessão recebida', () => {
    const sessao = iniciarCaso('C4');
    pedirDica(sessao);
    expect(sessao.dicasUsadas).toBe(0);
  });

  it('o pedido de ajuda não muda nenhuma nota (só conta como dica)', () => {
    // a nota só muda no relato; confirmar que duas dicas + relato correto rendem só +5
    const sessao = pedirDica(pedirDica(iniciarCaso('C4')).sessao).sessao;
    expect(relato(notasCom({}), sessao, todosOsCriterios('C4')).notas.C4).toBe(5);
  });
});

describe('pedirDica depois de um relato que falhou', () => {
  it('só reexibe a última dica, sem gastar outra', () => {
    const falhou = relato(notasCom({}), iniciarCaso('C4'), []);
    expect(falhou.sessao.dicasUsadas).toBe(1);

    const r = pedirDica(falhou.sessao);
    expect(r.acao).toBe('reexibir');
    expect(r.numeroDica).toBe(1);
    expect(r.sessao.dicasUsadas).toBe(1);

    // pedir de novo continua sem gastar
    const outra = pedirDica(r.sessao);
    expect(outra.acao).toBe('reexibir');
    expect(outra.sessao.dicasUsadas).toBe(1);
  });

  it('com as 2 dicas gastas o botão fica desativado', () => {
    let r = relato(notasCom({}), iniciarCaso('C4'), []);
    r = relato(r.notas, r.sessao, []);
    expect(r.sessao.dicasUsadas).toBe(2);
    expect(pedirDica(r.sessao).acao).toBe('indisponivel');
  });

  it('pedir uma dica antes de tentar e depois falhar libera a dica 2, não repete a 1', () => {
    const sessao = pedirDica(iniciarCaso('C4')).sessao; // dica 1 antes de tentar
    const r = relato(notasCom({}), sessao, []);
    expect(r.numeroDica).toBe(2);
    expect(r.sessao.dicasUsadas).toBe(2);
  });
});

describe('pedirDica em caso encerrado', () => {
  it('fica indisponível', () => {
    const r = relato(notasCom({}), iniciarCaso('C4'), todosOsCriterios('C4'));
    expect(pedirDica(r.sessao).acao).toBe('indisponivel');
  });
});
