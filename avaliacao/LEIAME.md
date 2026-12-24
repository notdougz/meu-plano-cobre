# Como eu sei se a busca presta

Seis folhas de perguntas. Metade eu pude olhar enquanto mexia na busca. As outras foram abertas uma
vez cada, com a busca já congelada e enviada para o GitHub.

| Folha | De onde vieram as perguntas | Quantas |
| --- | --- | --- |
| `perguntas-dev.json` | escritas junto com a busca | 135 |
| `perguntas-validacao.json` | outro modelo, a partir de um sorteio, sem ver a busca | 117 |
| `reais-abertas.json` | o que o Brasil digita depois de "plano de saúde cobre" no Google e no DuckDuckGo | 198 |
| **`perguntas-prova-1.json`** | mesmo sorteio da validação. Aberta no commit `30ed350` | 118 |
| **`perguntas-prova-2.json`** | sorteio novo, sem repetir procedimento. Aberta no commit `3ee2fad` | 119 |
| **`reais-fechadas.json`** | as outras 40% das frases reais, separadas antes de alguém ler. Aberta no commit `3ee2fad` | 132 |

O sorteio (`sortear.py`) mistura procedimentos do que o Brasil mais pede, da lista inteira com a
mesma chance para todos, e códigos que oficialmente ficam fora. Quem escreve recebe só o nome oficial
e a [instrução](INSTRUCAO.md) de perguntar como paciente. O gabarito das frases reais foi feito por
outro modelo, com esta [instrução](INSTRUCAO-GABARITO.md), sem ver a busca.

## As duas provas

Resposta certa em primeiro lugar:

| | prova 1 | prova 2 | frases reais |
| --- | --- | --- | --- |
| só o nome oficial (BM25) | 55,9% | 51,3% | 32,4% |
| + termos da TUSS e começo do nome | 58,5% | 52,9% | 31,5% |
| + gramática do mediquês | 68,6% | 58,0% | 38,0% |
| + erro de digitação | 67,8% | 62,2% | 38,9% |
| + apelidos | 71,2% | 63,9% | 62,0% |
| + uso real (TISS) | 69,5% | 68,1% | 64,8% |
| + jeito de falar, escrito por IA antes | não existia | 81,5% | 71,3% |
| + encaixe | não existia | **81,5%** | **75,9%** |
| entre as 5 primeiras | 85,6% | 91,6% | 82,4% |

A prova 1 deu 69,5% numa busca que acertava 97,5% da folha que eu mesmo tinha escrito. É para isso
que existe prova: a minha folha media o quanto eu tinha decorado. O que faltava era vocabulário, e
vocabulário não se conserta com fórmula. Oito leituras do Claude descreveram cada procedimento do
jeito que gente fala ("guarda-chuvinha na veia" para o filtro de veia cava), uma vez só, em
`dados/fala.json`. A prova 2 mede o resultado.

O encaixe não subiu a prova 2. Ficou porque é ele que segura o carimbo.

## O carimbo

Para quem pergunta, a posição importa menos que o veredito. O carimbo só bate quando a pergunta
aparece no resultado, o resultado não traz um detalhe que a pessoa não falou, e os primeiros
colocados concordam entre si. Senão a página mostra as opções ou diz que não achou.

| | certo | errado | "escolha qual" | "não achei" |
| --- | --- | --- | --- | --- |
| prova 1 (118) | 80 | 1 | 20 | 17 |
| prova 2 (119) | 83 | 1 | 26 | 9 |
| frases reais (132) | 81 | 7 | 37 | 7 |

Os oito erros da segunda abertura:

- "colocar antibiótico dentro da pleura" respondeu como remédio de usar em casa. Faltava exigir que a
  regra da lei cobrisse a pergunta, e não uma palavra dela. Corrigido.
- "transplante capilar" e "implante capilar" saíram como estética. Quase sempre é, mas existe na
  lista a cirurgia para quem perdeu cabelo em acidente. Agora mostra os dois lados.
- "sedação" e "sedação odontológica": a regra da anestesia vale para o hospital, e a do dentista está
  fora. A segunda foi corrigida.
- "prótese dentária": a total está fora, a coroa está dentro com regra. Continua errado.
- "lipomastia" virou ginecomastia. Continua errado: a diferença é um exame, não uma palavra.
- "musicoterapia": o gabarito dizia que não existia. Existe, com o código TUSS 50001213, ligado às
  sessões de terapia. Contei como erro mesmo assim, porque a nota é a do dia da prova.

Depois de abertas, as folhas viram estudo. A próxima mudança grande na busca precisa de prova nova.

## Depois da prova

Uma revisão de fora achou o que as folhas não tinham: sintoma ("dor no peito" saía carimbada como
exame), pedido largo ("ressonância") e direito que vem da Justiça, e não da lista. As frases dela, e
outras parecidas, viraram teste (`testes/frases.test.ts`). A nota das provas acima não muda, porque é a
do dia em que foram abertas. O que `npm run piso` segura hoje, com as mesmas folhas:

| | carimbo certo, antes | agora | errado, antes | agora |
| --- | --- | --- | --- | --- |
| desenvolvimento (135) | 109 | 116 | 0 | 0 |
| validação (117) | 96 | 98 | 0 | 0 |
| prova 1 (118) | 90 | 90 | 0 | 0 |
| prova 2 (119) | 83 | 85 | 0 | 0 |
| frases reais, abertas (198) | 142 | 145 | 2 | 2 |
| frases reais, fechadas (132) | 88 | 87 | 4 | 4 |

Duas dessas melhoras não são da busca. O gabarito de "silicone pos bariatrica" e o de "fiz bariátrica,
sou homem, o plano cobre cirurgia pra tirar a pele do peito?" só aceitavam "fora da lista", e o STJ
manda cobrir a reparadora (Tema 1.069). Corrigi o gabarito, com a decisão anotada ao lado.

## O que ficou de fora, com número

`embeddings.py` testa busca por significado com dois modelos. Na folha de validação a melhor mistura
subiu de 80,3% para 84,6% em primeiro lugar, e na de desenvolvimento caiu de 97,5% para 88,3%. Não
entrou: põe um modelo dentro do servidor e troca acerto certo por acerto duvidoso. Escrever o jeito de
falar antes deu mais (de 68,1% para 81,5% na prova 2) e custa zero na hora da pergunta.

## Rodar de novo

```sh
node avaliacao/avaliar-busca.ts ./perguntas-prova-2.json --erros
node avaliacao/avaliar-carimbo.ts --erros
```
