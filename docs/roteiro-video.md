# Roteiro do vídeo de demonstração (alvo: 7 min 15 s; limite: 8 min)

Testado em 30/11/2026 com o tutor em `http://localhost:3001` e o Claude Haiku 5.5: as notas do C4
saem 30 → 40 → 50 → 70 com os textos abaixo. O modelo varia um pouco de uma chamada para outra:
se ele responder diferente do previsto, comente o que aconteceu em vez de esconder.

## Antes de gravar

1. `npm run build` e `npm run servidor` (terminal já aberto; não apareça no vídeo).
2. Abra `http://localhost:3001` em tela cheia (F11) e dê zoom de 125% a 150% (Ctrl +).
3. Feche outras abas, notificações, e-mail e mensageiros. A tela só pode mostrar o tutor.
4. Deixe este roteiro em uma segunda tela ou no celular. Os textos de colar ficam na seção
   "Textos para colar": copie cada um **antes** de ler o passo.
5. Ligue o microfone na Barra de Jogos (Win+G, depois Capturar). Teste 10 segundos.
6. Se errar, recarregue a página (F5): nada é guardado, o tutor volta ao início.

## Passo 1. Abertura (0:00 a 0:25)
**Mostre:** a tela inicial ("Escrever sobre crianças sem rótulos").
**Diga:** "Este é o Tutor de Relatos Pedagógicos. Ele ajuda professoras e estudantes de pedagogia a
escrever relatos sobre crianças que descrevem o que a criança fez e disse, sem rótulos nem
julgamentos. A dificuldade é separar o que se viu do que se concluiu, e é difícil perceber esse
erro sozinha. O tutor dá retorno por critério, com dicas, e cada relato."

## Passo 2. Tela inicial (0:25 a 0:55)
**Mostre:** aponte o texto da tela e depois o botão "Fazer o diagnóstico".
**Diga:** "A pessoa pode fazer um diagnóstico rápido para o tutor saber por onde começar, ou ir direto
ao mapa de conceitos. Nada fica guardado: ao fechar a página, o progresso some."
Clique em **Fazer o diagnóstico**.

## Passo 3. Diagnóstico (0:55 a 1:55)
**Diga antes:** "São dez questões de múltipla escolha, uma por conceito. Para o mapa mostrar cores
diferentes, vou acertar as quatro primeiras e errar as outras de propósito."

Marque, e clique em **Próxima** a cada questão:

| Questão | Marque | Observação |
|---|---|---|
| 1 | 2ª alternativa ("Pedro ficou 10 minutos sentado…") | certa |
| 2 | 3ª ("Na terça, no pátio, depois do lanche…") | certa |
| 3 | 1ª ("Rafael pegou o pincel de Clara e saiu andando.") | certa |
| 4 | 4ª ("Lívia disse a Gael: “Você é o pai e eu sou a mãe.”") | certa |
| 5, 6, 8, 9, 10 | 1ª alternativa | errada |
| 7 | 2ª alternativa | errada |

Não leia as dez em voz alta: leia só a 1 e a 4 e passe rápido pelas outras. Na última, clique em
**Ver meu resultado**.

**Diga na tela de resultado:** "Acertei 4 de 10. O tutor calculou as notas e sugere começar pelo C1,
Finalidade do registro, porque ele recomenda sempre o conceito liberado, ainda não dominado, de
menor nível." Clique em **Ver o mapa de conceitos**.

## Passo 4. O mapa (1:55 a 2:25)
**Mostre:** o mapa com as cores e o "Próximo sugerido: C1".
**Diga:** "Cada quadro é um conceito, e a cor mostra o nível: iniciante, em progresso ou dominado. Os
que têm borda tracejada têm pré-requisito com nota abaixo de 50. Eu acertei fato e interpretação (C2)
e descrever uma cena (C3), então o C4, linguagem sem rótulos, está liberado. O tutor sugere C1, mas
a decisão é sempre minha: vou escolher o C4." Clique no **C4** e mostre "Nota 30 de 100 · Pré-requisitos:
C2 (50), C3 (50)". Clique em **Praticar este conceito**.

## Passo 5. Estudar o C4 (2:25 a 5:10)

### Caso 1: um erro e depois um acerto (2:25 a 3:50)
**Diga:** "Aparece um caso fictício. Leio a cena: uma criança puxa um carrinho da mão de outra, sai
correndo e o devolve quando a professora se aproxima. Primeiro vou errar de propósito, escrevendo um
relato com rótulo e intenção."
1. Cole o **Texto A** e clique em **Enviar relato**.
2. **Leia em voz alta o comentário do tutor** (ele aponta "agressivo" e "de propósito").
3. **Mostre** a lista de critérios: um ✘ em "Não usa rótulo", ✔ em "Descreve a ação observável" com o
   trecho citado, ✘ em "Não atribui intenção".
4. **Diga:** "O relato não está correto, então a nota não mudou, e o tutor liberou a primeira dica,
   que aponta o que falta sem escrever o relato por mim."
5. Cole o **Texto B** e envie. **Diga:** "Agora acertou. A nota subiu 10 pontos, porque o acerto veio
   depois de uma dica. Se fosse de primeira, seriam 20." (Mostre a linha "Notas", que traz "C4 +10" e o motivo.)

### Caso 2: pedir ajuda antes de tentar (3:50 a 4:35)
Clique em **Praticar este conceito** de novo.
**Diga:** "Outro caso. Agora vou pedir ajuda antes de escrever." Clique em **Pedir dica**.
**Leia a Dica 1.** **Diga:** "Pedir ajuda antes de tentar não muda a nota, mas gasta uma dica."
Cole o **Texto C**, envie. **Diga:** "De novo +10." (C4 chega a 50.)

### Caso 3: acerto de primeira (4:35 a 5:10)
Clique em **Praticar este conceito**. Leia a cena rapidamente, cole o **Texto D**, envie.
**Diga:** "Acertei de primeira: +20." (C4 chega a 70.)

## Passo 6. Atualização e próximo passo (5:10 a 6:00)
**Mostre:** o mapa; o C4 agora está verde (dominado), com nota 70.
**Diga:** "O C4 passou de 30 para 70 em três casos e ficou dominado. Ao chegar a 70 o conceito deixa de
ser recomendado. O tutor volta a sugerir o C1: a regra é recomendar o conceito liberado, ainda não
dominado, de menor nível, e o C1 continua em 0 porque o diagnóstico não avalia esse conceito. Quem
decide o próximo passo é o código, com regras fixas; a pessoa pode seguir a sugestão ou escolher outro."

## Passo 7. Uma decisão de design (6:00 a 6:50)
**Mostre:** a avaliação do Caso 3 que está no chat (o chat é limpo a cada caso novo); aponte a lista
de critérios e os trechos citados entre aspas.
**Diga:** "Uma decisão importante: o modelo de linguagem só lê o relato contra a rubrica e diz quais
critérios foram atendidos, citando o trecho. Quem calcula a nota e escolhe o próximo conceito é o
código. Antes de usar a resposta, o código confere se o trecho citado existe de fato no relato.
Fizemos assim porque o modelo pode errar ou variar, e esse erro não pode mudar o que a pessoa estuda.
Outra decisão é o apoio gradual: a primeira dica aponta o critério que falta, a segunda dá um exemplo
de outra situação, e só depois aparece o relato modelo, para o tutor nunca escrever o relato por quem
está aprendendo."

## Passo 8. Fecho (6:50 a 7:15)
**Mostre:** a tela do mapa.
**Diga:** "O tutor ainda não guarda o progresso entre sessões, não cria casos sozinho e não substitui a
leitura de uma professora experiente. As notas não foram calibradas com alunos de verdade, e as
simulações mostram que o sistema segue as regras, não que ele melhora a aprendizagem. O tutor e o
código estão em: [URL por extenso]."

**Tempo:** os passos somam 7 min 15 s, com 45 s de folga. As esperas do modelo ("Lendo seu relato…")
levam uns 4 segundos por envio (7 envios): corte-as na edição, sem mexer no conteúdo das respostas.
Confira que o vídeo final tem **menos de 8:00**.

## Textos para colar

**Texto A** (Caso 1, o erro de propósito):
```
Joãozinho é agressivo e pegou o carrinho de propósito.
```

**Texto B** (Caso 1, o acerto):
```
Na hora do parque, Joãozinho puxou o carrinho da mão de Maria e correu até o escorregador. A professora o chamou duas vezes. Ele parou perto do escorregador e, quando a professora se aproximou, devolveu o carrinho.
```

**Texto C** (Caso 2, depois de pedir a dica):
```
Na atividade de pintura, Rafael pegou o pincel que Clara estava usando e disse “é meu”. Clara segurou o pincel com as duas mãos e Rafael puxou. Quando a professora se aproximou, ele soltou o pincel e foi para outra mesa.
```

**Texto D** (Caso 3, de primeira):
```
Durante o lanche, Bruna pegou com a mão o pedaço de bolo do prato de Enzo e colocou na própria boca. Enzo chorou.
```

Se o tutor reprovar um texto que deveria passar, diga isso no vídeo ("o avaliador é um modelo de
linguagem e às vezes varia") e reenvie. Se a reprovação se repetir, use o relato modelo do caso
(`data/casos.json`).

## Depois de gravar
1. Corte as esperas e confira a duração (< 8:00). Exporte em `.mp4`.
2. Suba como **não listado** no YouTube, ou no Drive com "qualquer pessoa com o link".
3. Abra o link numa **janela anônima** para conferir que não pede login.
4. Cole a URL, por extenso, no artigo (`\pend{URL por extenso do vídeo…}`) e recompile.
