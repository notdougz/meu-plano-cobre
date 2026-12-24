/**
 * O que não se responde com a lista de procedimentos.
 *
 * Ninguém acha "Ozempic" ou "óculos" no Rol: são coisas que a própria lei deixa o plano não
 * cobrir. E "acompanhante" também não está lá, mas é direito. Dizer "não achei" para essas
 * perguntas seria verdade e não ajudaria ninguém.
 */
import { semAcento, termos } from "./texto.ts";

export interface Fonte {
  nome: string;
  onde: string;
  url: string;
}

export interface Norma {
  id: string;
  /** "depende": não está na lista, mas a Justiça já disse quando o plano tem que cobrir */
  tipo: "exclusao" | "ausente" | "direito" | "depende";
  /** só quando o carimbo do tipo diria demais ou de menos */
  carimbo?: string;
  titulo: string;
  texto: string;
  /** o que precisa aparecer junto; sai sempre à vista, nunca escondido num "saiba mais" */
  criterios?: string[];
  /** o que fazer, ou o que falta dizer depois dos critérios */
  depois?: string;
  fonte: Fonte;
  /** quando a resposta se apoia em mais de um texto */
  outraFonte?: Fonte;
}

const LEI = "https://www2.camara.leg.br/legin/fed/lei/1998/lei-9656-3-junho-1998-353439-normaatualizada-pl.html";
const RN465 = "https://www.ans.gov.br/component/legislacao/?view=legislacao&task=TextoLei&format=raw&id=NDAzMw==";
const lei = (onde: string) => ({ nome: "Lei 9.656/1998", onde, url: LEI });
const rn = (onde: string) => ({ nome: "RN 465/2021 da ANS", onde, url: RN465 });
const NOTICIAS_STJ = "https://www.stj.jus.br/sites/portalp/Paginas/Comunicacao/Noticias";
const PEDIR_ANTES = "Peça primeiro ao plano, por escrito, e guarde o protocolo. A Justiça só entra depois que ele nega, demora demais ou não responde.";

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
  massagem: {
    id: "massagem",
    tipo: "ausente",
    titulo: "Massagem",
    texto: "Nenhuma massagem está na lista de cobertura obrigatória. Fisioterapia está, com pedido do médico e sem limite de sessões.",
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
  "fora-da-lista": {
    id: "fora-da-lista",
    tipo: "depende",
    titulo: "Fora da lista tem exceção",
    texto: "A regra é o plano não ser obrigado. Mas o Supremo decidiu em 2025 que ele tem que cobrir quando estas cinco coisas aparecem juntas:",
    criterios: [
      "o médico ou dentista que cuida da pessoa pediu",
      "a ANS não negou a entrada disso na lista, nem está com o pedido em análise",
      "não existe na lista outro tratamento que sirva para o caso",
      "há prova científica forte de que funciona e é seguro",
      "tem registro na Anvisa",
    ],
    depois: `${PEDIR_ANTES} Nada disso vale para o que a própria lei deixa de fora, como tratamento só estético.`,
    fonte: { nome: "STF, ADI 7265", onde: "julgada em 18/09/2025", url: "https://www.stf.jus.br/arquivo/cms/noticiaNoticiaStf/anexo/ADI7265_rolANS_vRev_Final.pdf" },
  },
  "bomba-de-insulina": {
    id: "bomba-de-insulina",
    tipo: "depende",
    titulo: "Bomba de insulina",
    texto: "Ela não está na lista da ANS, mas o STJ decidiu em 2026 que o contrato não pode simplesmente proibir. O plano tem que cobrir quando ficar provado que:",
    criterios: [
      "o médico que acompanha a pessoa pediu a bomba",
      "nenhum tratamento da lista serve para o caso dela",
      "a bomba tem registro na Anvisa",
      "o plano já recebeu o pedido e negou, demorou demais ou não respondeu",
    ],
    depois: "Que a bomba funciona, e que a ANS não a recusou, o STJ já deu por provado para todos. Isso você não precisa provar de novo.",
    fonte: {
      nome: "STJ, Tema 1.316",
      onde: "julgado em 05/03/2026",
      url: `${NOTICIAS_STJ}/2026/12032026-Repetitivo-define-criterios-para-fornecimento-de-bomba-de-insulina-por-planos-de-saude.aspx`,
    },
  },
  "home-care": {
    id: "home-care",
    tipo: "depende",
    titulo: "Home care, a internação em casa",
    texto: "Ela não está na lista da ANS, mas o STJ considera abusivo o contrato que proíbe trocar o hospital pela casa. O plano tem que cobrir quando:",
    criterios: ["o médico pediu a internação em casa", "ela entra no lugar de uma internação no hospital", "o custo por dia não passa do que seria no hospital"],
    depois:
      "Aí vêm junto a enfermagem, os remédios e os materiais que a pessoa teria internada. Se for só ajuda no dia a dia, como cuidador ou visita, vale o que está no contrato ou o que for combinado com o plano.",
    fonte: { nome: "STJ, REsp 2.017.759", onde: "Terceira Turma, 2023", url: `${NOTICIAS_STJ}/2023/15032023-Plano-de-saude-deve-custear-insumos-indispensaveis-na-internacao-domiciliar.aspx` },
    outraFonte: rn("art. 13"),
  },
  "plastica-pos-bariatrica": {
    id: "plastica-pos-bariatrica",
    tipo: "direito",
    carimbo: "É SEU DIREITO, SE FOR REPARADORA",
    titulo: "Plástica reparadora depois da bariátrica",
    texto:
      "O STJ decidiu em 2023 que o plano tem que cobrir a plástica reparadora ou funcional que o médico indica depois da bariátrica, porque ela faz parte do tratamento da obesidade. Vale mesmo para a cirurgia que não está na lista da ANS.",
    depois: "Se o plano achar que é só estética, ele pode chamar uma junta médica para decidir, e quem paga a junta é ele.",
    fonte: {
      nome: "STJ, Tema 1.069",
      onde: "julgado em setembro de 2023",
      url: `${NOTICIAS_STJ}/2023/21092023-Segunda-Secao-fixa-teses-sobre-obrigacao-de-plano-de-saude-custear-cirurgia-plastica-apos-bariatrica.aspx`,
    },
  },
  urgencia: {
    id: "urgencia",
    tipo: "direito",
    titulo: "Atendimento de urgência",
    texto:
      "O plano tem que cobrir urgência e emergência: risco de vida ou de dano que não volta atrás, acidente e complicação na gravidez. Nesses casos a carência é de no máximo 24 horas depois de contratar.",
    fonte: lei("art. 35-C e art. 12, inciso V, alínea c"),
  },
  internacao: {
    id: "internacao",
    tipo: "direito",
    titulo: "Internação e UTI",
    texto:
      "Plano com internação não pode limitar os dias, o valor nem quantas vezes a pessoa fica internada, nem na UTI. Quem decide a hora de sair é o médico. Vale para qualquer doença, inclusive transtorno mental e dependência de álcool ou drogas.",
    fonte: lei("art. 10 e art. 12, inciso II, alíneas a e b"),
  },
  doencas: {
    id: "doencas",
    tipo: "direito",
    titulo: "Toda doença entra",
    texto:
      "O plano não pode recusar uma doença: a lei manda cobrir todas as que a Organização Mundial da Saúde lista. O que ela limita é cada exame, consulta e tratamento, e é isso que a lista da ANS diz.",
    fonte: lei("art. 10"),
  },
};

interface Gatilho {
  quando: string[];
  norma: Norma;
  /** false: a pergunta tem dois lados, e a norma só entra como aviso */
  certeza: boolean;
  /** palavras que tiram a pergunta desta norma: a lei exclui remédio em casa, menos o de câncer */
  menos: string[];
  junto?: boolean;
}

const lista = (certeza: boolean, id: string, frases: string, menos = ""): Gatilho[] =>
  frases.split("|").map((f) => ({ quando: termos(f), norma: NORMAS[id]!, certeza, menos: termos(menos) }));

const GATILHOS: Gatilho[] = [
  ...lista(true, "bomba-de-insulina", "bomba de insulina|bomba de infusao de insulina|bomba insulina|bomba para diabetes|bomba de infusao continua de insulina|sistema de infusao continua de insulina|bombinha de insulina"),
  ...lista(true, "home-care", "home care|homecare|internacao domiciliar|internacao em casa|internado em casa|internar em casa|enfermeira em casa|enfermeiro em casa|enfermagem em casa|enfermagem domiciliar|enfermeira 24 horas"),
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
  ...lista(true, "massagem", "massagem|massagem relaxante|massoterapia|massagista|shiatsu"),
  ...lista(true, "importado", "remedio importado|medicamento importado|canabidiol|cannabis|cbd|oleo de cannabis|maconha medicinal"),
  ...lista(
    true,
    "protese",
    "oculos|oculos de grau|lente de contato|lentes de contato|aparelho auditivo|aparelho de surdez|aparelho de ouvido|cadeira de rodas|cadeira de roda|muleta|muletas|andador|bengala|bota ortopedica|palmilha|palmilhas|colete ortopedico|ortese|ortese craniana|capacetinho|" +
      "capacete para bebe|cpap|aluguel de cpap|aparelho de apneia|cama hospitalar|fralda|fraldas|fralda geriatrica|meia de compressao|meias de compressao|tipoia|cinta|protese de perna|protese de braco|perna mecanica|aparelho de pressao|nebulizador|concentrador de oxigenio|cilindro de oxigenio|oxigenio em casa|oxigenoterapia domiciliar",
  ),
  ...lista(
    true,
    "internacao",
    "internacao|internacao hospitalar|internacao em hospital|ficar internado|dias de internacao|limite de internacao|limite de dias de internacao|uti|leito de uti|vaga na uti|internacao na uti|internacao em uti|internacao psiquiatrica|" +
      "internacao para dependente quimico|internacao para dependencia quimica|internacao para alcoolatra|internacao por drogas|clinica de recuperacao|clinica de reabilitacao para drogas|clinica para dependente quimico|clinica para dependentes",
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

const BARIATRICA = /\b(bariatric\w*|gastroplastia|(reducao|reduzi\w*|diminui\w*) (de |do |o )?estomago)\b/;
const EMAGRECEU = /\b(emagrec\w*|perd\w+ (de )?(muito )?peso|perdi \d+ (kg|quilos))\b/;
const PLASTICA =
  /\b(pele|plastica|reparadora|abdominoplastia|mamoplastia|mastopexia|dermolipectomia|braquioplastia|cruroplastia|torsoplastia|levantar|flacid\w*|sobr(a|as|ou)|peitos?|mamas?|seios?|silicone|bracos?|coxas?|barriga|gluteos?|bumbum)\b/;

/** "Levantar o peito depois da bariátrica": as palavras vêm em qualquer ordem, então aqui não serve lista de frases. */
export function plasticaPosBariatrica(pergunta: string): Acionada | undefined {
  const t = semAcento(pergunta);
  if (!PLASTICA.test(t)) return undefined;
  const norma = NORMAS["plastica-pos-bariatrica"]!;
  if (BARIATRICA.test(t)) return { norma, certeza: true, junto: true, quando: [] };
  // quem emagreceu sem cirurgia não está na decisão, mas quase sempre é disso que se fala
  return EMAGRECEU.test(t) ? { norma, certeza: false, junto: false, quando: [] } : undefined;
}

export interface Acionada {
  norma: Norma;
  certeza: boolean;
  /** vai junto da resposta da lista, sem mudar o carimbo */
  junto?: boolean;
  quando: string[];
}

/** A norma que a pergunta aciona e o quanto dela o gatilho explica (0 a 1). */
export function normaDaPergunta(termosDaPergunta: string[]): Acionada | undefined {
  for (const g of GATILHOS) {
    const n = g.quando.length;
    if (!n || g.menos.some((t) => termosDaPergunta.includes(t))) continue;
    for (let i = 0; i + n <= termosDaPergunta.length; i++) {
      if (g.quando.every((t, j) => termosDaPergunta[i + j] === t)) return { norma: g.norma, certeza: g.certeza, quando: g.quando, ...(g.junto ? { junto: true } : {}) };
    }
  }
  return undefined;
}
