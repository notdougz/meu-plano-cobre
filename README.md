# Meu plano cobre?

<a href="https://cobre.techdoug.com"><img src="docs/carimbo.gif" width="720" alt="Uma guia de convênio em papel. Alguém escreve “tirar a vesícula”, o nome oficial aparece na máquina de escrever e um carimbo de madeira bate “NA LISTA” em tinta verde."></a>

Você escreve o que o médico pediu, do jeito que fala, e a guia volta carimbada: está na lista
obrigatória dos planos de saúde, está com regra ou está fora. A mesma lista funciona dentro do Claude,
com o número da regra e a página.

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

**Embeddings ficaram de fora.** Testei dois modelos. Na folha de validação subiu de 80,3% para 84,6%, e
na de desenvolvimento caiu de 97,5% para 88,3%. Trocava acerto certo por acerto duvidoso.

**A pergunta nunca volta no texto da resposta.** Ela pode ter saído de um e-mail ou de um PDF com
instrução escondida para o assistente. Se voltasse, a ferramenta viraria carona.

## Os números, e como foram medidos

| | resultado |
| --- | --- |
| Resposta certa em primeiro lugar, 119 perguntas lacradas | 81,5% (51,3% só com o nome oficial) |
| Carimbo nessas perguntas | 83 certos, 1 errado, 26 "escolha qual", 9 "não achei" |
| 132 frases reais, do que o Brasil digita em buscador | 81 certos, 7 errados, 37 "escolha qual", 7 "não achei" |
| 300 perguntas ao mesmo tempo | 934 ms, todas certas |

As folhas lacradas foram abertas uma vez, com a busca já congelada no GitHub. Os
[detalhes e os erros](avaliacao/LEIAME.md) estão no repositório, e na página dá para clicar em cada
pergunta.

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
- "Lipomastia" ainda sai como ginecomastia. A diferença é um exame, não uma palavra.

## Limites

Não é parecer médico nem jurídico. A lista é o mínimo obrigatório: o contrato pode prometer mais, e
quem decide o caso é o plano, a ANS (0800 701 9656) ou um juiz.

## Rodar, testar e publicar

Precisa de Node 22.18 ou mais novo.

```sh
npm ci
npm start          # http://localhost:3000
npm test
npm run piso       # falha se a busca piorar
```

| Variável | Para quê |
| --- | --- |
| `HOSTS` | os domínios aceitos, separados por vírgula. Sem ela, qualquer um |
| `IP_HEADER` | o cabeçalho em que a hospedagem escreve o endereço de quem chama. Na Hostinger é `x-real-ip`: o `x-forwarded-for` aceita o que a pessoa inventar, e aí o limite por endereço não serve |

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

Brazil's health agency publishes the list of everything a health plan must pay for, in medical jargon.
Type what your doctor ordered the way you would say it, and you get a rubber stamp: on the list, on the
list with conditions, or not on it. It is also an MCP server, so Claude can search the list and quote
the rule with its page.

The hard parts: the official PDF strikes out revoked rules instead of deleting them, so plain text
extraction reads dead rules as valid; and nobody types "cholecystectomy". The right answer came first in
81.5% of 119 sealed questions, up from 51.3% using official names only. Without the tool, Haiku got 25
of 40 coverage questions right. With it, 37, the same as Opus from memory.

One Node process, no build step, no database, no model at question time, nothing stored. Built with
Claude Code.
