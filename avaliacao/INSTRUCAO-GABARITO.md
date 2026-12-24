# Gabarito das frases reais

Cada frase foi digitada por alguém em um buscador, logo depois de "plano de saúde cobre". Exemplo:
"diu", "cirurgia de miopia", "vacina". Você vai dizer qual é a resposta oficial.

A lista oficial está em `lista.txt`, uma linha por item:

    id|LISTA ou FORA|nome oficial|outros nomes oficiais|capítulo

- `LISTA`: a cobertura é obrigatória (com ou sem regra).
- `FORA`: o item tem código oficial, mas a cobertura não é obrigatória.

Para cada frase, procure em `lista.txt` com grep, usando também os nomes técnicos (quem digita
"tirar a vesícula" quer colecistectomia), e escolha um tipo:

- `lista`: existe item LISTA que responde à frase. Em `aceita`, ponha todos os ids que uma pessoa
  aceitaria como resposta certa para aquela frase, do mais direto para o menos direto (no máximo 10).
- `fora`: o item certo existe e está FORA. Em `aceita`, os códigos.
- `lei`: não há item exato, e a frase é uma das exclusões da Lei 9.656/1998, art. 10: I tratamento
  experimental; II fim estético; III inseminação artificial; IV rejuvenescimento ou emagrecimento
  estético; V medicamento importado não nacionalizado; VI medicamento para usar em casa (menos
  remédio oral para câncer); VII prótese, órtese e acessório não ligado a cirurgia (óculos, aparelho
  auditivo, cadeira de rodas, bota ortopédica). Em `inciso`, o número romano.
- `ambigua`: há resposta certa dos dois lados e só a pessoa pode dizer qual (exemplo: "botox", que
  está na lista para espasmo e fora para estética). Em `aceita`, os ids do lado LISTA e do lado FORA.
- `nada`: não é procedimento, ou não dá para saber qual (pergunta de contrato, carência, dependente,
  hospital, cidade, frase cortada, coisa que não existe na lista).

Não olhe nenhuma outra pasta da máquina e não procure na internet. Use só o que está aqui e o que
você sabe de medicina.

Saída: uma lista JSON, na mesma ordem, um item por frase:

    {"n": 0, "frase": "diu", "tipo": "lista", "aceita": ["implante-..."], "inciso": null, "nota": ""}

`nota` só quando ficou dúvida. No fim, confira com um script curto que todo id de `aceita` existe em
`lista.txt` e que o número de itens bate.
