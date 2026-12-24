# Com e sem a ferramenta

Um modelo responde melhor sobre plano de saúde quando pode consultar este servidor? As mesmas 40
perguntas vão para cada modelo duas vezes: na primeira ele responde de memória, na segunda pode
chamar o servidor MCP pelo terminal. O pedido é o mesmo nos dois casos (`instrucoes.ts` monta os dois
textos, e um teste confere que só muda o trecho da ferramenta).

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

Sozinho, o modelo usa duas ferramentas: ler a instrução e escrever a resposta. Se usou mais, a rodada
não vale. Com a ferramenta, cada consulta fica anotada em `respostas/NOME.chamadas.jsonl`.

## O que a nota mede

- **veredito certo**: um dos três, igual ao gabarito. Pergunta sem resposta conta como erro.
- **regra certa**: o número da diretriz, nas dez perguntas que têm uma.
- **regra inventada**: número que não existe, ou que é de outro procedimento.
- **errou com mais de 80 de certeza**: o erro que convence quem lê.

São 40 perguntas. Uma a mais ou a menos muda a nota em 2,5 pontos, então diferença pequena não quer
dizer nada.
