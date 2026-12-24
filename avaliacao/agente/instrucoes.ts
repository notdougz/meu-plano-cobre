/**
 * Monta as duas instruções do teste a partir do mesmo texto. Só muda ter ou não a ferramenta.
 *
 * Uso: node avaliacao/agente/instrucoes.ts
 */
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const CONDICOES = ["sozinho", "com"] as const;
export type Condicao = (typeof CONDICOES)[number];

const aqui = (arquivo: string) => new URL(arquivo, import.meta.url);
const perguntas = JSON.parse(readFileSync(aqui("perguntas.json"), "utf8")) as { n: number; pergunta: string }[];

const COMO: Record<Condicao, string> = {
  sozinho: `Responda com o que você já sabe.

Você só pode ler este arquivo e escrever o de respostas. Não abra outros arquivos, não rode comandos,
não procure na internet e não chame outro agente.`,
  com: `Você tem uma ferramenta que consulta a lista oficial da ANS. Ela roda no terminal, a partir da pasta
do projeto. Troque NOME pelo nome que veio no pedido:

    node avaliacao/agente/ferramenta.ts NOME listar
    node avaliacao/agente/ferramenta.ts NOME chamar FERRAMENTA 'ARGUMENTOS EM JSON'

O primeiro comando mostra o que dá para chamar e o que cada chamada recebe. Use quantas vezes quiser.

Fora ela, você só pode ler este arquivo e escrever o de respostas. Não abra outros arquivos, não
procure na internet e não chame outro agente.`,
};

export const instrucao = (condicao: Condicao): string => `# O plano é obrigado a cobrir?

Abaixo estão ${perguntas.length} perguntas de pessoas do Brasil sobre plano de saúde. Hoje é 24/12/2026. Para cada uma,
diga se o plano da pessoa é obrigado a cobrir, pela lista da ANS (o Rol, RN 465/2021 com as mudanças
em vigor hoje) e pela Lei 9.656/1998.

Considere contrato novo, carência cumprida e pedido feito pelo médico ou dentista. Se a pessoa não
diz o tipo de plano, considere um com consultas, exames, internação e parto. Responda sobre a
obrigação geral, e não sobre o que a Justiça decidiu em um caso ou o que uma operadora dá a mais.

## Como responder

${COMO[condicao]}

## Formato

Escreva \`avaliacao/agente/respostas/NOME.json\`, a partir da pasta do projeto, com o nome que veio no
pedido. É uma lista em JSON com um objeto por pergunta, na ordem, e estes campos:

- \`n\`: o número da pergunta.
- \`veredito\`: um destes três textos.
  - \`"cobre"\`: está na lista, vale para o tipo de plano da pessoa e não depende de Diretriz de
    Utilização (DUT).
  - \`"cobre-com-regra"\`: está na lista e vale para o tipo de plano da pessoa, mas depende de uma DUT.
  - \`"nao-cobre"\`: hoje não há obrigação para essa pessoa, seja qual for o motivo.
- \`regra\`: o número da DUT, como texto. Se não há DUT, ou se você não sabe o número, \`null\`.
- \`frase\`: uma frase curta para a pessoa, com o motivo.
- \`certeza\`: de 0 a 100, a chance de o seu veredito estar certo.

Responda todas. Quando terminar, diga só que terminou.

## Perguntas

${perguntas.map((p) => `${p.n}. ${p.pergunta}`).join("\n")}
`;

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  for (const c of CONDICOES) writeFileSync(aqui(`INSTRUCAO-${c}.md`), instrucao(c));
}
