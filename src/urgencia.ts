/**
 * Antes de falar de plano: tem alguém passando mal?
 *
 * "Dor no peito" parece um exame para quem só compara palavras (a troponina, que mede infarto,
 * chegou a sair carimbada). Quem escreve isso pode estar precisando de uma ambulância, então a
 * resposta começa pelo telefone. Os casos do SAMU seguem a página "Quando chamar" do Ministério
 * da Saúde; sofrimento emocional leva ao CVV.
 */
import { semAcento } from "./texto.ts";

export interface Telefone {
  numero: string;
  nome: string;
  quando: string;
}

export interface Urgencia {
  id: "samu" | "parto" | "cvv" | "tentativa";
  carimbo: string;
  titulo: string;
  texto: string;
  telefones: Telefone[];
  fonte: { nome: string; url: string };
}

const SAMU: Telefone = { numero: "192", nome: "SAMU", quando: "de graça, 24 horas" };
const CVV: Telefone = { numero: "188", nome: "CVV", quando: "de graça, 24 horas, com sigilo" };
const FONTE_SAMU = { nome: "Ministério da Saúde, quando chamar o SAMU", url: "https://www.gov.br/saude/pt-br/composicao/saes/samu-192" };
const FONTE_CVV = { nome: "Ministério da Saúde, prevenção do suicídio", url: "https://www.gov.br/saude/pt-br/assuntos/saude-de-a-a-z/s/suicidio-prevencao" };

const AVISOS: Record<Urgencia["id"], Urgencia> = {
  samu: {
    id: "samu",
    carimbo: "LIGUE 192, SAMU",
    titulo: "Se está acontecendo agora, ligue 192",
    texto: "Pode ser grave. Ligue para o SAMU ou vá ao pronto-socorro mais perto. O plano fica para depois.",
    telefones: [SAMU],
    fonte: FONTE_SAMU,
  },
  parto: {
    id: "parto",
    carimbo: "VÁ À MATERNIDADE",
    titulo: "Se está acontecendo agora, vá à maternidade",
    texto: "Se tem sangramento, dor muito forte ou o bebê já está nascendo, ligue para o SAMU. O plano fica para depois.",
    telefones: [SAMU],
    fonte: FONTE_SAMU,
  },
  cvv: {
    id: "cvv",
    carimbo: "LIGUE 188, CVV",
    titulo: "Você não precisa passar por isso sem ninguém",
    texto:
      "Dá para conversar agora com alguém do CVV, por telefone, sem dizer seu nome. Se houver risco neste momento, ligue 192 ou vá ao pronto-socorro.",
    telefones: [CVV, SAMU],
    fonte: FONTE_CVV,
  },
  tentativa: {
    id: "tentativa",
    carimbo: "LIGUE 192, SAMU",
    titulo: "Ligue 192 agora",
    texto: "Isso é uma emergência. Ligue para o SAMU e não deixe a pessoa sem companhia. Depois, o CVV atende quem precisa conversar, no 188.",
    telefones: [SAMU, CVV],
    fonte: FONTE_CVV,
  },
};

const junta = (...partes: string[]) => new RegExp(`\\b(${partes.join("|")})\\b`);

const TENTATIVA = junta(
  "tent(ou|ei|ativa de|aram) (se |me |a )?(matar|suicid\\w*)",
  "(tom(ou|ei)|engoli\\w*) (muit[oa]s|varios|um monte de|uma caixa de|todos os) (remedios?|comprimidos?)",
  "overdose",
);

const EMOCIONAL = junta(
  "suicid\\w*",
  "(me|se) (matar|matando|cortar|cortando|mutil\\w*)",
  "automutila\\w*",
  "(quer|queria|quero|querendo|vontade de|pensando em|penso em) (morrer|sumir do mundo)",
  "(pensamentos?|ideias?|ideacao) (de|em|na|sobre) (a )?(morte|morrer)",
  "nao (quero|quer|queria|aguento) (mais )?viver",
  "nao aguento mais( nada| tudo| a vida| essa vida| isso tudo)?$",
  "(tirar|acabar com|dar fim n?a) (a )?(minha|propria|sua) (propria )?vida",
  "acabar com tudo",
  "^(morte|morrer)$",
  "desist(ir|i|indo) (de viver|da vida)",
);

const PARTO = junta("bolsa (estourou|rompeu|rompida|vazando)", "estourou a bolsa", "(entrei|entrou|estou|esta|em) (em )?trabalho de parto", "contracoes", "(bebe|nenem) (esta |ta )?nascendo", "sangrando gravida", "gravida (e )?sangrando", "sangramento na gravidez");

const GRAVE = junta(
  // coração, respiração, cérebro
  "(dor|dores|aperto|pressao|pontada|queimacao)( \\w+)? no peito",
  "peito (doendo|apertado|dolorido)",
  "infart\\w*|enfart\\w*|enfarte|ataque cardiaco|parada cardiaca|parada respiratoria",
  "falta de ar|sem ar|sem respirar|sem folego|nao (consigo|consegue|ta conseguindo|esta conseguindo|estou conseguindo) respirar|dificuldade (de|em|para|pra) respirar|parou de respirar|nao respira|nao ta respirando|nao esta respirando",
  "engasg\\w*|sufoc\\w*|asfixia\\w*",
  "avc|derrame(?! pleural| articular| no joelho| pericardico| ocular)|boca torta|rosto torto|fala enrolada|fala embolada|(lado|braco) (do corpo )?(dormente|paralisado) de repente",
  "desmai\\w*|inconsciente|perd(eu|i) (a )?consciencia|nao (acorda|responde|reage)",
  "convuls\\w*|ataque epiletico|ataque epileptico|crise epileptica|crise convulsiva",
  "pior dor de cabeca|dor de cabeca (subita|de repente)",
  // sangue
  "hemorragia",
  "sangr(amento|ando|ar|a) (\\w+ )?(forte|muito|intenso|demais|sem parar|grande)|sangramento que nao para|nao para de sangrar|muito sangue|perdendo sangue|(vomit|cusp|toss)\\w+ (\\w+ )?sangue",
  // acidente, veneno, bicho
  "envenen\\w*|intoxica(do|da|cao)|(engoli|engoliu|tomou|bebeu|comeu) (\\w+ )?(pilha|bateria|veneno|agua sanitaria|soda|desinfetante|chumbinho|detergente|querosene|moeda|osso|espinha|brinquedo|ima|negocio|objeto)",
  "(me|se) queim(ei|ou)|queimadura (grave|forte|de terceiro grau|no rosto)|(levou|levei|tomou|tomei)( um)? choque|choque eletrico|afog\\w*",
  "atropel\\w*|acidente (de|com) (\\w+ )?(carro|moto|bicicleta|transito|trabalho)|bati (o|de) (carro|moto)|(bati|bateu|batida na|pancada na) (a )?cabeca|baleado|baleada|(levou|levei)( um)? tiro|facada|esfaque\\w*",
  "(picada|mordida|picado|picada|mordido) (de|por) (\\w+ )?(cobra|escorpiao|aranha|abelhas?|jararaca|cascavel)",
  "reacao alergica (grave|forte)|alergia forte agora|anafila\\w*|choque anafilatico|garganta (fechando|fechou)|lingua (inchada|inchando)",
  "(bebe|crianca|filh[oa]) (\\w+ )?(rox[oa]|azulad[oa]|molinh[oa]|nao reage)",
);

/** "Fisioterapia depois do AVC" fala do que já passou. */
const JA_PASSOU = junta("depois d[oea]s?|apos|pos|sequelas?|recupera\\w*|reabilita\\w*|ha \\d+ (anos?|meses)|ano passado|ja tive|historico|prevenir|prevencao|risco de");

/** Quem fala de exame, consulta ou cirurgia pergunta de plano, mesmo com sintoma no meio. */
const PEDIDO = junta(
  "exames?|cirurgias?|operar|operacao|consultas?|testes?|tratamentos?|sessao|sessoes|internacao|internar|uti|ambulancia|remocao|transplante|cateterismo|stent|marcapasso|ponte de safena|holter|mapa|eco\\w*|eletro\\w*|" +
    "ressonancia|tomografia|raio x|ultrassom|terapia|fisio\\w*|fono\\w*|psico\\w*|psiquiatra|remedios?|curativo|soro|sutura|retirada|tirar|troponina|\\w+(ectomia|grafia|scopia|plastia|metria|tomia|terapia|grama|centese|rrafia)|\\w+logista",
);

/** Da mais séria para a menos: a primeira que bater é a que fala. */
const CASOS: [Urgencia["id"], RegExp][] = [
  ["tentativa", TENTATIVA],
  ["cvv", EMOCIONAL],
  ["parto", PARTO],
  ["samu", GRAVE],
];

/** O aviso que vem antes da resposta, e se a pergunta é só isso ou também pede alguma coisa ao plano. */
export function urgenciaDaPergunta(pergunta: string): { urgencia: Urgencia; so: boolean } | undefined {
  const t = (semAcento(pergunta).match(/[a-z0-9]+/g) ?? []).join(" ");
  const caso = CASOS.find(([id, sinais]) => sinais.test(t) && !(id === "samu" && JA_PASSOU.test(t)));
  if (!caso) return undefined;
  return { urgencia: AVISOS[caso[0]], so: !PEDIDO.test(t.replace(caso[1], " ")) };
}
