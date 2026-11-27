import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { carregarDadosDeArquivos, PASTA_DATA_PADRAO } from '../../src/server/dados';

const pastas: string[] = [];
afterEach(() => {
  for (const p of pastas.splice(0)) rmSync(p, { recursive: true, force: true });
});

/** Pasta temporária com o grafo de verdade e os arquivos pedidos (nome -> conteúdo). */
function pastaCom(arquivos: Record<string, unknown>): string {
  const pasta = mkdtempSync(path.join(tmpdir(), 'tutor-dados-'));
  pastas.push(pasta);
  copyFileSync(path.join(PASTA_DATA_PADRAO, 'grafo.json'), path.join(pasta, 'grafo.json'));
  for (const [nome, conteudo] of Object.entries(arquivos)) {
    writeFileSync(path.join(pasta, nome), typeof conteudo === 'string' ? conteudo : JSON.stringify(conteudo));
  }
  return pasta;
}

const exemplos = (...nomes: string[]) =>
  Object.fromEntries(
    nomes.map((n) => [
      `${n}.exemplo.json`,
      // reaproveita os exemplos do repositório
      JSON.parse(readFileSync(path.join(PASTA_DATA_PADRAO, `${n}.exemplo.json`), 'utf8')),
    ]),
  );

describe('carregarDadosDeArquivos', () => {
  it('carrega o data/ do repositório e avisa quando usa arquivos de exemplo', () => {
    const dados = carregarDadosDeArquivos();
    expect(dados.grafo.conceitos).toHaveLength(12);
    for (const exemplo of dados.conteudoDeExemplo) expect(exemplo).toMatch(/\.exemplo\.json$/);
  });

  it('prefere o arquivo de verdade ao exemplo e então não marca conteúdo de exemplo', () => {
    const casos = [
      { id: 'C4-01', conceito: 'C4', cenario: 'c', pergunta: 'p', dica_1: 'a', dica_2: 'b', relato_modelo: 'm' },
    ];
    const pasta = pastaCom({ ...exemplos('rubricas', 'diagnostico', 'casos'), 'casos.json': casos });
    const dados = carregarDadosDeArquivos(pasta);
    expect(dados.casos.map((c) => c.id)).toEqual(['C4-01']);
    expect(dados.conteudoDeExemplo).toEqual(['rubricas.exemplo.json', 'diagnostico.exemplo.json']);
  });

  it('erro de formato aponta o arquivo e o item com problema', () => {
    const casos = [
      { id: 'C4-07', conceito: 'C4', cenario: 'c', pergunta: 'p', dica_1: '', dica_2: 'b', relato_modelo: 'm' },
    ];
    const pasta = pastaCom({ ...exemplos('rubricas', 'diagnostico'), 'casos.json': casos });
    expect(() => carregarDadosDeArquivos(pasta)).toThrow(/data\/casos\.json.*C4-07.*dica_1/);
  });

  it('JSON malformado aponta o arquivo', () => {
    const pasta = pastaCom({ ...exemplos('rubricas', 'diagnostico', 'casos'), 'casos.json': '[ { oops' });
    expect(() => carregarDadosDeArquivos(pasta)).toThrow(/data\/casos\.json/);
  });

  it('caso de conceito sem rubrica é recusado na partida, não na hora de avaliar', () => {
    const casos = [
      { id: 'C1-01', conceito: 'C1', cenario: 'c', pergunta: 'p', dica_1: 'a', dica_2: 'b', relato_modelo: 'm' },
    ];
    const pasta = pastaCom({ ...exemplos('rubricas', 'diagnostico'), 'casos.json': casos });
    expect(() => carregarDadosDeArquivos(pasta)).toThrow(/C1-01.*rubrica/);
  });

  it('sem o grafo não há o que fazer', () => {
    const pasta = mkdtempSync(path.join(tmpdir(), 'tutor-dados-'));
    pastas.push(pasta);
    expect(() => carregarDadosDeArquivos(pasta)).toThrow(/grafo\.json/);
  });
});
