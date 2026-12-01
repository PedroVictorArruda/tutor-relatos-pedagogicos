// Simula três alunos fictícios (acerta tudo, erra tudo, misto) usando o motor de verdade
// e os arquivos de data/. Não chama o LLM: o resultado de cada relato (quais critérios
// foram atendidos) é decidido pelo roteiro do cenário. Serve para o mini-artigo.
// Uso: `npm run cenarios`. Escreve em docs/artigo/gerado/.
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import {
  aplicarDiagnostico,
  aplicarRelato,
  compararIds,
  criarNotas,
  estaLiberado,
  iniciarCaso,
  LIMIARES,
  pedirDica,
  proximoCaso,
  proximoConceito,
  rubricaDoConceito,
  statusConceito,
  type Caso,
  type Notas,
  type Rubrica,
} from '../src/engine';
import { carregarDadosDeArquivos } from '../src/server/dados';

const MAX_CASOS_POR_CENARIO = 36;
// Decisão do grupo: o diagnóstico avalia todos os conceitos menos C1 e C7.
const FORA_DO_DIAGNOSTICO = ['C1', 'C7'];

type Cenario = 'acerta' | 'erra' | 'misto';

const NOMES: Record<Cenario, string> = {
  acerta: 'Acerta tudo',
  erra: 'Erra tudo',
  misto: 'Misto',
};

interface Passo {
  caso: string;
  conceito: string;
  recomendado: string | null;
  roteiro: string;
  eventos: string[];
  notaAntes: number;
  notaDepois: number;
}

interface Resultado {
  cenario: Cenario;
  notasAposDiagnostico: Notas;
  notasFinais: Notas;
  passos: Passo[];
  parou: string;
  recomendadoInicial: string | null;
}

const dados = carregarDadosDeArquivos();
const { grafo, rubricas, casos } = dados;

function metade(rubrica: Rubrica): number[] {
  const n = Math.ceil(rubrica.criterios.length / 2);
  return rubrica.criterios.slice(0, n).map((c) => c.id);
}

function todos(rubrica: Rubrica): number[] {
  return rubrica.criterios.map((c) => c.id);
}

/** Roteiro de cada cenário: quantas dicas pede antes e o que o aluno escreve a cada tentativa. */
function roteiro(
  cenario: Cenario,
  indiceDoCaso: number,
): { nome: string; pedeAjudaAntes: boolean; tentativa: (n: number, r: Rubrica) => number[] } {
  if (cenario === 'acerta') {
    return { nome: 'correto de primeira', pedeAjudaAntes: false, tentativa: (_n, r) => todos(r) };
  }
  if (cenario === 'erra') {
    return { nome: 'nenhum critério atendido', pedeAjudaAntes: false, tentativa: () => [] };
  }
  switch (indiceDoCaso % 4) {
    case 0:
      return { nome: 'correto de primeira', pedeAjudaAntes: false, tentativa: (_n, r) => todos(r) };
    case 1:
      return { nome: 'pede ajuda antes, depois correto', pedeAjudaAntes: true, tentativa: (_n, r) => todos(r) };
    case 2:
      return {
        nome: 'parcial, depois correto',
        pedeAjudaAntes: false,
        tentativa: (n, r) => (n === 0 ? metade(r) : todos(r)),
      };
    default:
      return { nome: 'erra todas as tentativas', pedeAjudaAntes: false, tentativa: () => [] };
  }
}

function acertosDoDiagnostico(cenario: Cenario): { conceito: string; acertou: boolean }[] {
  const avaliados = grafo.conceitos.filter((c) => !FORA_DO_DIAGNOSTICO.includes(c.id));
  return avaliados.map((c, i) => ({
    conceito: c.id,
    acertou: cenario === 'acerta' ? true : cenario === 'erra' ? false : i % 2 === 0,
  }));
}

/** Conceitos que o aluno poderia escolher agora, na mesma ordem em que o tutor recomenda. */
function candidatos(notas: Notas): string[] {
  return grafo.conceitos
    .filter((c) => (notas[c.id] ?? 0) < LIMIARES.dominado && estaLiberado(grafo, notas, c.id))
    .sort((a, b) => a.nivel - b.nivel || compararIds(a.id, b.id))
    .map((c) => c.id);
}

function temRubrica(conceito: string): boolean {
  return rubricas.some((r) => r.conceito === conceito);
}

function simular(cenario: Cenario): Resultado {
  let notas = aplicarDiagnostico(grafo, criarNotas(grafo), acertosDoDiagnostico(cenario));
  const notasAposDiagnostico = { ...notas };
  const recomendadoInicial = proximoConceito(grafo, notas);
  const casosFeitos: string[] = [];
  const passos: Passo[] = [];
  let parou = `limite de ${MAX_CASOS_POR_CENARIO} casos`;

  while (passos.length < MAX_CASOS_POR_CENARIO) {
    const recomendado = proximoConceito(grafo, notas);
    if (recomendado === null) {
      parou = 'todos os conceitos dominados';
      break;
    }
    // Se o conceito recomendado não tem rubrica ou casos, o aluno escolhe o próximo da fila.
    let escolhido: string | null = null;
    let caso: Caso | null = null;
    for (const id of candidatos(notas)) {
      if (!temRubrica(id)) continue;
      const achado = proximoCaso(casos, id, casosFeitos);
      if (achado) {
        escolhido = id;
        caso = achado;
        break;
      }
    }
    if (escolhido === null || caso === null) {
      parou = 'nenhum conceito liberado tem rubrica e caso disponíveis';
      break;
    }

    const rubrica = rubricaDoConceito(rubricas, escolhido);
    const script = roteiro(cenario, passos.length);
    const notaAntes = notas[escolhido] ?? 0;
    const eventos: string[] = [];
    let sessao = iniciarCaso(escolhido, caso.id);

    if (script.pedeAjudaAntes) {
      sessao = pedirDica(sessao).sessao;
      eventos.push('pediu ajuda antes de tentar (dica 1, nota não muda)');
    }

    for (let tentativa = 0; !sessao.encerrada; tentativa += 1) {
      const atendidos = script.tentativa(tentativa, rubrica);
      const r = aplicarRelato(grafo, rubricas, notas, sessao, atendidos);
      notas = r.notas;
      sessao = r.sessao;
      const mudancas = r.mudancas.map((m) => `${m.conceito} ${m.delta > 0 ? '+' : ''}${m.delta}`).join(', ');
      eventos.push(
        `relato ${r.classificacao} (${atendidos.length}/${rubrica.criterios.length} critérios)` +
          (mudancas ? `: ${mudancas}` : ': sem mudança') +
          (r.proximaAcao === 'dica' ? `; libera dica ${r.numeroDica}` : '') +
          (r.proximaAcao === 'relato_modelo' ? '; mostra o relato modelo' : '') +
          (r.revisar.length > 0 ? `; sugere revisar ${r.revisar.join(', ')}` : ''),
      );
    }
    casosFeitos.push(caso.id);
    passos.push({
      caso: caso.id,
      conceito: escolhido,
      recomendado,
      roteiro: script.nome,
      eventos,
      notaAntes,
      notaDepois: notas[escolhido] ?? 0,
    });
  }

  return { cenario, notasAposDiagnostico, notasFinais: notas, passos, parou, recomendadoInicial };
}

function marcador(nota: number): string {
  const s = statusConceito(nota);
  return s === 'dominado' ? `\\textbf{${nota}}` : s === 'em_progresso' ? `${nota}` : `${nota}`;
}

function tabelaTex(resultados: Resultado[]): string {
  const linhas = grafo.conceitos
    .slice()
    .sort((a, b) => a.nivel - b.nivel || compararIds(a.id, b.id))
    .map((c) => {
      const celulas = resultados.flatMap((r) => [
        String(r.notasAposDiagnostico[c.id] ?? 0),
        marcador(r.notasFinais[c.id] ?? 0),
      ]);
      return `${c.id} & ${celulas.join(' & ')} \\\\`;
    });
  return [
    '\\begin{tabular}{lcccccc}',
    '\\hline',
    ' & \\multicolumn{2}{c}{Acerta tudo} & \\multicolumn{2}{c}{Erra tudo} & \\multicolumn{2}{c}{Misto} \\\\',
    'Conceito & Diag. & Final & Diag. & Final & Diag. & Final \\\\',
    '\\hline',
    ...linhas,
    '\\hline',
    '\\end{tabular}',
    '',
  ].join('\n');
}

const resultados = (['acerta', 'erra', 'misto'] as const).map(simular);

for (const r of resultados) {
  console.log(`\n=== ${NOMES[r.cenario]} ===`);
  console.log(`Recomendado depois do diagnóstico: ${r.recomendadoInicial ?? 'nenhum'}`);
  for (const p of r.passos) {
    const nota = `${p.conceito} ${p.notaAntes} -> ${p.notaDepois}`;
    console.log(`- ${p.caso} (${nota}; roteiro: ${p.roteiro})`);
    for (const e of p.eventos) console.log(`    ${e}`);
  }
  console.log(`Parou: ${r.parou}`);
  console.log(`Notas finais: ${JSON.stringify(r.notasFinais)}`);
}

const saida = path.resolve(import.meta.dirname, '..', 'docs', 'artigo', 'gerado');
mkdirSync(saida, { recursive: true });
writeFileSync(path.join(saida, 'tabela-cenarios.tex'), tabelaTex(resultados), 'utf8');
writeFileSync(
  path.join(saida, 'cenarios.json'),
  JSON.stringify({ conteudoDeExemplo: dados.conteudoDeExemplo, resultados }, null, 2),
  'utf8',
);
console.log(`\nEscrito em ${path.relative(process.cwd(), saida)}`);
if (dados.conteudoDeExemplo.length > 0) {
  console.log(`ATENÇÃO: rodou com conteúdo de exemplo (${dados.conteudoDeExemplo.join(', ')}).`);
}
