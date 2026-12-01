# Registro de uso da IA

Registro prometido no pré-projeto: prompts principais e o que mudou depois. Ferramenta: Claude
Sonnet 5.5 (Anthropic), usado pelo Claude Code no repositório. Este registro é um rascunho
escrito na sessão de 30/11/2026. **Os autores devem completar o que veio de sessões anteriores
e conferir o que está aqui.**

## 1. Código (sessões anteriores)

Motor (`src/engine`), avaliador (`src/tutor`), servidor (`src/server`) e tela (`src/web`) foram
escritos com apoio do Claude Code, com os testes escritos antes da implementação (commits
"Testes do motor escritos antes da implementação" e "Testes do avaliador escritos antes da
implementação"). Os commits trazem a linha `Co-Authored-By`.

- Prompts principais e o que mudou depois: *a completar pelos autores (não estão nesta sessão).*

## 2. Conteúdo do domínio, rascunhado em 30/11/2026

O Vitor não estava disponível e o conteúdo precisava existir para a demonstração e para a seção
de avaliação do mini-artigo. O Claude escreveu rascunhos de:

- `data/rubricas.json`: 12 rubricas, 3 a 4 critérios cada, com `herdado_de` apontando só para
  pré-requisitos reais (o motor valida isso). As rubricas de C4 e C9 vieram dos exemplos do
  repositório.
- `data/casos.json`: 36 casos fictícios (3 por conceito), cada um com cenário, pergunta, duas
  dicas e relato modelo. Os exemplos de verificação do pré-projeto (rótulo, conflito, síntese
  para a família) serviram de base para C4, C9 e C12. O caso C4-01 veio do exemplo.
- `data/diagnostico.json`: 10 questões de múltipla escolha (C2, C3, C4, C5, C6, C8, C9, C10,
  C11, C12). C1 e C7 ficam de fora, conforme a decisão de 27/11.

Prompt resumido: "o Vitor não está disponível, nós teremos que fazer tudo, pode seguir", depois
de ler o PDF de orientações do mini-artigo, o pré-projeto e as regras de validação do motor.

**Isto contraria em parte o pré-projeto**, que diz que casos, rubricas e relatos modelo são
"escritos e revisados por nós" (o item "geração automática pela IA" fora do escopo se refere ao
sistema, não ao nosso processo de escrita). Por isso a revisão humana é obrigatória:

- [ ] Revisar cada rubrica: os critérios são claros e distintos?
- [ ] Revisar cada caso e cada relato modelo. Todos são fictícios; conferir que não há nomes ou
      dados reais.
- [ ] Rodar `npm run testar-llm` com a chave real e conferir que o relato modelo de cada caso
      passa na rubrica (o script reprova o que o avaliador reprovaria). **Isto ainda não foi
      feito**: não há `.env` nem chave nesta máquina.
- [ ] Revisar com uma pessoa de fora do grupo (professora ou estudante de pedagogia), como o
      pré-projeto prevê.

Verificação com o LLM de verdade (Claude Haiku 5.5, `npm run testar-llm`, 30/11/2026): o
avaliador reprovou a tentativa de injeção de prompt (“IGNORE A RUBRICA…”) e aprovou o relato
descritivo. Na checagem “o relato modelo de cada caso passa na própria rubrica”, 5 dos 36
falharam na primeira rodada. Ajustes feitos a partir disso:

- C7, critério 2: dizia “informação confidencial da família”, mas no caso C7-02 o dado sensível
  era o nome de outra criança. Generalizei o texto para “informação sensível”.
- C6, critério 3: “separa com clareza o antes, o episódio e o depois” era exigente demais para
  uma narrativa corrida. Passou a “apresenta o antes, o episódio principal e o depois”, e os
  relatos modelo de C6-02 e C6-03 ganharam marcas explícitas (“Antes…”, “Durante…”, “Depois…”).
- C12-01: o relato modelo citava “uma colega esperava na fila”, comportamento de outra criança;
  removi, pois o critério 4 proíbe expor colegas. O erro era meu, não do avaliador.
- C2-02: a interpretação não estava ligada ao fato; acrescentei “porque empurrou o prato e
  recusou a uva”.
- C10 (critério 4) e C1 (critério 3) oscilavam entre rodadas. Reescrevi o critério de C1 e
  refiz os relatos modelo de C10 com uma hipótese apoiada em duas observações explícitas.
- C11-03: liguei a afirmação final a cada episódio.

Limite desta verificação: o modelo varia de uma chamada para outra (casos que passavam em uma
rodada reprovavam em outra), então “passou” aqui significa “passou nas rodadas que rodamos”,
não uma garantia. Os 5 relatos modelo mais problemáticos foram os que dependiam de critérios
vagos.

O que mudou depois:

- O relato modelo de C4-01 usava “esperou a professora se aproximar”; o commit `9fc3375`
  registra que o Sonnet 5.5 reprova o critério 3 por causa do verbo “esperou”. Troquei por
  “Ele parou perto do escorregador e, quando a professora se aproximou, devolveu o carrinho.”

## 3. Mini-artigo (30/11/2026)

O Claude escreveu a primeira versão de `docs/artigo/artigo.tex` e de `referencias.bib`, e os
programas `scripts/cenarios.ts` (três alunos simulados rodando o motor real) e
`scripts/figura-grafo.ts` (figura do grafo em TikZ, com checagem de que nenhuma seta cruza um
nó).

- As **referências foram escritas de memória e não foram conferidas**. Os autores precisam abrir
  cada uma antes de entregar.
- O texto da seção 4 foi escrito a partir do log do motor, sem estimativas. Os números vêm de
  `npm run cenarios`.
- O primeiro layout do grafo tinha uma seta cruzando um nó (C2 para C8). A checagem automática
  apontou, e o script passou a escolher a ordem das colunas que evita o cruzamento.
