import { describe, expect, it } from 'vitest';
import { avaliarRelato, ClienteSimuladoLocal } from '../../src/tutor/index';
import { casoC4, conceitoC4, RELATO_BOM, rubricaC4, rubricaC9 } from './helpers';
import { conceitoPorId } from '../../src/engine/index';
import { grafo } from '../helpers';

const avaliar = (relato: string, rubrica = rubricaC4) =>
  avaliarRelato(
    {
      caso: casoC4,
      conceito: rubrica === rubricaC9 ? conceitoPorId(grafo, 'C9') : conceitoC4,
      rubrica,
      dicasUsadas: 0,
      relato,
    },
    { cliente: new ClienteSimuladoLocal() },
  );

describe('ClienteSimuladoLocal (só para desenvolver a tela e demonstrar sem rede)', () => {
  it('relato descritivo: todos os critérios atendidos, com trecho literal aceito pela validação', async () => {
    const r = await avaliar(RELATO_BOM);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.resposta.criteriosAtendidos).toEqual([1, 2, 3]);
    expect(r.resposta.divergencias).toEqual([]);
    expect(r.resposta.descartados).toEqual([]);
  });

  it('relato com rótulo: o primeiro critério falha e o relato fica parcial', async () => {
    const r = await avaliar('Joãozinho é agressivo e bagunceiro e pegou o carrinho da Maria no parque.');
    expect(r.ok && r.resposta.criteriosAtendidos).toEqual([2, 3]);
  });

  it('relato com atribuição de intenção: o último critério falha', async () => {
    const r = await avaliar('Joãozinho puxou o carrinho da Maria de propósito, na hora do parque.');
    expect(r.ok && r.resposta.criteriosAtendidos).toEqual([1, 2]);
  });

  it('relato com rótulo e intenção: só sobra o critério do meio (incorreto)', async () => {
    const r = await avaliar('Joãozinho é agressivo e puxou o carrinho de propósito para provocar a Maria.');
    expect(r.ok && r.resposta.criteriosAtendidos).toEqual([2]);
  });

  it('relato curto demais: nenhum critério atendido', async () => {
    const r = await avaliar('Ele bateu.');
    expect(r.ok && r.resposta.criteriosAtendidos).toEqual([]);
  });

  it('o trecho é literal mesmo com espaços e quebras de linha estranhos', async () => {
    const r = await avaliar('  Na   hora do\nparque,   Joãozinho puxou o carrinho da mão de Maria.  ');
    expect(r.ok && r.resposta.criteriosAtendidos).toEqual([1, 2, 3]);
  });

  it('usa os números de critério da rubrica que recebeu (C9 tem 4)', async () => {
    const r = await avaliar(
      'Antes, os dois brincavam. João empurrou Pedro e Pedro gritou para. Depois a professora separou.',
      rubricaC9,
    );
    expect(r.ok && r.resposta.criteriosAtendidos).toEqual([1, 2, 3, 4]);
  });

  it('o feedback avisa que é uma resposta simulada', async () => {
    const r = await avaliar(RELATO_BOM);
    expect(r.ok && r.resposta.feedback).toMatch(/simulad/i);
  });

  it('números no início de linhas do relato não viram critérios', async () => {
    const r = await avaliar('1. Joãozinho puxou o carrinho da Maria.\n2. Depois saiu correndo pelo parque.\n9. Fim.');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.resposta.detalhes.map((d) => d.id)).toEqual([1, 2, 3]);
    expect(r.resposta.descartados).toEqual([]);
  });
});
