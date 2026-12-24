# Meu plano cobre?

O médico pede um exame, e ninguém sabe dizer se o plano é obrigado a pagar.

<a href="https://cobre.techdoug.com"><img src="docs/carimbo.gif" width="720" alt="Uma folha de papel. Alguém escreve “ressonância do joelho” à mão, um carimbo de madeira bate “NA LISTA” em tinta verde, e a resposta aparece: sim, o plano tem que pagar, com pedido médico, em até 21 dias úteis. Um toque copia a mensagem para o plano."></a>

Aqui você escreve o que ele pediu, do jeito que fala, e a folha volta carimbada: sim, não ou depende. A
resposta sai da lista oficial da ANS, com o prazo e uma mensagem pronta para mandar ao plano. A mesma
lista funciona dentro do Claude: com ela, o modelo menor foi de 25 para 37 acertos em 40 perguntas.

**[cobre.techdoug.com](https://cobre.techdoug.com)** · [In English](#in-english)

No Claude Code:

```sh
claude mcp add --transport http meu-plano-cobre https://cobre.techdoug.com/mcp
```

No Claude, em Configurações, Conectores, Adicionar conector personalizado: `https://cobre.techdoug.com/mcp`.
Sem chave e sem cadastro.

## De onde veio

Antes do código eu trabalhei cinco anos em hospital e acompanhava os pedidos feitos aos convênios. A
lista do que o plano é obrigado a pagar é pública: 3.384 procedimentos, 5.995 códigos e 167 regras
valendo. Só que ela diz "colecistectomia", e a pessoa diz "tirar a vesícula".

## Como funciona

```mermaid
flowchart LR
  A[Planilhas e PDF da ANS] -->|uma vez por versão| B[rol.json]
  C[Claude descreve cada item<br>do jeito que gente fala] -->|uma vez| D[fala.json]
  B --> E[Busca na memória]
  D --> E
  E --> F{Os primeiros<br>concordam?}
  F -->|sim| G[Carimbo]
  F -->|não| H[Escolha qual<br>ou não achei]
  G --> I[Página]
  H --> I
  G --> J[Servidor MCP]
  H --> J
```

Um processo Node, TypeScript sem etapa de build, a lista inteira na memória. Não tem banco, não tem
modelo rodando na hora da pergunta e não guarda o que foi perguntado.

## O que foi difícil

**A regra que morreu e continua escrita.** A ANS não apaga regra revogada do PDF, ela risca. O risco é
um desenho por cima das letras, e quem extrai o texto lê a regra como se valesse. O limite de 12
sessões com psicólogo acabou em 2022 e ainda está lá. O leitor procura cada linha desenhada e joga fora
só as palavras que ela atravessa: umas 2 mil, em 26 páginas.

**O modelo trabalha antes, não na hora.** Em vez de chamar um modelo a cada pergunta, o Claude leu a
lista uma vez e escreveu como alguém pediria cada item. Isso levou a busca de 68,1% para 81,5%, custa
zero por pergunta e dá para revisar num arquivo.

**Carimbar só com certeza.** Dizer "está na lista" sem estar custa tempo e dinheiro de alguém. Se os
primeiros resultados discordam, ele pergunta qual é.

**Fora da lista não quer dizer não.** O Supremo e o STJ mandam o plano cobrir em alguns casos, com
condições. A regra completa mostra cada condição, com o link da decisão: o que está fora da lista (ADI 7265), a
bomba de insulina (Tema 1.316), a plástica reparadora depois da bariátrica (Tema 1.069) e o home care. A
mensagem para mandar ao plano leva os mesmos itens.

**Sintoma não é pedido.** Quem escreve "dor no peito" não quer saber da troponina. Antes de qualquer
resposta vem o SAMU (192), ou o CVV (188) quando é o caso. Pedido largo, como "ressonância", volta com a
pergunta: de quê?

**Embeddings ficaram de fora.** Testei dois modelos. Na folha de validação subiu de 80,3% para 84,6%, e
na de desenvolvimento caiu de 97,5% para 88,3%. Trocava acerto certo por acerto duvidoso.

**Dizer pouco sem esconder o "depende".** A primeira versão da página mostrava dez campos, e
era coisa demais para ler. Agora são um carimbo, uma frase, o prazo e um botão. A frase curta nunca promete mais que
o carimbo: um teste passa por todos os itens da lista e confere que o "Sim." sozinho só sai quando não
existe condição. O resto está em "Ver a regra completa".

**A pergunta nunca volta no texto da resposta.** Ela pode ter saído de um e-mail ou de um PDF com
instrução escondida para o assistente. Se voltasse, a ferramenta viraria carona.

## Os números, e como foram medidos

| | resultado |
| --- | --- |
| Resposta certa em primeiro lugar, 119 perguntas lacradas | 81,5% (51,3% só com o nome oficial) |
| Carimbo nessas perguntas | 83 certos, 1 errado, 26 "escolha qual", 9 "não achei" |
| 132 frases reais, do que o Brasil digita em buscador | 81 certos, 7 errados, 37 "escolha qual", 7 "não achei" |
| 300 perguntas diferentes ao mesmo tempo | nenhuma resposta trocada, em menos de 1 s |

As folhas lacradas foram abertas uma vez, com a busca já congelada no GitHub, e a nota que vale é a
daquele dia. Quem escreveu as 119 foi outro modelo, fazendo papel de paciente. Nas frases reais a
resposta certa veio primeiro em 75,9%. Os [detalhes e os erros](avaliacao/LEIAME.md) estão no
repositório, e em [Como foi feito](https://cobre.techdoug.com/por-dentro) dá para tocar em cada pergunta.

A última linha é `node avaliacao/carga.ts`: o servidor e quem pergunta na mesma máquina, de 4 núcleos,
comparando cada resposta com a da mesma pergunta feita sozinha. Mede troca e demora, não acerto.

As mesmas 40 perguntas para três modelos, de memória e com a ferramenta:

| | de memória | com a ferramenta | número certo da regra |
| --- | --- | --- | --- |
| Haiku | 25 | **37** | 0 → 8 de 10 |
| Sonnet | 33 | **40** | 3 → 10 de 10 |
| Opus | 37 | **40** | 5 → 10 de 10 |

O menor com a ferramenta empatou com o maior de memória. É uma rodada só, com
[ressalvas](avaliacao/agente/LEIAME.md).

## O que deu errado

- A primeira prova deu 69,5% numa busca que acertava 97,5% da folha que eu tinha escrito. A minha folha
  media o quanto eu tinha decorado.
- "Botox" trazia exame de laboratório da toxina. "Antibiótico na pleura" virou remédio de usar em casa.
  Os dois foram corrigidos.
- "Bomba de insulina" saía como FORA POR LEI, e o STJ já tinha decidido o contrário. "Dor no peito"
  saía carimbada como exame. As folhas não pegaram, porque nenhuma tinha pergunta assim. Agora 88
  frases desse tipo são teste, em `testes/frases.test.ts`.
- "Lipomastia" ainda sai como ginecomastia. A diferença é um exame, não uma palavra.

## Limites

Não é parecer médico nem jurídico. A lista é o mínimo obrigatório: o contrato pode prometer mais, e
quem decide o caso é o plano, a ANS (0800 701 9656) ou um juiz. As decisões dos tribunais foram
conferidas em dezembro de 2026, e cada resposta leva o link da fonte. O carimbo é deste site, não da ANS.

O aviso de urgência reconhece as frases mais comuns, não todas. Na dúvida, ligue 192.

## Rodar, testar e publicar

Precisa de Node 22.18 ou mais novo.

```sh
npm ci
npm start          # http://localhost:3000
npm test
npm run piso       # falha se a busca piorar
```

Os testes de tela usam o Chrome instalado, ou o que estiver em `NAVEGADOR`. Para gravar vídeo quadro a
quadro, abra `/?filme=1`: o tempo só anda quando se chama `avancar(ms)`, e em 20 segundos a folha é
escrita, carimbada e a mensagem é copiada.

| Variável | Para quê |
| --- | --- |
| `HOSTS` | os domínios aceitos, separados por vírgula. Sem ela, qualquer um |
| `IP_HEADER` | o cabeçalho em que a hospedagem escreve o endereço de quem chama. Na Hostinger é `x-real-ip`: o `x-forwarded-for` aceita o que a pessoa inventar, e aí o limite por endereço não serve |
| `INDEXAR` | `nao` pede aos buscadores que não mostrem a página, para uma cópia de teste |

Para uma lista nova da ANS, troque os endereços em `pipeline/fontes.json` e rode `baixar.py`,
`compilar.py` e os testes.

## Feito com o Claude Code

O código foi escrito com o Claude Code. Eu defini o objetivo e os limites, ele escreveu, mediu e
corrigiu. Os commits têm os dois nomes.

## Dados e licença

Os dados são públicos, da [ANS](https://www.gov.br/ans/pt-br/acesso-a-informacao/participacao-da-sociedade/atualizacao-do-rol-de-procedimentos):
Rol da RN 465/2021 até a RN 684/2026, tabela TUSS 202611 e diretrizes até a RN 682/2026. O peso do que
o Brasil mais pede vem dos dados abertos do padrão TISS, outubro de 2025. O código é [MIT](LICENSE), e
as fontes têm [licença própria](web/fontes/LICENCAS.txt).

## In English

The whole site is in English at [cobre.techdoug.com/?lang=en](https://cobre.techdoug.com/?lang=en). The
stamps and the official text stay in Portuguese, and the answer comes in English.

A doctor orders an exam, and nobody can tell if the health plan has to pay. Type what was ordered, the
way you would say it, and you get a rubber stamp and one sentence: yes, no or it depends. Then the
deadline, and a message ready to send to the plan. Not on the list does not always mean no: the courts
have set exceptions, and the full rule shows each condition with a link to the ruling. It is also an MCP
server, so Claude can search the list and quote the rule with its page.

The hard parts: the official PDF strikes out revoked rules instead of deleting them, so plain text
extraction reads dead rules as valid; and nobody types "cholecystectomy". The right answer came first in
81.5% of 119 sealed questions, up from 51.3% using official names only. Without the tool, Haiku got 25
of 40 coverage questions right. With it, 37, the same as Opus from memory. That is a single run, and part
of what the search got wrong on those topics had been fixed before it.

One Node process, no build step, no database, no model at question time, nothing stored. Built with
Claude Code.
