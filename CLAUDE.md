# Tutor de Relatos Pedagógicos

Sistema Tutor Inteligente (ITS) que ensina professoras e estudantes de pedagogia a escrever relatos pedagógicos sobre crianças: descritivos, sem rótulos, úteis para quem lê depois. Trabalho da disciplina IMD0511 (IA Aplicada à Educação, 2026.2). Entrega final em 01/12/2026. A especificação completa está no pré-projeto em `docs/`. Em caso de dúvida, o pré-projeto manda.

Autores: Pedro Victor Arruda Câmara Vilela Cid e Vitor Fraifer Palhano dos Anjos.

## Regra principal (nunca quebrar)

O LLM só lê o relato do aluno contra uma rubrica e devolve quais critérios foram atendidos, com o trecho que justifica, mais um texto de feedback. O código faz todo o resto: valida a resposta, classifica o relato, aplica a regra de atualização, calcula a nota, atualiza o grafo e escolhe o próximo conceito.

- O LLM nunca escolhe o conceito, nunca calcula nota, nunca decide se o aluno dominou algo.
- Nenhuma regra de pontuação vive em prompt. Ela vive em `src/engine`, em código puro e testado.
- Um erro do LLM não pode mudar a lógica do sistema. Por isso a resposta dele é sempre validada (ver "Contrato do LLM").

## Os três modelos

- **Domínio**: grafo de 12 conceitos, 6 níveis e 18 setas (`data/grafo.json`), com rubricas (`data/rubricas.json`) e casos (`data/casos.json`).
- **Aluno**: nota de 0 a 100 por conceito (começa em 0) e contador `dicas_usadas` do caso em andamento. Estado só em memória durante a sessão (sem login nem persistência).
- **Tutor**: laço externo (qual conceito vem agora) feito pelo código em `proximo_conceito()`; laço interno (ajuda dentro de um caso) conduzido pelo LLM.

## Regra de atualização da nota

A nota fica sempre entre 0 e 100 (aplicar limite depois de cada mudança).

Classificação do relato, feita pelo código a partir dos critérios devolvidos:
- correto: todos os critérios atendidos
- parcial: pelo menos metade atendida
- incorreto: menos da metade atendida

| Evento | Mudança na nota |
|---|---|
| Acerto no diagnóstico (10 questões de múltipla escolha, uma por conceito avaliado) | +30 no conceito e +10 em cada pré-requisito direto |
| Erro no diagnóstico | 0 |
| Relato correto de primeira | +20 |
| Relato correto após 1 dica | +10 |
| Relato correto após 2 dicas | +5 |
| Relato parcial, no máximo uma vez por caso | +5 |
| Relato incorreto depois das 2 dicas (o tutor mostra um relato modelo) | −5 |
| Pedido de ajuda antes de tentar | 0, mas conta como uma dica usada |
| Critério herdado de um pré-requisito não atendido | −5 no pré-requisito dono do critério |

Outras regras:
- Relato que não atende todos os critérios, com dicas ainda disponíveis, não muda a nota além do que a tabela diz e libera a próxima dica. Máximo de 2 dicas por caso.
- Rubrica: 3 a 4 critérios por conceito. Alguns são herdados de um pré-requisito (campo `herdado_de`). Exemplo: em C9 o critério "não usa rótulo" pertence a C4.

Limiares:
- menos de 30: iniciante (vermelho); de 30 a 69: em progresso (amarelo); 70 ou mais: dominado (verde).
- Conceito liberado quando todos os pré-requisitos diretos têm nota 50 ou mais.
- Ao chegar a 70 o conceito deixa de ser recomendado.
- Se o aluno escolhe um conceito com pré-requisito abaixo de 50, ou se um critério herdado falha e o pré-requisito está abaixo de 50, o tutor sugere revisar o pré-requisito antes. A decisão final é sempre do aluno.
- Conceitos com pré-requisito abaixo de 50 aparecem com borda tracejada no grafo.

`proximo_conceito()`: lê as notas, aplica o limite de 50 aos pré-requisitos e recomenda o conceito de menor nível que está liberado e ainda não está dominado.

## Contrato do LLM

Entrada enviada a cada relato: o caso, o conceito, a rubrica com critérios numerados, o número de dicas já usadas e o texto do aluno.

Saída exigida, JSON puro:

```json
{
  "criterios": [
    { "id": 1, "atendido": true, "trecho": "trecho literal do relato do aluno" },
    { "id": 2, "atendido": false, "trecho": "" }
  ],
  "feedback": "texto para o aluno: comentário ou próxima dica"
}
```

Validação obrigatória no código antes de usar a resposta:
1. Parsear o JSON. Se falhar, tentar de novo uma vez e depois mostrar erro ao aluno, sem alterar nota.
2. Descartar critérios cujo `id` não existe na rubrica.
3. Se `atendido` é true, conferir que `trecho` existe de fato dentro do relato do aluno (comparação tolerante a espaços e maiúsculas). Se não existir, tratar o critério como não atendido.
4. Critério da rubrica que não veio na resposta conta como não atendido.
5. Só então classificar o relato e aplicar a regra.

Regras do prompt do chat: nas dicas, a 1ª aponta o critério não atendido sem escrever o relato pelo aluno; a 2ª mostra um exemplo parecido com outra situação; só depois o tutor mostra o relato modelo do caso. Nunca escrever o relato pelo aluno antes da 2ª dica.

## Formatos dos dados (`data/`)

`grafo.json` já está pronto (12 conceitos, 18 setas). Não mudar sem avisar o Pedro Victor, porque os testes dependem dele.

`rubricas.json`: lista por conceito.

```json
{ "conceito": "C4", "criterios": [
  { "id": 1, "texto": "Não usa rótulo sobre a pessoa", "herdado_de": null },
  { "id": 2, "texto": "Descreve a ação observável", "herdado_de": null },
  { "id": 3, "texto": "Não atribui intenção", "herdado_de": null }
] }
```

`casos.json`: vários casos por conceito, todos fictícios.

```json
{ "id": "C4-01", "conceito": "C4",
  "cenario": "texto curto da cena de sala",
  "pergunta": "o que o aluno deve escrever",
  "dica_1": "aponta o critério não atendido sem escrever o relato",
  "dica_2": "exemplo parecido com outra situação",
  "relato_modelo": "relato bom completo" }
```

`diagnostico.json`: 10 questões de múltipla escolha, uma por conceito avaliado.

```json
{ "id": "D1", "conceito": "C2", "pergunta": "...", "alternativas": ["...", "...", "...", "..."], "correta": 2 }
```

Há exemplos de cada formato em `data/*.exemplo.json`. Quem escreve o conteúdo é o Vitor; o motor lê esses arquivos e não deve ter conceito, critério ou caso escrito dentro do código.

## Stack e estrutura (sugestão, pode mudar se os dois combinarem)

Node.js (20 ou superior; desenvolvimento em 24) + TypeScript no projeto todo, para o motor ser o mesmo código no servidor e no navegador. Servidor pequeno em Express só para chamar o LLM sem expor a chave. Front em Vite + React. Testes com Vitest.

```
src/engine/      motor puro, sem rede e sem LLM (nota, limiares, proximo_conceito, classificação)
src/tutor/       avaliador: monta o prompt, chama o LLM, valida o JSON (inclui versão simulada)
src/server/      Express: rota que recebe o relato e devolve o resultado já processado
src/web/         telas: diagnóstico e tela principal (grafo colorido + chat)
data/            grafo, rubricas, casos, diagnóstico
tests/           testes do motor e do avaliador
docs/            pré-projeto
```

Comandos: `npm test`, `npm run lint`, `npm run typecheck`, `npm run servidor` (LLM de verdade, precisa do `.env`), `npm run servidor:simulado` (avaliador falso, sem chave, só para desenvolver a tela), `npm run web` (tela em http://localhost:5173, com proxy de `/api/` para a porta 3001; rodar junto com um dos servidores), `npm run build` (gera `dist/web`; depois disso `npm run servidor` e `npm run servidor:simulado` também servem a tela em http://localhost:3001, um comando só para a demonstração), `npm run validar-dados` (confere `data/*.json`), `npm run testar-llm` (teste manual do avaliador com a chave). Contrato da API para a tela: `docs/api.md`.

## Testes que precisam existir (motor, sem LLM)

1. Quem já sabe: diagnóstico certo (+30) e dois relatos corretos de primeira (+20, +20) chegam a 70.
2. Sem diagnóstico: quatro relatos corretos de primeira para passar de 70 (três dão 60).
3. Quem usa 1 dica em todo caso: sete casos (+10 cada) para chegar a 70.
4. Parcial rende +5 só uma vez por caso.
5. Critério herdado não atendido tira 5 do pré-requisito dono do critério.
6. A nota nunca sai do intervalo 0 a 100.
7. Conceito só é liberado com todos os pré-requisitos diretos em 50 ou mais; `proximo_conceito()` escolhe o de menor nível não dominado.
8. Validação do JSON do LLM: critério inventado descartado, trecho que não existe no relato derruba o critério, JSON inválido não altera nota.

## Decisões tomadas (27/11/2026)

O pré-projeto não cobre estes pontos; decidimos assim e os testes seguem estas decisões.

- **Relato parcial depois da 2ª dica:** vale +5 (uma vez por caso) e o tutor mostra o relato modelo, sem −5.
- **Diagnóstico:** os 10 conceitos avaliados são todos menos C1 e C7 (mais conceituais). Consequência: C1 e C7 só recebem +10 indireto (C1 via C10, C7 via C12). Para liberar C7 é preciso chegar a 50 em C1 com casos.
- **Critério herdado não atendido (−5 no pré-requisito dono):** aplicado uma vez por caso, por critério, e não a cada tentativa. O limite 0–100 vale depois da mudança.
- **Botão de dica:** antes de tentar, conta como uma dica usada, sem mudar a nota. Depois de um relato que falhou, a próxima dica já vem junto do feedback, e o botão só reexibe a última dica, sem gastar outra. Quando as 2 dicas acabam, o botão fica desativado.
- **`proximo_conceito()`:** dentro do mesmo nível, desempata pela ordem numérica do id (C3 antes de C7).
- **Casos:** 3 por conceito, escritos pelo Vitor, começando por C4, C9 e C12 e seus pré-requisitos. Quando o aluno esgota os casos de um conceito, o tutor avisa e não repete caso. Quem não faz o diagnóstico ou depende de dicas pode não chegar a 70 em todos os conceitos na demonstração; isso é aceito no protótipo. A conta de "sete casos" do pré-projeto é calibração e teste do motor, não meta de conteúdo.
- **Falha ou demora do LLM:** mensagem fixa no código, sem alterar a nota.
- **Provedor de LLM:** API da Anthropic, com a chave do Pedro Victor em `ANTHROPIC_API_KEY`. O modelo vem da variável `LLM_MODEL`. Em 30/11 decidimos usar `claude-haiku-5-5` na demonstração (o padrão do código, sem a variável, continua `claude-sonnet-5-5`). Com o Haiku, os critérios 4 de C10 e 3 de C11 oscilam entre chamadas (ver `docs/registro-ia.md`). O provedor fica atrás de uma interface (`ClienteLLM`), então trocar custa pouco.
- **Node:** desenvolvimento em Node 24, com `engines: >=20`.
- **Servidor sem estado:** o navegador guarda `estado` (notas e casos feitos) e `sessao` (caso em andamento) e os devolve a cada chamada; o servidor valida tudo que recebe. A escolha do próximo caso é do código (o primeiro ainda não feito). Dicas e relato modelo só saem do servidor quando o motor autoriza. Se o código derruba um critério que o LLM deu como atendido, o feedback do LLM é trocado pelo texto do caso (`dica_1`/`dica_2`). Detalhes em `docs/api.md`.
- **Avaliador simulado:** `ClienteSimuladoLocal` (`LLM_MODO=simulado`) existe só para desenvolver a tela e demonstrar offline. Não avalia de verdade; nunca usar nos testes com pessoas de fora.

## Decisões em aberto

- Nenhuma por enquanto. Registrar aqui o que surgir.

## Fora do escopo (não implementar)

- Login e persistência entre sessões.
- O sistema de registro completo (pasta por criança, relatório automático, acesso do ano seguinte).
- Geração automática de casos e rubricas pela IA. Casos, rubricas e relatos modelo são escritos e revisados por nós.
- Dados de crianças reais. Todos os casos são fictícios, sem nomes nem dados reais.

## Como trabalhar

- Uma branch por tarefa e pull request revisado pelo outro. Pedro Victor integra e cuida do repositório.
- Chave da API do modelo só em variável de ambiente (`.env` fora do git). Nunca commitar chave.
- Antes de mexer em regra de nota, ler a tabela acima e atualizar os testes primeiro.
- Guardar o registro de uso da IA em `docs/registro-ia.md`: prompts principais e o que mudou depois. O pré-projeto promete esse registro.
