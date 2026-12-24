/**
 * O que não se responde com a lista de procedimentos.
 *
 * Ninguém acha "Ozempic" ou "óculos" no Rol: são coisas que a própria lei deixa o plano não
 * cobrir. E "acompanhante" também não está lá, mas é direito. Dizer "não achei" para essas
 * perguntas seria verdade e não ajudaria ninguém.
 */
import { termos } from "./texto.ts";

export interface Norma {
  id: string;
  tipo: "exclusao" | "ausente" | "direito";
  titulo: string;
  texto: string;
  fonte: { nome: string; onde: string; url: string };
}

const LEI = "https://www2.camara.leg.br/legin/fed/lei/1998/lei-9656-3-junho-1998-353439-normaatualizada-pl.html";
const RN465 = "https://www.ans.gov.br/component/legislacao/?view=legislacao&task=TextoLei&format=raw&id=NDAzMw==";
const lei = (onde: string) => ({ nome: "Lei 9.656/1998", onde, url: LEI });
const rn = (onde: string) => ({ nome: "RN 465/2021 da ANS", onde, url: RN465 });

export const NORMAS: Record<string, Norma> = {
  estetica: {
    id: "estetica",
    tipo: "exclusao",
    titulo: "Procedimento só para estética",
    texto:
      "A lei deixa o plano não cobrir procedimento com fim estético. Deixa de ser estético quando serve para recuperar a função de uma parte do corpo afetada por doença, acidente ou problema de nascença.",
    fonte: lei("art. 10, inciso II"),
  },
  emagrecimento: {
    id: "emagrecimento",
    tipo: "exclusao",
    titulo: "Rejuvenescer ou emagrecer por estética",
    texto: "A lei deixa de fora tratamento de rejuvenescimento ou de emagrecimento com fim estético, inclusive em spa e clínica de repouso.",
    fonte: lei("art. 10, inciso IV"),
  },
  reproducao: {
    id: "reproducao",
    tipo: "exclusao",
    titulo: "Inseminação e reprodução assistida",
    texto: "A lei deixa de fora a inseminação artificial. Os códigos oficiais ligados à fertilização também estão fora da lista.",
    fonte: lei("art. 10, inciso III"),
  },
  remedio: {
    id: "remedio",
    tipo: "exclusao",
    titulo: "Remédio para usar em casa",
    texto:
      "A lei deixa o plano não cobrir remédio que a pessoa toma ou aplica em casa. A exceção é o remédio de boca contra o câncer, e os que controlam os efeitos dele, que estão na lista com regra. Remédio dado durante a internação entra.",
    fonte: lei("art. 10, inciso VI, e art. 12, inciso I, alínea c"),
  },
  importado: {
    id: "importado",
    tipo: "exclusao",
    titulo: "Remédio importado sem registro no Brasil",
    texto: "A lei deixa de fora o remédio importado que não tem registro na Anvisa. Se tem registro e é para usar em casa, vale a regra do remédio em casa.",
    fonte: lei("art. 10, incisos V e VI"),
  },
  protese: {
    id: "protese",
    tipo: "exclusao",
    titulo: "Prótese ou aparelho que não depende de cirurgia",
    texto:
      "A lei deixa de fora prótese, órtese e acessório que não são colocados em uma cirurgia. O que entra no corpo durante uma cirurgia que está na lista é coberto junto.",
    fonte: lei("art. 10, inciso VII"),
  },
  vacina: {
    id: "vacina",
    tipo: "ausente",
    titulo: "Vacina",
    texto:
      "Nenhuma vacina está na lista de cobertura obrigatória. Duas coisas parecidas estão: a injeção de anticorpo contra bronquiolite para bebê de risco, com regra, e as injeções do tratamento de alergia.",
    fonte: rn("Anexo I, a lista inteira"),
  },
  acompanhante: {
    id: "acompanhante",
    tipo: "direito",
    titulo: "Acompanhante na internação",
    texto:
      "O plano com internação paga acomodação e refeição do acompanhante de quem tem menos de 18 anos, de quem tem 60 anos ou mais e de pessoa com deficiência. No parto, vale para quem a mulher escolher, até 10 dias depois.",
    fonte: rn("art. 19, inciso VII, e plano com parto"),
  },
  anestesia: {
    id: "anestesia",
    tipo: "direito",
    titulo: "Anestesia e equipe",
    texto: "Se o procedimento é coberto e o profissional indicou, a anestesia, a sedação, a equipe, os materiais e os remédios usados nele também são.",
    fonte: rn("art. 8º"),
  },
};

interface Gatilho {
  quando: string[];
  norma: Norma;
  /** false: a pergunta tem dois lados, e a norma só entra como aviso */
  certeza: boolean;
  /** palavras que tiram a pergunta desta norma: a lei exclui remédio em casa, menos o de câncer */
  menos: string[];
}

const lista = (certeza: boolean, id: string, frases: string, menos = ""): Gatilho[] =>
  frases.split("|").map((f) => ({ quando: termos(f), norma: NORMAS[id]!, certeza, menos: termos(menos) }));

const GATILHOS: Gatilho[] = [
  ...lista(
    true,
    "estetica",
    "estetica|estetico|harmonizacao facial|harmonizacao orofacial|harmonizacao|bichectomia|lipoaspiracao|lipo|mini lipo|lipo de papada|lipo lad|lipoescultura|limpeza de pele|peeling|preenchimento labial|preenchimento|" +
      "aumento de seio|aumentar os seios|aumentar o peito|mastopexia|levantar os seios|mentoplastia|feminizacao facial|lifting|fios de sustentacao|bioestimulador|bioestimulador de colageno|" +
      "microagulhamento|depilacao|depilacao a laser|tatuagem|tirar tatuagem|remover tatuagem|celulite|estrias|papada|cirurgia intima|ninfoplastia|botox na testa|bronzeamento|botox estetico|rinoplastia estetica|toxina estetica|silicone nos seios|silicone no bumbum|gluteoplastia",
  ),
  ...lista(true, "emagrecimento", "rejuvenescimento|spa|clinica de repouso|clinica de emagrecimento|emagrecer"),
  ...lista(true, "reproducao", "inseminacao|inseminacao artificial|reproducao assistida|congelamento de ovulos|congelar ovulos|barriga de aluguel|fertilizacao|bebe de proveta"),
  ...lista(
    true,
    "remedio",
    "ozempic|mounjaro|wegovy|saxenda|victoza|semaglutida|tirzepatida|liraglutida|caneta emagrecedora|caneta de emagrecer|caneta para emagrecer|insulina|remedio|remedios|medicamento|medicamentos|medicacao|remedio de pressao|" +
      "remedio de uso continuo|medicamento de uso continuo|remedio controlado|antibiotico|anticoncepcional|pilula|ritalina|venvanse|concerta|roacutan|isotretinoina|minoxidil|gestrinona|farmacia|vitamina em capsula",
    "cancer tumor quimioterapia quimio oncologico oncologica internado internacao",
  ),
  ...lista(true, "vacina", "vacina|vacinas|vacinacao", "alergia alergico alergica bronquiolite sincicial vsr"),
  ...lista(true, "importado", "remedio importado|medicamento importado|canabidiol|cannabis|cbd|oleo de cannabis|maconha medicinal"),
  ...lista(
    true,
    "protese",
    "oculos|oculos de grau|lente de contato|lentes de contato|aparelho auditivo|aparelho de surdez|aparelho de ouvido|cadeira de rodas|cadeira de roda|muleta|muletas|andador|bengala|bota ortopedica|palmilha|palmilhas|colete ortopedico|ortese|ortese craniana|capacetinho|" +
      "capacete para bebe|cpap|aluguel de cpap|aparelho de apneia|cama hospitalar|fralda|fraldas|fralda geriatrica|meia de compressao|meias de compressao|tipoia|cinta|protese de perna|protese de braco|perna mecanica|aparelho de pressao|nebulizador|concentrador de oxigenio",
  ),
  ...lista(true, "acompanhante", "acompanhante|acompanhante no hospital|acompanhante na internacao|ficar com o paciente"),
  ...lista(true, "anestesia", "anestesia|anestesista|sedacao", "dentista dente odontologica odontologico"),
  ...lista(
    false,
    "estetica",
    "botox|toxina botulinica|silicone|protese de silicone|implante de silicone|cirurgia plastica|plastica|cirurgia reparadora|blefaroplastia|abdominoplastia|plastica na barriga|mamoplastia|reducao de mama|rinoplastia|plastica no nariz|" +
      "orelha de abano|otoplastia|retirada de pele|excesso de pele|vasinhos|acido hialuronico|laser|drenagem linfatica|ginecomastia|gigantomastia|cicatriz|queloide|transplante capilar|implante capilar|implante de cabelo|transplante de cabelo",
  ),
  ...lista(false, "remedio", "noripurum|hormonio do crescimento|gh|testosterona|chip hormonal|implante hormonal|zoladex|imunoterapia|vitamina"),
].sort((a, b) => b.quando.length - a.quando.length);

/** A norma que a pergunta aciona e o quanto dela o gatilho explica (0 a 1). */
export function normaDaPergunta(termosDaPergunta: string[]): { norma: Norma; certeza: boolean; quando: string[] } | undefined {
  for (const g of GATILHOS) {
    const n = g.quando.length;
    if (!n || g.menos.some((t) => termosDaPergunta.includes(t))) continue;
    for (let i = 0; i + n <= termosDaPergunta.length; i++) {
      if (g.quando.every((t, j) => termosDaPergunta[i + j] === t)) return { norma: g.norma, certeza: g.certeza, quando: g.quando };
    }
  }
  return undefined;
}
