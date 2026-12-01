# Tutor de Relatos Pedagógicos

Sistema Tutor Inteligente que ensina professoras e estudantes de pedagogia a escrever relatos sobre
crianças: descritivos, sem rótulos e úteis para quem lê depois. Trabalho da disciplina IMD0511
(IA Aplicada à Educação, IMD/UFRN, 2026.2).

Autores: Pedro Victor Arruda Câmara Vilela Cid e Vitor Fraifer Palhano dos Anjos.

O modelo de linguagem só lê o relato contra uma rubrica e diz quais critérios foram atendidos, com o
trecho que justifica. Todo o resto (validar a resposta, classificar o relato, calcular a nota,
liberar conceitos e escolher o próximo) é feito por código em `src/engine`, testado sem o modelo.

## Como rodar

Requisitos: Node.js 20 ou mais recente e uma chave da API da Anthropic.

```
npm install
cp .env.example .env        # depois coloque a chave em ANTHROPIC_API_KEY
npm run build
npm run servidor            # abre em http://localhost:3001
```

Sem chave, `npm run servidor:simulado` roda com um avaliador falso (só para ver a tela; as
avaliações não são reais).

## Outros comandos

| Comando | O que faz |
|---|---|
| `npm test` | testes do motor, do avaliador, do servidor e da tela (sem chamar o modelo) |
| `npm run lint` / `npm run typecheck` | checagens de código |
| `npm run validar-dados` | confere `data/*.json` e mostra o que falta |
| `npm run testar-llm` | com a chave: confere se o relato modelo de cada caso passa na própria rubrica |
| `npm run cenarios` | roda os três alunos simulados do artigo e gera a tabela |
| `npm run figura-grafo` | gera a figura do grafo para o artigo |

## Estrutura

```
src/engine/   motor puro: notas, limiares, próximo conceito, classificação
src/tutor/    avaliador: prompt, chamada ao modelo e validação do JSON
src/server/   servidor Express (a chave fica só no servidor)
src/web/      telas: diagnóstico, mapa de conceitos e chat
data/         grafo (12 conceitos), rubricas, 36 casos fictícios e diagnóstico
docs/         pré-projeto, mini-artigo, roteiro do vídeo e registro de uso de IA
```

Todos os casos são fictícios, sem dados de crianças reais. Não cole no tutor dados de crianças de
verdade: o texto é enviado a um serviço externo.
