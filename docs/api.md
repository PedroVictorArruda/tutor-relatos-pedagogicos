# API do tutor (para quem faz a tela)

O servidor **não guarda estado**. O navegador guarda dois objetos e os devolve a cada chamada:

- `estado`: `{ "notas": { "C1": 0, "C2": 30, ... }, "casosFeitos": ["C4-01"] }`. Notas inteiras de 0 a 100 por conceito.
- `sessao`: o caso em andamento (veio de `/api/caso/iniciar`). Trate como opaco: guarde e devolva do jeito que veio.

Toda resposta traz o `estado` e a `sessao` novos. **Use sempre os novos**, nunca os antigos. Tudo é JSON em UTF-8.

O motor (`src/engine`) é o mesmo código do servidor e roda no navegador: para cores do grafo use `statusConceito(nota)`, para a borda tracejada use `estaLiberado(grafo, notas, id)` ou `prerequisitosFracos(...)`. O `grafo` vem de `GET /api/dominio`.

## Como rodar

```
npm run servidor:simulado   # sem chave, sem rede: avaliador FALSO só para desenvolver a tela (porta 3001)
npm run servidor            # com LLM de verdade (precisa do .env com ANTHROPIC_API_KEY)
npm run validar-dados       # confere data/*.json e mostra o que falta escrever
```

Na tela principal, configure o proxy do Vite de `/api` para `http://localhost:3001`.

Quando o servidor roda com `data/*.exemplo.json`, ele avisa no terminal e `conteudoDeExemplo` vem preenchido em `/api/dominio`.

## Erros

Todo erro vem como `{ "erro": "<codigo>", "mensagem": "<texto pronto para mostrar>" }`.

| Status | `erro` | Quando |
|---|---|---|
| 400 | `requisicao_invalida` | corpo malformado, nota fora de 0–100, caso que não existe etc. (bug da tela ou adulteração) |
| 400 | `relato_vazio` | relato em branco. Não chamou o LLM |
| 409 | `caso_encerrado` | mandou relato para um caso que já terminou |
| 413 | `requisicao_invalida` | corpo grande demais |
| 502 | `resposta_invalida` | o LLM respondeu fora do contrato duas vezes |
| 503 | `llm_indisponivel` | o LLM falhou ou demorou duas vezes |
| 500 | `erro_interno` | erro inesperado |

**Em 502 e 503 nenhuma nota mudou e a resposta não traz `estado`**: mostre a `mensagem` e deixe a pessoa reenviar o mesmo relato. Relato: máximo de 5000 caracteres.

## `GET /api/dominio`

Tudo para desenhar o grafo e o diagnóstico. Chame uma vez ao abrir.

```json
{
  "grafo": { "conceitos": [ { "id": "C4", "nome": "Linguagem sem rótulos", "nivel": 2, "prerequisitos": ["C2", "C3"], "objetivo": 1 } ] },
  "rubricas": [ { "conceito": "C4", "criterios": [ { "id": 1, "texto": "Não usa rótulo sobre a pessoa", "herdado_de": null } ] } ],
  "diagnostico": [ { "id": "D1", "conceito": "C2", "pergunta": "...", "alternativas": ["...", "...", "...", "..."] } ],
  "casosPorConceito": { "C4": 3 },
  "limiares": { "iniciante": 30, "liberado": 50, "dominado": 70 },
  "conteudoDeExemplo": []
}
```

A resposta correta do diagnóstico, as dicas e o relato modelo **não** vêm aqui. Conceito sem entrada em `casosPorConceito` ainda não tem casos.

## `POST /api/diagnostico`

```json
{ "respostas": [ { "questao": "D1", "escolha": 1 }, { "questao": "D2", "escolha": 0 } ] }
```

`escolha` é o índice da alternativa (0 a 3). Pode mandar só as questões respondidas. Resposta:

```json
{
  "estado": { "notas": { "C1": 0, "C2": 30 }, "casosFeitos": [] },
  "resultados": [ { "questao": "D1", "conceito": "C2", "acertou": true } ],
  "recomendado": "C1"
}
```

`recomendado` é o conceito que o tutor sugere (ou `null` se tudo estiver dominado). Destaque-o no grafo.

## `POST /api/caso/iniciar`

```json
{ "conceito": "C4", "estado": { "notas": { }, "casosFeitos": [] } }
```

Resposta normal:

```json
{
  "caso": { "id": "C4-01", "conceito": "C4", "cenario": "...", "pergunta": "..." },
  "sessao": { "conceito": "C4", "casoId": "C4-01", "dicasUsadas": 0, "tentativas": 0, "parcialUsado": false, "herdadosPenalizados": [], "encerrada": false },
  "sugestaoRevisao": ["C2", "C3"]
}
```

`sugestaoRevisao` lista os pré-requisitos abaixo de 50. **Não bloqueia nada**: se não estiver vazia, avise e sugira revisar, mas a decisão é da pessoa (o caso já veio).

Quando os casos do conceito acabaram (ou ele ainda não tem casos), não há `caso` nem `sessao`:

```json
{ "esgotado": true, "mensagem": "Você já fez todos os casos disponíveis deste conceito. Escolha outro conceito para continuar.", "sugestaoRevisao": [] }
```

## `POST /api/caso/dica` (botão de pedir dica)

```json
{ "sessao": { } }
```

```json
{ "sessao": { }, "acao": "nova_dica", "numeroDica": 1, "texto": "..." }
```

- `acao: "nova_dica"`: antes de tentar. Gastou uma dica (a nota não muda). Mostre `texto`.
- `acao: "reexibir"`: depois de um relato que falhou. A dica já veio junto do feedback; não gastou outra. Mostre `texto` (ou reexiba o último feedback).
- `acao: "indisponivel"`: as 2 dicas acabaram ou o caso terminou. `texto` é `null`. **Desative o botão** quando `sessao.dicasUsadas === 2`.

## `POST /api/caso/relato`

```json
{ "estado": { }, "sessao": { }, "relato": "texto livre da pessoa" }
```

```json
{
  "estado": { "notas": { "C4": 25 }, "casosFeitos": [] },
  "sessao": { },
  "classificacao": "parcial",
  "proximaAcao": "dica",
  "numeroDica": 1,
  "feedback": "texto para mostrar no chat",
  "criterios": [
    { "id": 1, "texto": "Não usa rótulo sobre a pessoa", "herdado_de": null, "atendido": false, "trecho": "" },
    { "id": 2, "texto": "Descreve a ação observável", "herdado_de": null, "atendido": true, "trecho": "trecho literal do relato" }
  ],
  "mudancas": [ { "conceito": "C4", "delta": 5, "motivo": "relato_parcial" } ],
  "revisar": [],
  "relatoModelo": null,
  "recomendado": "C1"
}
```

- `classificacao`: `correto`, `parcial` ou `incorreto`.
- `proximaAcao`:
  - `concluido`: acertou. O caso terminou (`sessao.encerrada`) e entrou em `estado.casosFeitos`.
  - `dica`: pode reescrever. `feedback` traz a dica `numeroDica` (1 ou 2).
  - `relato_modelo`: acabaram as dicas. O caso terminou. Mostre `relatoModelo` (**só vem preenchido nesta situação**, senão é `null`).
- `criterios`: use para a lista de atendidos e não atendidos. `herdado_de` diferente de `null` significa que o critério pertence a esse pré-requisito.
- `mudancas`: o que mudou de nota e por quê (`motivo`: `diagnostico_acerto`, `relato_correto`, `relato_parcial`, `relato_incorreto_apos_dicas`, `criterio_herdado`). Dá para animar o nó do grafo. O valor é o nominal, antes do limite 0–100.
- `revisar`: pré-requisitos abaixo de 50 que o tutor deve sugerir revisar agora (um critério herdado falhou). Vazio na maioria das vezes.
- `recomendado`: próximo conceito sugerido com as notas novas.
