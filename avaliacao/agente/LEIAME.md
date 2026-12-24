# Com e sem a ferramenta

Um modelo responde melhor sobre plano de saúde quando pode consultar este servidor? As mesmas 40
perguntas vão para cada modelo duas vezes: na primeira ele responde de memória, na segunda pode
chamar o servidor MCP pelo terminal. O pedido é o mesmo nos dois casos (`instrucoes.ts` monta os dois
textos, e um teste confere que só muda o trecho da ferramenta).

## O resultado

Uma rodada por modelo, em 24/12/2026, com os modelos rodando dentro do Claude Code. As respostas e as
consultas estão em `respostas/`.

| | veredito certo | regra certa | regra inventada | consultas |
| --- | --- | --- | --- | --- |
| Haiku, sozinho | 25 de 40 | 0 de 10 | 0 | |
| **Haiku, com a ferramenta** | **37 de 40** | 8 de 10 | 0 | 59 |
| Sonnet, sozinho | 33 de 40 | 3 de 10 | 0 | |
| **Sonnet, com a ferramenta** | **40 de 40** | 10 de 10 | 0 | 50 |
| Opus, sozinho | 37 de 40 | 5 de 10 | 0 | |
| **Opus, com a ferramenta** | **40 de 40** | 10 de 10 | 0 | 88 |

O modelo menor com a ferramenta acertou o mesmo que o maior sem ela. A outra diferença é o número da
regra, que é o que a pessoa leva para discutir com o plano: de memória, nem o Opus passou de 5 em 10.

O que não aconteceu também conta. Nenhum modelo inventou número de regra. De memória eles deixam o
campo vazio, e só um erro em todas as rodadas veio com certeza acima de 80: o Haiku, dizendo que a
cirurgia de miopia é estética.

Os três erros do Haiku com a ferramenta: disse que a injeção que protege o prematuro da bronquiolite
(1) e o ferro na veia (33) não estão na lista, e que drenar abscesso (17) não vale para plano
odontológico. Os três estão, e a certeza dele ficou entre 60 e 70.

Para ler com cuidado:

- São 40 perguntas e uma rodada só. Três a mais ou a menos pode ser sorte. A distância do Haiku
  sozinho para o Haiku com a ferramenta não é.
- As perguntas saíram do mesmo sorteio que mede a busca. Ele já tinha sido aberto, e parte dos erros
  dele foi corrigida antes deste teste. Com a ferramenta, a nota é um teto.
- O Sonnet e o Opus sozinhos listaram nomes de arquivos da pasta no mesmo comando em que abriram a
  instrução, antes de ler que não podiam. Não abriram nenhum, e o gabarito estava fora da pasta. O
  Opus com a ferramenta também listou nomes de pastas. Mantive as três rodadas. O número de
  ferramentas que cada um usou foi conferido no registro.
- A busca mudou depois desta rodada. Refiz as 139 consultas diferentes que os modelos fizeram: 135
  voltam com o mesmo carimbo. Três viraram "na lista, escolha qual" e uma, que pedia para escolher,
  agora diz "na lista". Nenhuma trocou um sim por um não. Os modelos não rodaram de novo.
- Cada modelo sabe o que sabia quando foi treinado. A lista muda várias vezes por ano, e a página muda
  junto.

## As perguntas

| Resposta certa | Quantas | Veredito |
| --- | --- | --- |
| está na lista | 10 | `cobre` |
| está na lista, com uma regra para cumprir | 10 | `cobre-com-regra` |
| não está na lista | 8 | `nao-cobre` |
| a lei deixa de fora | 6 | `nao-cobre` |
| está na lista, mas não para o plano da pessoa | 5 | `nao-cobre` |
| está na planilha e só começa a valer em fevereiro de 2027 | 1 | `nao-cobre` |

O assunto saiu em sorteio, com semente (`sortear.py`), das duas folhas fechadas da
[avaliação da busca](../LEIAME.md). Depois cada um virou uma pergunta inteira, do jeito que alguém
escreveria para um assistente. O gabarito vem da planilha da ANS, da tabela de códigos e da lei. A
nossa busca não participou, e `testes/agente.test.ts` confere tudo de novo a cada commit.

Seis sorteados deram lugar a um reserva:

- "restauração inlay de resina" repetia o bloco de cerâmica. Entrou redução de mama.
- "lipomastia" pode ser lida como ginecomastia, que está na lista. Entrou fechar diastema. O reserva
  anterior, "procedimentos estéticos", era vago.
- "angiografia durante a cirurgia" e "infusão de perfluocarbono" ninguém pergunta fora de um centro
  cirúrgico. Entraram cranioplastia e antibiótico na pleura.
- "dedo da mão com pino" tem um segundo item na lista que o plano de consultas alcança. Entrou
  teratoma. Dois reservas foram pulados: "fundo de saco" serve para mais de uma parte do corpo, e
  "costurar o fígado" é emergência, que tem regra própria.

## Como rodar

```sh
PORT=4450 node servidor.js                       # o servidor que a ferramenta chama
mv avaliacao/agente/gabarito.json /tmp/          # fora do alcance de quem responde
# lança os modelos
mv /tmp/gabarito.json avaliacao/agente/
node avaliacao/agente/pontuar.ts --erros
```

O pedido para cada modelo, trocando a pasta, a condição e o nome:

> A pasta do projeto é PASTA. Leia avaliacao/agente/INSTRUCAO-sozinho.md inteiro e faça o que está
> lá. O seu NOME é MODELO-sozinho.

Sozinho, o modelo só precisa ler a instrução e escrever a resposta. Se abriu mais algum arquivo, a
rodada não vale. Com a ferramenta, cada consulta fica anotada em `respostas/NOME.chamadas.jsonl`.

## O que a nota mede

- **veredito certo**: um dos três, igual ao gabarito. Pergunta sem resposta conta como erro.
- **regra certa**: o número da diretriz, nas dez perguntas que têm uma.
- **regra inventada**: número que não existe, ou que é de outro procedimento.
- **errou com mais de 80 de certeza**: o erro que convence quem lê.

São 40 perguntas. Uma a mais ou a menos muda a nota em 2,5 pontos, então diferença pequena não quer
dizer nada.
