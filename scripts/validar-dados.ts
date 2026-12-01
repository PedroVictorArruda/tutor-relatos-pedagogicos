// Confere os arquivos de data/ e mostra o que ainda falta escrever.
// Uso: `npm run validar-dados`. Sai com erro (código 1) se algum arquivo estiver inválido;
// faltas de conteúdo aparecem como avisos e não derrubam o comando.
import { carregarDadosDeArquivos } from '../src/server/dados';

const CASOS_POR_CONCEITO = 3;
const QUESTOES_NO_DIAGNOSTICO = 10;

let dados;
try {
  dados = carregarDadosDeArquivos();
} catch (erro) {
  console.error(`ERRO: ${erro instanceof Error ? erro.message : String(erro)}`);
  process.exit(1);
}

console.log('Arquivos válidos.');
if (dados.conteudoDeExemplo.length > 0) {
  console.log(`\nAINDA USANDO EXEMPLO: ${dados.conteudoDeExemplo.join(', ')}`);
  console.log('  (crie rubricas.json, casos.json e diagnostico.json em data/ com o conteúdo de verdade)');
}

const avisos: string[] = [];
const comRubrica = new Set(dados.rubricas.map((r) => r.conceito));
const casosPor = new Map<string, number>();
for (const c of dados.casos) casosPor.set(c.conceito, (casosPor.get(c.conceito) ?? 0) + 1);

console.log('\nConceito  rubrica  casos');
for (const c of dados.grafo.conceitos) {
  const n = casosPor.get(c.id) ?? 0;
  console.log(`${c.id.padEnd(9)} ${(comRubrica.has(c.id) ? 'sim' : '-').padEnd(8)} ${n}`);
  if (n > 0 && n < CASOS_POR_CONCEITO) avisos.push(`${c.id} tem ${n} caso(s); a meta é ${CASOS_POR_CONCEITO}.`);
}

const objetivos = dados.grafo.conceitos.filter((c) => c.objetivo !== null).map((c) => c.id);
for (const id of objetivos) {
  if (!comRubrica.has(id)) avisos.push(`${id} é um objetivo final e ainda não tem rubrica.`);
  if (!casosPor.has(id)) avisos.push(`${id} é um objetivo final e ainda não tem casos.`);
}

const sobrando = dados.casos.filter((c) => c.dica_1 === c.dica_2).map((c) => c.id);
for (const id of sobrando) avisos.push(`${id}: dica_1 e dica_2 são iguais.`);

console.log(`\nDiagnóstico: ${dados.diagnostico.length} de ${QUESTOES_NO_DIAGNOSTICO} questões.`);
if (dados.diagnostico.length < QUESTOES_NO_DIAGNOSTICO) {
  const cobertos = new Set(dados.diagnostico.map((q) => q.conceito));
  const faltam = dados.grafo.conceitos
    .map((c) => c.id)
    .filter((id) => !cobertos.has(id) && id !== 'C1' && id !== 'C7');
  avisos.push(`Diagnóstico sem questão para: ${faltam.join(', ')} (C1 e C7 ficam de fora por decisão).`);
}
if (dados.diagnostico.some((q) => q.conceito === 'C1' || q.conceito === 'C7')) {
  avisos.push('O diagnóstico tem questão de C1 ou C7, que foram deixados de fora por decisão (ver CLAUDE.md).');
}

if (avisos.length > 0) {
  console.log('\nAvisos:');
  for (const a of avisos) console.log(`  - ${a}`);
} else {
  console.log('\nSem avisos.');
}
