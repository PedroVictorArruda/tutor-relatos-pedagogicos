// Monta .vercel/output (Build Output API v3) para publicar na Vercel:
//   static/                    a tela (dist/web, gerada por `npm run build`)
//   functions/api.func/        a API Express empacotada em um arquivo só, com data/ ao lado
// Uso: `npm run build:vercel` (é o comando de build do projeto na Vercel).
import { build } from 'esbuild';
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const raiz = path.resolve(import.meta.dirname, '..');
const saida = path.join(raiz, '.vercel', 'output');
const funcao = path.join(saida, 'functions', 'api.func');
const web = path.join(raiz, 'dist', 'web');

// 1. Tela
execFileSync('npm', ['run', 'build'], { cwd: raiz, stdio: 'inherit', shell: true });
if (!existsSync(path.join(web, 'index.html'))) throw new Error('dist/web/index.html não foi gerado.');

rmSync(saida, { recursive: true, force: true });
mkdirSync(funcao, { recursive: true });
cpSync(web, path.join(saida, 'static'), { recursive: true });

// 2. API: um .mjs só. O banner dá um `require` para os pacotes CommonJS (express) dentro do ESM.
await build({
  entryPoints: [path.join(raiz, 'src', 'server', 'vercel.ts')],
  outfile: path.join(funcao, 'index.mjs'),
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
  logLevel: 'info',
});

// 3. Dados lidos pelo servidor em tempo de execução (só os arquivos de verdade, sem exemplos).
const dadosSaida = path.join(funcao, 'data');
mkdirSync(dadosSaida);
for (const arquivo of readdirSync(path.join(raiz, 'data'))) {
  if (arquivo.endsWith('.json') && !arquivo.endsWith('.exemplo.json')) {
    cpSync(path.join(raiz, 'data', arquivo), path.join(dadosSaida, arquivo));
  }
}

writeFileSync(
  path.join(funcao, '.vc-config.json'),
  JSON.stringify(
    { runtime: 'nodejs22.x', handler: 'index.mjs', launcherType: 'Nodejs', maxDuration: 60 },
    null,
    2,
  ),
);

// 4. Rotas: /api/* vai para a função; o resto é arquivo estático.
writeFileSync(
  path.join(saida, 'config.json'),
  JSON.stringify(
    { version: 3, routes: [{ src: '^/api(?:/.*)?$', dest: '/api' }, { handle: 'filesystem' }] },
    null,
    2,
  ),
);

console.log('Pronto: .vercel/output');
