# Como eu sei se a busca presta

Três folhas de perguntas, cada uma com um dono diferente:

| Folha | Quem escreveu | Pode olhar? | Perguntas |
| --- | --- | --- | --- |
| `perguntas-dev.json` | junto com a busca | sim, foi feita para isso | 135 |
| `perguntas-validacao.json` | outro modelo, a partir de um sorteio, sem ver a busca | sim | 117 |
| `perguntas-prova.json` | o mesmo modelo, do mesmo sorteio | **não: aberta uma vez, no fim** | 118 |

O sorteio (`sortear.py`) pega 90 procedimentos do que o Brasil mais pede, 90 da lista inteira com a
mesma chance para todos, e 60 códigos que oficialmente ficam fora. Quem escreveu recebeu só o nome
oficial e a instrução de perguntar como paciente.

## A busca, peça por peça

Resposta certa em primeiro lugar:

| | desenvolvimento | validação | prova |
| --- | --- | --- | --- |
| só o nome oficial (BM25) | 29,4% | 64,1% | 55,9% |
| + termos da TUSS e começo do nome | 32,8% | 63,2% | 58,5% |
| + gramática do mediquês | 58,8% | 76,1% | 68,6% |
| + erro de digitação | 63,0% | 76,9% | 67,8% |
| + apelidos | 95,0% | 77,8% | 71,2% |
| + uso real (TISS) | 97,5% | 80,3% | 69,5% |

Entre as cinco primeiras, a prova dá 85,6%.

A distância entre 97,5% e 69,5% é o motivo de existir prova. A folha que eu mesmo escrevi mede
quanto eu decorei; a que eu nunca vi mede quanto a busca sabe. O uso real ajudou nas duas folhas
que eu podia olhar e atrapalhou um pouco na que eu não podia. Deixei como estava: mexer depois de
ver a prova seria colar.

## O carimbo

Para quem pergunta, a posição importa menos que o veredito. O carimbo só bate quando a pergunta
aparece no resultado e os primeiros colocados concordam entre si. Senão a página mostra as opções
ou diz que não achou.

| | certo | errado | "escolha qual" | "não achei" | inventou |
| --- | --- | --- | --- | --- | --- |
| desenvolvimento (135) | 102 | 0 | 23 | 10 | 0 |
| validação (117) | 97 | 0 | 17 | 3 | 0 |
| **prova (118)** | **80** | **1** | 20 | 17 | 0 |

O erro da prova: "teste rápido de vírus respiratório" virou o teste do vírus sincicial, que está na
lista com regra. A resposta esperada era outro teste rápido, que está fora.

## O que ficou de fora, com número

`embeddings.py` testa busca por significado com dois modelos. Na folha de validação a melhor mistura
subiu de 80,3% para 84,6% em primeiro lugar, e na de desenvolvimento caiu de 97,5% para 88,3%. Não
entrou: põe um modelo dentro do servidor e troca acerto certo por acerto duvidoso.

## Rodar de novo

```sh
node avaliacao/avaliar-busca.ts ./perguntas-validacao.json --erros
node avaliacao/avaliar-carimbo.ts --erros
```
