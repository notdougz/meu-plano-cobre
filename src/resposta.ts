/** Deixa a consulta pronta para sair. A página, a API e o Claude recebem a mesma resposta. */
import { PLANOS, type Consulta, type Plano, type Resposta } from "./cobertura.ts";
import { rol } from "./dados.ts";
import { explicarNome } from "./mediques.ts";
import type { Norma } from "./normas.ts";

export interface ItemPublico extends Omit<Resposta, "normas" | "capitulo" | "oficial"> {
  oficial?: string;
  /** o nome aberto em pedaços: colecist = vesícula, ectomia = retirar */
  palavras: { palavra: string; pecas: { pedaco: string; quer: string }[] }[];
}

export interface RespostaPublica {
  certeza: Consulta["certeza"];
  carimbo: string;
  resumo: string;
  itens: ItemPublico[];
  norma?: Norma;
}

const dia = (iso: string) => iso.split("-").reverse().join("/");
export const VERSAO = `${rol.versao.lista}, lista publicada em ${dia(rol.versao.publicado)}`;

/**
 * Supremo, ADI 7265 (18/09/2025): o que está fora da lista ainda pode ser obrigatório quando os
 * cinco requisitos aparecem juntos.
 */
export const FORA_DA_LISTA =
  "Fora da lista não é fim de conversa. O Supremo decidiu (ADI 7265, 2025) que o plano ainda tem que cobrir quando cinco coisas acontecem juntas: " +
  "o médico ou dentista que trata a pessoa pediu; a ANS não negou nem está analisando a inclusão; não existe alternativa adequada na lista; " +
  "há prova científica forte de que funciona e é seguro; e tem registro na Anvisa.";

const juntar = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} ou ${xs.at(-1)}` : (xs[0] ?? ""));

function resumoDoItem(r: Resposta): string {
  const planos = juntar(r.planos.filter((p) => p !== "referencia").map((p) => PLANOS[p].nome.toLowerCase()));
  if (r.excecao) return `O nome oficial tem uma exceção, e é a que você perguntou: ${r.excecao}. Para isso, o plano não é obrigado.`;
  if (r.situacao === "fora") return "Existe código oficial para isso, mas não está na lista obrigatória. O plano só cobre se o seu contrato prometer.";
  if (r.situacao === "ainda-nao-vale") return `Vai entrar na lista em ${dia(r.valeDesde!)}. Antes disso o plano não é obrigado.`;
  if (r.noSeuPlano === false) return `Está na lista, mas não para o que você marcou. É obrigatório em plano com ${planos}.`;
  const paraQuem = planos ? `Plano com ${planos} é obrigado a cobrir` : "O plano é obrigado a cobrir";
  if (r.regra) return `${paraQuem} quando a pessoa se encaixa na regra ${r.regra.numero} da ANS (página ${r.regra.pagina}).`;
  return `${paraQuem}, com pedido do médico ou do dentista.`;
}

export function publicarItem(r: Resposta, completo = false): ItemPublico {
  const { normas: _, capitulo: __, oficial, ...resto } = r;
  // "tomografia" explicada como "tomografia" não explica nada
  const palavras = explicarNome(r.nome)
    .map((x) => ({ ...x, pecas: x.pecas.filter((p) => p.quer.toLowerCase() !== p.pedaco.toLowerCase()) }))
    .filter((x) => x.pecas.some((p) => p.quer));
  return { ...resto, ...(completo || oficial !== r.nome ? { oficial } : {}), palavras };
}

export function publicar(consulta: Consulta): RespostaPublica {
  const { certeza, itens, norma } = consulta;
  const [primeiro] = itens;
  const comNorma = norma ? { norma } : {};
  const publicos = itens.map(({ achado: _, ...r }) => publicarItem(r));
  if (certeza === "norma") {
    const carimbo = { exclusao: "FORA POR LEI", ausente: "FORA DA LISTA", direito: "É SEU DIREITO" }[norma!.tipo];
    // o vizinho mais parecido só confunde quem já teve a resposta
    return { certeza, carimbo, resumo: norma!.texto, itens: [], norma: norma! };
  }
  if (certeza === "nao-achei" || !primeiro) {
    return {
      certeza: "nao-achei",
      carimbo: "NÃO ACHEI",
      resumo: "Não achei isso na lista. Tente o nome que está escrito no pedido do médico, ou o código de 8 números. Não achar não quer dizer que está fora.",
      itens: publicos.slice(0, 3),
      ...comNorma,
    };
  }
  if (certeza === "escolha") {
    const iguais = new Set(publicos.slice(0, 5).map((i) => i.carimbo));
    const resumo =
      iguais.size === 1 && !norma
        ? `Mais de um procedimento atende por esse nome, e a resposta destes é a mesma: ${publicos[0]!.carimbo.toLowerCase()}. Escolha o que está no pedido.`
        : "A resposta muda conforme o procedimento exato. Escolha o que está no pedido do médico.";
    return { certeza, carimbo: "ESCOLHA QUAL", resumo, itens: publicos.slice(0, 6), ...comNorma };
  }
  const carimbo = primeiro.noSeuPlano === false && primeiro.situacao !== "fora" ? "NÃO NESTE PLANO" : primeiro.carimbo;
  return { certeza, carimbo, resumo: resumoDoItem(primeiro), itens: publicos.slice(0, 4) };
}

const nomesDosPlanos = (planos: Plano[]) => juntar(planos.map((p) => `${PLANOS[p].nome.toLowerCase()} (${PLANOS[p].oficial})`));

export function itemEmTexto(i: ItemPublico): string {
  const linhas = [`${i.nome}`, `  situação: ${i.carimbo}${i.noSeuPlano === false ? " (mas não no tipo de plano informado)" : ""}`, `  id: ${i.id}`];
  if (i.codigos.length) linhas.push(`  código TUSS: ${i.codigos.slice(0, 6).map((c) => c.codigo).join(", ")}${i.codigos.length > 6 ? ` e mais ${i.codigos.length - 6}` : ""}`);
  if (i.planos.length) linhas.push(`  obrigatório em plano com: ${nomesDosPlanos(i.planos)}`);
  if (i.regra) linhas.push(`  regra: diretriz de utilização ${i.regra.numero}, ${i.regra.titulo} (página ${i.regra.pagina} do anexo). Leia com ler_diretriz antes de dizer se a pessoa se encaixa.`);
  if (i.regra && !i.regra.atual) linhas.push("  aviso: a regra é mais nova que o PDF oficial, então o texto pode ter mudado");
  if (i.valeDesde) linhas.push(`  começa a valer em ${dia(i.valeDesde)}`);
  if (i.excecao) linhas.push(`  exceção escrita no nome oficial: ${i.excecao}`);
  if (i.prazo) linhas.push(`  prazo máximo para o atendimento: ${i.prazo.dias} dias úteis (${i.prazo.porque})`);
  if (i.carencia) linhas.push(`  carência máxima: ${i.carencia.dias} dias (${i.carencia.porque})`);
  return linhas.join("\n");
}

/** O que o modelo lê. O texto da pergunta nunca volta: ele pode ter instrução de outra pessoa dentro. */
export function emTexto(r: RespostaPublica): string {
  const partes = [`RESULTADO: ${r.carimbo}`, r.resumo];
  if (r.norma) partes.push(`${r.certeza === "norma" ? "Base" : "Atenção, a lei também fala disso"}: ${r.norma.titulo}. ${r.norma.texto} (${r.norma.fonte.nome}, ${r.norma.fonte.onde}: ${r.norma.fonte.url})`);
  if (r.itens.length) partes.push(r.certeza === "nao-achei" ? "O mais parecido na lista (provavelmente não é isto):" : r.certeza === "escolha" ? "Opções:" : "Item da lista:", ...r.itens.slice(0, r.certeza === "carimbo" ? 1 : 6).map(itemEmTexto));
  if (r.certeza === "carimbo" && r.itens[0]?.situacao === "fora") partes.push(FORA_DA_LISTA);
  partes.push(`Fonte: Rol da ANS (${VERSAO}): ${rol.versao.pagina}`);
  return partes.join("\n\n");
}
