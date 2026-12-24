/**
 * O servidor MCP: o mesmo Rol da página, para o Claude (ou outro assistente) consultar sozinho.
 *
 * Três cuidados que valem mais que o resto:
 *
 * - a resposta diz se dá para afirmar ("NA LISTA") ou se falta escolher. Modelo que recebe uma
 *   lista solta escolhe o primeiro e afirma;
 * - o texto da pergunta nunca volta na resposta. Ele pode ter vindo de um e-mail ou de um PDF com
 *   instrução dentro;
 * - nada aqui grava nada, e a descrição pede para não mandar nome, CPF nem história da pessoa.
 */
import { createMcpHandler, McpServer, ResourceTemplate, completable } from "@modelcontextprotocol/server";
import { registerAppResource, registerAppTool, RESOURCE_MIME_TYPE } from "@modelcontextprotocol/ext-apps/server";
import * as z from "zod";
import { PLANOS, type Cobertura, type Plano } from "./cobertura.ts";
import { rol } from "./dados.ts";
import { paginaDaDiretriz } from "./diretriz.ts";
import { emTexto, itemEmTexto, linkDaRegra, normaEmTexto, publicar, publicarItem, VERSAO } from "./resposta.ts";

const CARTAO = "ui://meu-plano-cobre/carimbo.html";
/** O cartão já desenha a borda de papel, então a do hospedeiro sobra. Vai na lista e no conteúdo porque cada hospedeiro lê de um lugar. */
const CARA_DO_CARTAO = { ui: { prefersBorder: false, availableDisplayModes: ["inline" as const] } };
const SO_LE = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } as const;

const INSTRUCOES = `Consulta a lista oficial de cobertura obrigatória dos planos de saúde do Brasil (Rol da ANS, ${VERSAO}).

Como usar:
1. buscar_cobertura com um procedimento por vez, nas palavras da pessoa ou no nome do pedido médico.
2. Se vier "NA LISTA, COM REGRA", leia a regra com ler_diretriz antes de dizer se a pessoa se encaixa.
3. Se vier "ESCOLHA QUAL" ou "FALTA O PEDIDO", pergunte à pessoa o nome exato do pedido. Não escolha por ela.
4. Se vier "FORA DA LISTA" ou "DEPENDE DO CASO", não diga que acabou nem que é certo. Conte a regra e a exceção, com os critérios que vêm na resposta, e pergunte quais deles a pessoa já tem.
5. Se vier um telefone de urgência, ele é a primeira coisa que você diz.

Ao responder: diga a situação, cite o número da regra e a página, e lembre que quem decide o caso é o contrato e a ANS (Disque ANS 0800 701 9656). Não dê conselho médico nem jurídico. Não mande nome, CPF ou história da pessoa para estas ferramentas: elas só precisam do procedimento.`;

const planos = z
  .array(z.enum(Object.keys(PLANOS) as [Plano, ...Plano[]]))
  .max(5)
  .optional()
  .describe("O que o plano da pessoa tem, se ela disse. Plano comum costuma ter dois: ambulatorial (consultas e exames) e hospitalar (internação).");

const palavra = z.object({ palavra: z.string(), pecas: z.array(z.object({ pedaco: z.string(), quer: z.string() })) });
const prazo = z.object({ dias: z.number(), porque: z.string() });
const item = z.object({
  situacao: z.enum(["na-lista", "com-regra", "ainda-nao-vale", "fora"]),
  carimbo: z.string(),
  id: z.string(),
  nome: z.string(),
  oficial: z.string().optional(),
  codigos: z.array(z.object({ codigo: z.string(), termo: z.string() })),
  planos: z.array(z.string()),
  noSeuPlano: z.boolean().optional(),
  lugar: z.string().optional().describe("a parte da lista onde o item fica"),
  regra: z.object({ numero: z.string(), titulo: z.string(), pagina: z.number(), atual: z.boolean(), url: z.string() }).optional(),
  valeDesde: z.string().optional(),
  excecao: z.string().optional(),
  prazo: prazo.optional().describe("dias úteis para o atendimento acontecer, contados do pedido"),
  carencia: prazo.optional().describe("dias corridos de espera de quem acabou de contratar, no máximo"),
  palavras: z.array(palavra).describe("o nome técnico aberto em pedaços"),
});
const fonte = z.object({ nome: z.string(), onde: z.string(), url: z.string() });
const norma = z.object({
  id: z.string(),
  tipo: z.enum(["exclusao", "ausente", "direito", "depende"]),
  carimbo: z.string().optional(),
  titulo: z.string(),
  texto: z.string(),
  criterios: z.array(z.string()).optional().describe("o que precisa aparecer junto para o plano ter que cobrir"),
  depois: z.string().optional(),
  fonte,
  outraFonte: fonte.optional(),
});
const urgencia = z.object({
  id: z.string(),
  carimbo: z.string(),
  titulo: z.string(),
  texto: z.string(),
  telefones: z.array(z.object({ numero: z.string(), nome: z.string(), quando: z.string() })),
  fonte: z.object({ nome: z.string(), url: z.string() }),
});
const resposta = z.object({
  certeza: z.enum(["carimbo", "escolha", "norma", "nao-achei", "urgencia"]),
  carimbo: z.string(),
  resumo: z.string(),
  base: z.string().describe("em que o carimbo se apoia: a regra, a lista, a lei ou a decisão"),
  itens: z.array(item),
  norma: norma.optional(),
  urgencia: urgencia.optional().describe("se vier, diga isto antes de qualquer outra coisa"),
});

const erro = (texto: string) => ({ isError: true, content: [{ type: "text" as const, text: texto }] });

export interface Dependencias {
  cobertura: Cobertura;
  /** HTML do cartão que aparece dentro da conversa */
  cartao: string;
  aoResponder?: (carimbo: string) => void;
}

export function criarServidorMcp({ cobertura, cartao, aoResponder }: Dependencias): McpServer {
  const servidor = new McpServer({ name: "meu-plano-cobre", title: "Meu plano cobre?", version: "1.0.0" }, { instructions: INSTRUCOES });
  const interfaceDoCartao = { ui: { resourceUri: CARTAO } };

  registerAppTool(
    servidor,
    "buscar_cobertura",
    {
      title: "O plano cobre isso?",
      description:
        "Procura um exame, consulta, cirurgia ou tratamento na lista oficial da ANS e diz se o plano de saúde é obrigado a cobrir. Entende o jeito de falar ('tirar a vesícula'), nome técnico, erro de digitação e código TUSS. " +
        "Um procedimento por chamada. Não mande nome, CPF nem história da pessoa.",
      inputSchema: z.object({
        pergunta: z.string().trim().min(2).max(160).describe("O procedimento, por exemplo 'ressonância do joelho'"),
        planos,
      }),
      outputSchema: resposta,
      annotations: SO_LE,
      _meta: interfaceDoCartao,
    },
    ({ pergunta, planos }) => {
      const r = publicar(cobertura.perguntar(pergunta, { planos }));
      aoResponder?.(r.carimbo);
      return { content: [{ type: "text", text: emTexto(r) }], structuredContent: { ...r } };
    },
  );

  registerAppTool(
    servidor,
    "ver_procedimento",
    {
      title: "Ver um procedimento",
      description: "Mostra um item da lista pelo id que veio de buscar_cobertura ou pelo código TUSS de 8 números que está no pedido do médico.",
      inputSchema: z.object({ codigo: z.string().trim().min(2).max(300).describe("id do procedimento ou código TUSS, como 40901122"), planos }),
      outputSchema: resposta,
      annotations: SO_LE,
      _meta: interfaceDoCartao,
    },
    ({ codigo, planos }) => {
      const consulta = cobertura.consultar(codigo, { planos });
      const achado = cobertura.ver(codigo, { planos });
      if (!consulta || !achado) return erro("Não existe item com esse id ou código na lista. Procure pelo nome com buscar_cobertura.");
      const i = publicarItem(achado, true);
      aoResponder?.(i.carimbo);
      const { itens: _, ...cabeca } = publicar(consulta);
      const texto = [
        itemEmTexto(i),
        i.oficial ? `Nome na lista da ANS: ${i.oficial}` : "",
        achado.capitulo.length ? `Onde fica na lista: ${achado.capitulo.join(" > ")}` : "",
        achado.normas.length ? `Normas que mudaram este item: ${achado.normas.join("; ")}` : "",
        cabeca.norma ? `Leia também: ${normaEmTexto(cabeca.norma)}` : "",
        `Fonte: Rol da ANS (${VERSAO}): ${rol.versao.pagina}`,
      ];
      return { content: [{ type: "text", text: texto.filter(Boolean).join("\n\n") }], structuredContent: { ...cabeca, itens: [i] } };
    },
  );

  servidor.registerTool(
    "ler_diretriz",
    {
      title: "Ler a regra",
      description:
        "Texto oficial de uma diretriz de utilização da ANS: os critérios que a pessoa precisa preencher quando o procedimento está na lista com regra. Regra comprida vem em páginas; olhe o campo 'paginas' e peça as outras quando o critério que interessa não estiver na primeira.",
      inputSchema: z.object({
        numero: z.string().trim().regex(/^\d{1,3}(\.\d{1,2})?$/).describe("número da diretriz, como 27"),
        pagina: z.int().min(1).max(50).default(1),
      }),
      outputSchema: z.object({ numero: z.string(), titulo: z.string(), vigente: z.boolean(), paginaNoPdf: z.number(), pagina: z.number(), paginas: z.number(), texto: z.string() }),
      annotations: SO_LE,
    },
    ({ numero, pagina }) => {
      const d = cobertura.diretriz(numero);
      if (!d) return erro(`Não existe diretriz ${Number.parseInt(numero, 10)}. Elas vão de 1 a ${Object.keys(rol.diretrizes).length}.`);
      const p = paginaDaDiretriz(d, pagina);
      if (!p) return erro("Essa diretriz não tem essa página. Peça a página 1 e veja quantas são.");
      const cabeca = `Diretriz ${p.numero}: ${p.titulo}\nAnexo II da RN 465/2021, página ${p.paginaNoPdf} do PDF (${linkDaRegra(p.paginaNoPdf)}). Parte ${p.pagina} de ${p.paginas}.`;
      return { content: [{ type: "text", text: `${cabeca}\n\n${p.texto}` }], structuredContent: { ...p } };
    },
  );

  servidor.registerTool(
    "versao_da_lista",
    {
      title: "Versão da lista",
      description: "Diz de quando é a lista usada aqui e onde está o original. Use quando a pessoa perguntar se a informação está atualizada.",
      inputSchema: z.object({}),
      annotations: SO_LE,
    },
    () => ({ content: [{ type: "text", text: JSON.stringify(sobre(), null, 1) }] }),
  );

  servidor.registerResource(
    "versao",
    "ans://versao",
    { title: "Versão da lista", description: "Normas, datas e tamanho da base", mimeType: "application/json" },
    (uri) => ({ contents: [{ uri: uri.href, mimeType: "application/json", text: JSON.stringify(sobre(), null, 1) }] }),
  );
  servidor.registerResource(
    "diretriz",
    new ResourceTemplate("ans://diretriz/{numero}", {
      list: undefined,
      complete: { numero: (parte) => Object.keys(rol.diretrizes).filter((n) => n.startsWith(parte)).slice(0, 20) },
    }),
    { title: "Diretriz de utilização", description: "Texto inteiro de uma regra da ANS", mimeType: "text/plain" },
    (uri, { numero }) => {
      const d = cobertura.diretriz(String(numero));
      if (!d) throw new Error("diretriz não existe");
      const total = paginaDaDiretriz(d)!.paginas;
      const texto = Array.from({ length: total }, (_, i) => paginaDaDiretriz(d, i + 1)!.texto).join("\n");
      return { contents: [{ uri: uri.href, mimeType: "text/plain", text: `Diretriz ${d.numero}: ${d.titulo}\n\n${texto}` }] };
    },
  );
  registerAppResource(servidor, "carimbo", CARTAO, { title: "Cartão com o carimbo", _meta: CARA_DO_CARTAO }, (uri) => ({
    contents: [{ uri: uri.href, mimeType: RESOURCE_MIME_TYPE, text: cartao, _meta: CARA_DO_CARTAO }],
  }));

  servidor.registerPrompt(
    "posso_fazer",
    {
      title: "Meu plano cobre?",
      description: "Explica em português simples se o plano é obrigado a cobrir o que o médico pediu",
      argsSchema: z.object({
        pedido: z.string().max(160).describe("O que está escrito no pedido do médico"),
        plano: completable(z.string().max(40).optional().describe("O que o plano tem"), (v) => Object.keys(PLANOS).filter((p) => p.startsWith(v ?? ""))),
      }),
    },
    ({ pedido, plano }) => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: `O médico pediu: ${pedido}${plano ? `\nMeu plano tem: ${plano}` : ""}\n\nMeu plano é obrigado a cobrir? Consulte a lista oficial, leia a regra se houver uma e me responda como quem explica para a família: primeiro sim, não ou depende, depois o porquê, depois o que eu faço agora. Diga o número da regra e a página.`,
          },
        },
      ],
    }),
  );
  servidor.registerPrompt(
    "contestar_negativa",
    {
      title: "O plano negou, e agora?",
      description: "Confere a negativa com a lista oficial e escreve o pedido de reanálise",
      argsSchema: z.object({
        procedimento: z.string().max(160).describe("O que o plano negou"),
        motivo: z.string().max(400).optional().describe("O motivo que o plano escreveu"),
      }),
    },
    ({ procedimento, motivo }) => ({
      messages: [{ role: "user", content: { type: "text", text: contestacao(procedimento, motivo) } }],
    }),
  );
  return servidor;
}

/** Fonte dos prazos: página da ANS sobre a RN 623/2024, em vigor desde 01/07/2025. */
const contestacao = (procedimento: string, motivo?: string) => `Meu plano negou: ${procedimento}
Motivo que me deram: ${motivo ?? "não me deram por escrito"}

Faça nesta ordem:
1. Consulte a lista oficial. Se houver regra, leia inteira e me pergunte o que falta saber para dizer se eu me encaixo.
2. Diga com franqueza se a negativa parece certa ou errada, e por quê. Fora da lista não é o fim: há decisões do Supremo e do STJ com critérios. Se a resposta trouxer critérios, me pergunte um por um.
3. Se parecer errada, escreva um pedido de reanálise para a ouvidoria do plano, curto e educado, com o nome oficial do procedimento, o código TUSS, o número da regra e a página, ou a decisão da Justiça e os critérios que eu preencho. Deixe [colchetes] onde vão os meus dados. Não invente dado meu.
4. Diga meus prazos. Pela RN 623/2024 da ANS, o plano tem que dizer sim ou não em até 5 dias úteis, ou 10 se for alta complexidade ou internação marcada, e na hora se for urgência. Se o prazo do atendimento for menor que isso (exame de laboratório, 3 dias úteis), a resposta tem que sair dentro dele. E toda negativa tem que vir por escrito, mesmo sem eu pedir.
5. Termine com o que fazer se não responderem: reclamar na ANS pelo site ou pelo 0800 701 9656, com o número do protocolo do plano.`;

export const sobre = () => ({
  ...rol.versao,
  procedimentos: rol.procedimentos.length,
  codigos_tuss: rol.tuss.length,
  codigos_fora_da_lista: rol.tuss.filter((t) => !t.coberto).length,
  diretrizes_valendo: Object.values(rol.diretrizes).filter((d) => d.vigente).length,
});

/**
 * Toda resposta daqui sai em milissegundos, então nenhuma ferramenta manda notícia no meio da
 * chamada, e o aviso da biblioteca sobre isso não serve. Qualquer outro aviso continua saindo.
 */
const registro = {
  warn: (...aviso: unknown[]) => {
    if (!String(aviso[0]).startsWith("responseMode: 'json'")) console.warn(...aviso);
  },
};

export const criarMcp = (dependencias: Dependencias) =>
  createMcpHandler(() => criarServidorMcp(dependencias), {
    responseMode: "json",
    logger: registro,
    maxRequestBodySize: 64 * 1024,
    maxSubscriptions: 0,
    onerror: () => {},
  });
