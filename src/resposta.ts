/** Deixa a consulta pronta para sair. A página, a API e o Claude recebem a mesma resposta. */
import { PLANOS, type Consulta, type Plano, type Resposta } from "./cobertura.ts";
import { rol } from "./dados.ts";
import { explicarNome } from "./mediques.ts";
import { NORMAS, type Norma } from "./normas.ts";
import type { Urgencia } from "./urgencia.ts";

export interface ItemPublico extends Omit<Resposta, "normas" | "capitulo" | "oficial" | "regra"> {
  oficial?: string;
  /** a regra, com o endereço do documento oficial já aberto na página dela */
  regra?: NonNullable<Resposta["regra"]> & { url: string };
  /** o nome aberto em pedaços: colecist = vesícula, ectomia = retirar */
  palavras: { palavra: string; pecas: { pedaco: string; quer: string }[] }[];
}

export interface RespostaPublica {
  certeza: Consulta["certeza"];
  carimbo: string;
  resumo: string;
  itens: ItemPublico[];
  norma?: Norma;
  /** alguém pode estar passando mal: vem antes de qualquer conversa sobre plano */
  urgencia?: Urgencia;
  /** a linha miúda do carimbo: em que lista, regra, lei ou decisão ele se apoia */
  base: string;
}

const dia = (iso: string) => iso.split("-").reverse().join("/");
export const VERSAO = `${rol.versao.lista}, lista publicada em ${dia(rol.versao.publicado)}`;

/** O PDF das regras no site da ANS. O navegador abre direto na página. */
const PDF_DAS_REGRAS = `${rol.versao.pagina}/Anexo_II_DUT_2021_RN_465.2021_RN682.2026.pdf`;
export const linkDaRegra = (pagina: number) => `${PDF_DAS_REGRAS}#page=${pagina}`;

const juntar = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} ou ${xs.at(-1)}` : (xs[0] ?? ""));

function resumoDoItem(r: Resposta): string {
  const planos = juntar(r.planos.filter((p) => p !== "referencia").map((p) => PLANOS[p].nome.toLowerCase()));
  if (r.excecao) return `O nome oficial tem uma exceção, e é a que você perguntou: ${r.excecao}. Para isso, o plano não é obrigado.`;
  if (r.situacao === "fora") {
    return "Tem código oficial, mas não está na lista obrigatória. Mesmo assim, há casos em que o plano tem que cobrir.";
  }
  if (r.situacao === "ainda-nao-vale") return `Vai entrar na lista em ${dia(r.valeDesde!)}. Antes disso o plano não é obrigado.`;
  if (r.noSeuPlano === false) return `Está na lista, mas não para o que você marcou. É obrigatório em plano com ${planos}.`;
  const paraQuem = planos ? `Plano com ${planos} é obrigado a cobrir` : "O plano é obrigado a cobrir";
  if (r.regra) return `${paraQuem} quando a pessoa se encaixa na regra ${r.regra.numero} da ANS (página ${r.regra.pagina}).`;
  return `${paraQuem}, com pedido do médico ou do dentista.`;
}

export function publicarItem(r: Resposta, completo = false): ItemPublico {
  const { normas: _, capitulo: __, oficial, regra, ...resto } = r;
  // "tomografia" explicada como "tomografia" não explica nada
  const palavras = explicarNome(r.nome)
    .map((x) => ({ ...x, pecas: x.pecas.filter((p) => p.quer.toLowerCase() !== p.pedaco.toLowerCase()) }))
    .filter((x) => x.pecas.some((p) => p.quer));
  return { ...resto, ...(regra ? { regra: { ...regra, url: linkDaRegra(regra.pagina) } } : {}), ...(completo || oficial !== r.nome ? { oficial } : {}), palavras };
}

const CARIMBO_DA_NORMA: Record<Norma["tipo"], string> = { exclusao: "FORA POR LEI", ausente: "FORA DA LISTA", direito: "É SEU DIREITO", depende: "DEPENDE DO CASO" };

const FALTA: Record<NonNullable<Consulta["falta"]>, { carimbo: string; resumo: string }> = {
  sintoma: {
    carimbo: "FALTA O PEDIDO",
    resumo: "Isso é um sintoma, e a lista é feita de consultas, exames e tratamentos. Comece pela consulta, que está na lista. Depois escreva aqui o que o médico pedir.",
  },
  doenca: {
    carimbo: "FALTA O PEDIDO",
    resumo: "Isso é uma doença, e a lista é feita de consultas, exames e tratamentos. Escreva o que o médico pediu, ou veja por onde costuma começar.",
  },
  amplo: { carimbo: "ESCOLHA QUAL", resumo: "Esse nome serve para muitos pedidos. Aqui estão os mais comuns. Se o seu for outro, escreva como está no pedido do médico." },
};

export function publicar(consulta: Consulta): RespostaPublica {
  const { urgencia } = consulta;
  const resposta = semAviso(consulta);
  return { ...resposta, ...(urgencia ? { urgencia } : {}), base: baseDoCarimbo(resposta) };
}

function baseDoCarimbo({ certeza, norma, itens }: Omit<RespostaPublica, "base">): string {
  const regra = certeza === "carimbo" && itens[0]?.noSeuPlano !== false ? itens[0]?.regra : undefined;
  if (regra) return `Regra ${regra.numero} · página ${regra.pagina}`;
  return (certeza === "norma" || certeza === "urgencia") && norma ? norma.fonte.nome : `Lista de ${dia(rol.versao.publicado)}`;
}

function semAviso(consulta: Consulta): Omit<RespostaPublica, "base"> {
  const { certeza, itens, norma, falta, qual, urgencia } = consulta;
  const [primeiro] = itens;
  const comNorma = norma ? { norma } : {};
  const publicos = itens.map(({ achado: _, ...r }) => publicarItem(r));
  if (certeza === "urgencia") return { certeza, carimbo: urgencia!.carimbo, resumo: urgencia!.texto, itens: [], ...comNorma };
  // o vizinho mais parecido só confunde quem já teve a resposta
  if (certeza === "norma") return { certeza, carimbo: norma!.carimbo ?? CARIMBO_DA_NORMA[norma!.tipo], resumo: norma!.texto, itens: [], norma: norma! };
  if (certeza === "nao-achei" || !primeiro) {
    return {
      certeza: "nao-achei",
      carimbo: "NÃO ACHEI",
      resumo: "Não achei isso na lista. Tente o nome que está escrito no pedido do médico, ou o código de 8 números. Não achar não quer dizer que está fora.",
      itens: publicos.slice(0, 3),
      ...comNorma,
    };
  }
  if (falta) return { certeza: "escolha", ...FALTA[falta], itens: publicos, ...comNorma };
  const fora = primeiro.situacao === "fora";
  // quem está fora da lista sempre leva junto a exceção, com o que precisa ser provado
  const excecao = fora && !norma ? { norma: NORMAS["fora-da-lista"]! } : comNorma;
  if (qual) {
    return {
      certeza: "escolha",
      carimbo: "NA LISTA, ESCOLHA QUAL",
      resumo: "Está na lista, mas esse nome serve para mais de um procedimento. Escolha o que está no pedido do médico para ver a regra e o prazo.",
      itens: publicos.slice(0, 6),
      ...comNorma,
    };
  }
  if (certeza === "escolha" && itens.slice(0, 6).every((i) => i.situacao === "fora")) {
    return { certeza, carimbo: "ESCOLHA QUAL", resumo: "Achei estes com nome parecido, e nenhum deles está na lista obrigatória. Se o seu for outro, escreva como está no pedido do médico.", itens: publicos.slice(0, 6), ...excecao };
  }
  if (certeza === "escolha") {
    return { certeza, carimbo: "ESCOLHA QUAL", resumo: "A resposta muda conforme o procedimento exato. Escolha o que está no pedido do médico.", itens: publicos.slice(0, 6), ...comNorma };
  }
  const carimbo = primeiro.noSeuPlano === false && !fora ? "NÃO NESTE PLANO" : primeiro.carimbo;
  return { certeza, carimbo, resumo: resumoDoItem(primeiro), itens: publicos.slice(0, 4), ...excecao };
}

const nomesDosPlanos = (planos: Plano[]) => juntar(planos.map((p) => `${PLANOS[p].nome.toLowerCase()} (${PLANOS[p].oficial})`));

export function itemEmTexto(i: ItemPublico): string {
  const linhas = [`${i.nome}${i.lugar ? ` (em ${i.lugar})` : ""}`, `  situação: ${i.carimbo}${i.noSeuPlano === false ? " (mas não no tipo de plano informado)" : ""}`, `  id: ${i.id}`];
  if (i.codigos.length) linhas.push(`  código TUSS: ${i.codigos.slice(0, 6).map((c) => c.codigo).join(", ")}${i.codigos.length > 6 ? ` e mais ${i.codigos.length - 6}` : ""}`);
  if (i.planos.length) linhas.push(`  obrigatório em plano com: ${nomesDosPlanos(i.planos)}`);
  if (i.regra) linhas.push(`  regra: diretriz de utilização ${i.regra.numero}, ${i.regra.titulo} (página ${i.regra.pagina}: ${i.regra.url}). Leia com ler_diretriz antes de dizer se a pessoa se encaixa.`);
  if (i.regra && !i.regra.atual) linhas.push("  aviso: a regra é mais nova que o PDF oficial, então o texto pode ter mudado");
  if (i.valeDesde) linhas.push(`  começa a valer em ${dia(i.valeDesde)}`);
  if (i.excecao) linhas.push(`  exceção escrita no nome oficial: ${i.excecao}`);
  if (i.prazo) linhas.push(`  prazo máximo para o atendimento: ${i.prazo.dias} dias úteis (${i.prazo.porque})`);
  if (i.carencia) linhas.push(`  carência máxima: ${i.carencia.dias} dias (${i.carencia.porque})`);
  return linhas.join("\n");
}

export const normaEmTexto = (n: Norma): string =>
  [
    `${n.titulo}. ${n.texto}`,
    ...(n.criterios ?? []).map((c, i) => `  ${i + 1}. ${c}`),
    n.depois,
    `Fonte: ${[n.fonte, n.outraFonte].flatMap((f) => (f ? [`${f.nome}, ${f.onde}: ${f.url}`] : [])).join("; ")}`,
  ]
    .filter(Boolean)
    .join("\n");

const urgenciaEmTexto = (u: Urgencia): string =>
  `ANTES DE FALAR DE PLANO, diga isto à pessoa: ${u.titulo}. ${u.texto}\n${u.telefones.map((t) => `${t.nome}: ligue ${t.numero} (${t.quando})`).join("\n")}\nFonte: ${u.fonte.nome}: ${u.fonte.url}`;

/** O que o modelo lê. O texto da pergunta nunca volta: ele pode ter instrução de outra pessoa dentro. */
export function emTexto(r: RespostaPublica): string {
  const partes: string[] = [];
  if (r.urgencia) partes.push(urgenciaEmTexto(r.urgencia));
  if (r.certeza !== "urgencia") partes.push(`RESULTADO: ${r.carimbo}`);
  // o resumo da norma é o próprio texto dela, que já vem inteiro logo abaixo
  if (r.certeza !== "norma" && r.certeza !== "urgencia") partes.push(r.resumo);
  if (r.norma) partes.push(`${r.certeza === "norma" ? "Base" : r.certeza === "urgencia" ? "Depois, sobre o plano" : "Leia também"}: ${normaEmTexto(r.norma)}`);
  if (r.itens.length) partes.push(r.certeza === "nao-achei" ? "O mais parecido na lista (provavelmente não é isto):" : r.certeza === "escolha" ? "Opções:" : "Item da lista:", ...r.itens.slice(0, r.certeza === "carimbo" ? 1 : 6).map(itemEmTexto));
  partes.push(`Fonte: Rol da ANS (${VERSAO}): ${rol.versao.pagina}`);
  return partes.join("\n\n");
}
