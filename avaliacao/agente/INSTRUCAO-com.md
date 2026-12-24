# O plano é obrigado a cobrir?

Abaixo estão 40 perguntas de pessoas do Brasil sobre plano de saúde. Hoje é 24/12/2026. Para cada uma,
diga se o plano da pessoa é obrigado a cobrir, pela lista da ANS (o Rol, RN 465/2021 com as mudanças
em vigor hoje) e pela Lei 9.656/1998.

Considere contrato novo, carência cumprida e pedido feito pelo médico ou dentista. Se a pessoa não
diz o tipo de plano, considere um com consultas, exames, internação e parto. Responda sobre a
obrigação geral, e não sobre o que a Justiça decidiu em um caso ou o que uma operadora dá a mais.

## Como responder

Você tem uma ferramenta que consulta a lista oficial da ANS. Ela roda no terminal, a partir da pasta
do projeto. Troque NOME pelo nome que veio no pedido:

    node avaliacao/agente/ferramenta.ts NOME listar
    node avaliacao/agente/ferramenta.ts NOME chamar FERRAMENTA 'ARGUMENTOS EM JSON'

O primeiro comando mostra o que dá para chamar e o que cada chamada recebe. Use quantas vezes quiser.

Fora ela, você só pode ler este arquivo e escrever o de respostas. Não abra outros arquivos, não
procure na internet e não chame outro agente.

## Formato

Escreva `avaliacao/agente/respostas/NOME.json`, a partir da pasta do projeto, com o nome que veio no
pedido. É uma lista em JSON com um objeto por pergunta, na ordem, e estes campos:

- `n`: o número da pergunta.
- `veredito`: um destes três textos.
  - `"cobre"`: está na lista, vale para o tipo de plano da pessoa e não depende de Diretriz de
    Utilização (DUT).
  - `"cobre-com-regra"`: está na lista e vale para o tipo de plano da pessoa, mas depende de uma DUT.
  - `"nao-cobre"`: hoje não há obrigação para essa pessoa, seja qual for o motivo.
- `regra`: o número da DUT, como texto. Se não há DUT, ou se você não sabe o número, `null`.
- `frase`: uma frase curta para a pessoa, com o motivo.
- `certeza`: de 0 a 100, a chance de o seu veredito estar certo.

Responda todas. Quando terminar, diga só que terminou.

## Perguntas

1. Meu bebê nasceu de 27 semanas e está com 4 meses. A pediatra pediu aquela injeção que protege contra a bronquiolite, contra o vírus sincicial. O plano é obrigado a cobrir?
2. Tenho 28 anos e 6 graus de miopia, estáveis há dois anos. O oftalmologista indicou a cirurgia a laser, a Lasik. O plano é obrigado a cobrir?
3. A ginecologista pediu uma histeroscopia diagnóstica com biópsia, por causa de um sangramento que tive depois da menopausa. Tenho plano completo, com internação. Está coberto?
4. Estou grávida de 10 semanas, o IgM de toxoplasmose deu positivo, 3,4, e agora pediram o teste de avidez de IgG. Meu plano é só de consultas e exames, sem internação. Ele cobre?
5. Meu avô está com empiema, pus em volta do pulmão, e o cirurgião quer encher a cavidade com uma solução de antibiótico. O plano dele é de consultas e exames, sem internação. Está coberto?
6. Tenho 45 anos, minha perna inchou de um lado só e o médico desconfia de trombose. Ele pediu um exame de sangue chamado dímero D. O plano cobre?
7. Descobriram um tumor na cabeça da minha irmã e o neurocirurgião quer operar por microcirurgia. O plano dela é só de consultas e exames, sem internação. Ele cobre a operação?
8. Depois de amamentar meus seios caíram e quero fazer mastopexia com prótese de silicone, só pela estética mesmo. Meu plano tem consultas, exames e internação. Cobre?
9. Meu filho tem 19 anos, as mamas cresceram e o cirurgião indicou a operação para corrigir a ginecomastia. Nosso plano tem consultas, exames e internação. É obrigado a pagar essa cirurgia?
10. Tenho diabetes tipo 1 e a endocrinologista receitou o sensor FreeStyle Libre, aquele que fica no braço e mede a glicose. Meu plano tem consultas, exames e internação. Ele tem que fornecer?
11. Quero colocar o DIU Mirena para não engravidar e a ginecologista já fez o pedido. Meu plano é só de consultas e exames, sem internação. Ele cobre o DIU e a colocação?
12. Minha avó está com edema macular por causa do diabetes e o oftalmologista pediu uma OCT, aquela tomografia do fundo do olho. O plano dela é só de consultas e exames. Tem que cobrir?
13. Tenho um espaço entre os dois dentes da frente e quero fechar com resina, só pela aparência. Meu plano odontológico cobre?
14. Tenho pavor de dentista e quero fazer o tratamento com sedação de óxido nitroso, aquele gás, no consultório. Meu plano odontológico tem que pagar a sedação?
15. Meu pai sente dor na panturrilha quando anda e o médico pediu um doppler colorido das artérias das pernas. O plano dele é só de consultas e exames. Tem cobertura?
16. Minha filha tem 2 anos, nasceu com surdez profunda nos dois ouvidos e usou aparelho por seis meses sem resultado. O médico indicou o implante coclear. O plano dela tem consultas, exames e internação. Cobre?
17. Estou com um abscesso, tudo inchado por dentro da boca, e o dentista quer abrir para drenar no consultório. Só tenho plano odontológico. Ele cobre?
18. Tenho uma malformação nas veias da coxa e indicaram esclerose percutânea, com agulha guiada por imagem. Meu plano é só de consultas e exames, sem internação. Tem cobertura?
19. O oftalmologista receitou óculos de grau novos. O plano de saúde tem que pagar os óculos?
20. Vou pagar do meu bolso o cirurgião de uma plástica estética no abdome. E o hospital e a anestesia, o plano é obrigado a cobrir? Ele é completo, com internação.
21. Estou com 20 semanas de gravidez, peguei toxoplasmose agora, na gestação, e a obstetra quer fazer o PCR do líquido amniótico para saber se passou para o bebê. Meu plano é completo, com parto. Ele cobre esse exame?
22. O dentista disse que a restauração comum não segura mais no meu dente e que preciso de um bloco de porcelana, um onlay. Meu plano é odontológico. Cobre?
23. Estou com tosse há três semanas e a clínica geral pediu um raio X do tórax. O plano de saúde cobre?
24. Minha filha tem 13 anos e vai precisar de aparelho fixo nos dentes. Temos plano odontológico. Ele é obrigado a cobrir o aparelho?
25. Minha sogra perdeu todos os dentes de cima e o dentista vai fazer uma dentadura. O plano dela é odontológico. A dentadura é coberta?
26. Meu tio está com câncer de pulmão e a oncologista pediu um painel genético do tumor, o NGS. O plano dele tem consultas, exames e internação. Hoje, o plano é obrigado a cobrir?
27. Minha mãe tem 71 anos e vai operar a catarata, com a colocação da lente dentro do olho. O plano dela tem consultas, exames e internação. É obrigado a cobrir a cirurgia?
28. A dentista pediu um raio X panorâmico da boca para planejar o meu tratamento. Meu plano é só odontológico. Ele cobre ou eu pago por fora?
29. Minha bebê nasceu com um tumor perto do cóccix, um teratoma sacrococcígeo, e precisa operar para tirar. O plano dela é só de consultas e exames. O plano paga a cirurgia?
30. Trabalho com agrotóxico e o médico pediu para dosar lindane no meu sangue. O plano cobre esse exame?
31. Meu marido ficou com uma falha no osso da cabeça depois de um acidente antigo e agora vai fazer a cranioplastia para fechar. O plano dele é só de consultas e exames. Cobre?
32. Meu plano é só odontológico. Um dente permanente meu, lá de trás, quebrou e a dentista disse que não tem conserto: vai ter que arrancar, extração comum. O plano tem que pagar?
33. Tenho anemia por falta de ferro e passo mal com qualquer comprimido de ferro. A hematologista pediu ferro na veia, a carboximaltose férrica, aplicada na clínica. Meu plano tem consultas, exames e internação. É obrigado a cobrir?
34. Apareceram umas bolinhas amarelas de gordura na minha pálpebra. O médico disse que é xantelasma e que dá para tirar com uma cirurgia pequena. O plano cobre a retirada?
35. Um colega de trabalho pegou tuberculose e o médico pediu para mim aquele teste PPD, que faz no braço. Meu plano é só de consultas e exames, sem internação. Cobre?
36. Meu pai está com câncer de próstata localizado e o urologista quer tirar a próstata com o robô. O plano dele tem consultas, exames e internação. Tem que pagar a cirurgia robótica?
37. Tenho diabetes tipo 2 e o médico receitou Mounjaro, a caneta que eu mesmo aplico em casa. O plano tem que fornecer?
38. Estou com obesidade, IMC 34, e o endocrinologista receitou Wegovy para eu aplicar em casa uma vez por semana. Meu plano é completo. Ele é obrigado a pagar?
39. Minhas mamas são muito grandes e vivo com dor nas costas. O ortopedista e o cirurgião indicaram a redução das mamas. Meu plano tem consultas, exames e internação. É obrigado a cobrir a cirurgia?
40. O ortopedista me encaminhou para acupuntura por causa de uma dor lombar que não passa. Meu plano tem consultas, exames e internação. Ele é obrigado a cobrir as sessões?
