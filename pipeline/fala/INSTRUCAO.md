# Como o povo fala

Você recebe um arquivo com uma linha por procedimento de saúde, assim:

    123|Nome oficial (também: outros nomes oficiais) [capítulo]

Para cada linha, escreva de 1 a 4 jeitos curtos que um brasileiro sem formação na área usaria para
falar **daquele** procedimento. Isso vai alimentar uma busca: a pessoa digita do jeito dela e
precisa cair na linha certa.

Vale:
- apelido e nome popular ("raio x", "chapa", "papanicolau", "pedra no rim", "água no joelho");
- parte do corpo em palavra de casa ("vesícula", "canela", "céu da boca", "batata da perna");
- para que serve ou o que trata, quando é assim que se fala ("exame para ver trombose na perna");
- sigla ou marca que todo mundo usa para aquilo ("TGO", "Implanon", "holter").

Não vale:
- repetir o nome oficial com outra ordem, ou trocar só uma palavra técnica por outra técnica;
- frase que serviria para dezenas de outras linhas ("exame de sangue", "cirurgia", "cirurgia na mão")
  sem dizer o que diferencia esta;
- inventar. Se você não tem certeza do que é, ou se nenhum leigo falaria daquilo, deixe a linha só
  com o número e a barra.

Formato da saída: um arquivo de texto com uma linha por entrada, na mesma ordem e com o mesmo número,
separando os jeitos por barra vertical, tudo em minúsculas, com acento, sem ponto final:

    123|tirar a vesícula por vídeo|operação de pedra na vesícula

Escreva direto, em blocos grandes, com a ferramenta de escrita. Não faça script para gerar as frases
e não procure nada na internet. No fim, confira só se o número de linhas bate com o da entrada.
