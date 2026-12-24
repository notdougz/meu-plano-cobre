# O que eu peço para quem escreve a prova

Você vai ler `nomes.json`: nomes oficiais de exames, consultas, cirurgias e tratamentos, do jeito que
a agência de saúde escreve. Para cada um, escreva **uma** pergunta curta, do jeito que um brasileiro
sem formação na área digitaria no celular para saber se o plano dele cobre aquilo.

- Escreva como paciente, não como médico. Nada de código.
- Varie: tem gente que escreve só duas palavras, tem gente que faz a frase inteira, tem gente que
  repete o termo que leu no pedido do médico.
- Mais ou menos uma em cada oito deve ter um erro de digitação comum de celular.
- A pergunta tem de deixar claro **qual** procedimento é, dentro do que um leigo saberia dizer. Se o
  nome oficial fala de um detalhe que muda o procedimento (por vídeo, com contraste, de um lado só),
  inclua quando for natural.
- Se for impossível um leigo perguntar por aquilo, marque `"pula": true`.
- Não procure nada na internet nem em outros arquivos. Só o que está em `nomes.json`.

Saída: `perguntas.json`, uma lista de `{"n": 12, "pergunta": "..."}`.
