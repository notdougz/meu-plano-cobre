/**
 * O que a pessoa escreve quando ainda não tem um pedido médico na mão.
 *
 * "Diabetes", "dor nas costas" e "exame de sangue" não são itens da lista: são uma doença, um
 * sintoma e uma família de exames. Comparar palavras sempre acha algum item parecido, e carimbar
 * esse item seria responder com certeza uma coisa que ninguém perguntou. Aqui a resposta é
 * dizer o que falta e mostrar por onde se começa.
 */
import { semAcento } from "./texto.ts";

export type Tipo = "sintoma" | "doenca" | "amplo";

export interface Quadro {
  tipo: Tipo;
  /** ids da lista por onde se costuma começar, na ordem em que aparecem */
  comeco: string[];
}

const CONSULTA = "consulta-medica";
const PSICOLOGO = "sessao-com-psicologo";
const FONO = "sessao-com-fonoaudiologo";
const OCUPACIONAL = "sessao-com-terapeuta-ocupacional";
const FISIO = "consulta-avaliacao-com-fisioterapeuta";
const NUTRICIONISTA = "consulta-com-nutricionista";
const DENTISTA = "consulta-odontologica";
const HEMOGRAMA = "hemograma-completo-inclui-contagem-global-de-leucocitos-contagem-global-de-eritr";
const GLICOSE = "glicose";
const COLESTEROL = "colesterol-total";
const CREATININA = "creatinina";
const TSH = "hormonio-tireoestimulante-tsh";
const URINA = "rotina-de-urina-exame-macroscopico-e-fisico-incluindo-ph-e-densidade-testes-quim";
const ECG = "ecg-convencional";
const ECO = "ecodopplercardiograma-transtoracico";
const ESTEIRA = "teste-ergometrico-inclui-ecg-basal-convencional";
const HOLTER = "holter-de-24-horas-2-ou-mais-canais-analogico-ou-digital";
const MAPA = "monitorizacao-ambulatorial-da-pressao-arterial-mapa-24-horas";
const RAIO_X_TORAX = "radiografia-de-torax";
const BIOPSIA = "puncao-aspirativa-ou-biopsia-orientada-por-imagem";
const ULTRASSOM_ABDOME = "ultrassonografia-de-abdome-total";

/** O que sobra em volta do sintoma sem mudar o que ele é. */
const EM_VOLTA =
  /\b(eu|ele|ela|me|meu|minha|meus|minhas|seu|sua|o|a|os|as|um|uma|uns|umas|de|da|do|das|dos|em|no|na|nos|nas|e|com|que|esta|estou|to|ta|tenho|tem|ter|tive|teve|sinto|sente|sentindo|muit[oa]s?|forte|fraca|leve|constante|cronic[oa]|todo|toda|dia|dias|noite|ha|faz|semanas?|mes|meses|anos?|filh[oa]|mae|pai|marido|esposa|bebe|crianca|idos[oa]|direit[oa]|esquerd[oa]|quando|plano|cobre|cobrir|para|pra|tratar|tratamento|cuidar|alta|baixa|tipo|\d+)\b/g;

const QUADROS: [Tipo, string, string[]][] = [
  // sintomas
  ["sintoma", "(dor|dores)( forte)? (de|no|nos) (dente|dentes)|dente (doendo|inflamado|quebrado)|gengiva (inflamada|sangrando)", [DENTISTA, "consulta-odontologica-de-urgencia"]],
  ["sintoma", "(dor|dores)( forte)? (de|na|no|nos) (cabeca|barriga|estomago|garganta|ouvido|ouvidos|olho|olhos|vista|abdomen|urinar|pele|peito)", [CONSULTA]],
  ["sintoma", "dor|dores|doendo|doi", [CONSULTA, FISIO]],
  ["sintoma", "febre|tosse|gripe|resfriado|garganta inflamada|catarro|nariz entupido|coriza|virose|enjoo|vomito|vomitando|diarreia|prisao de ventre|azia|gases|colica|coceira|alergia na pele|manchas? na pele|mancha", [CONSULTA]],
  ["sintoma", "tontura|vertigem|labirintite|zumbido|formigamento|dormencia|tremor|fraqueza|cansaco|cansada|cansado|inchaco|perna inchada|palpitacao|coracao acelerado|taquicardia", [CONSULTA, ECG, HEMOGRAMA]],
  ["sintoma", "caroco|nodulo|ingua|bolinha", [CONSULTA, "ultrassonografia-de-estruturas-superficiais-ou-partes-moles", BIOPSIA]],
  ["sintoma", "queda de cabelo|cabelo caindo|espinha|acne|suor excessivo", [CONSULTA]],
  ["sintoma", "sangramento|menstruacao atrasada|corrimento|menopausa|sangue nas fezes|sangue na urina", [CONSULTA, HEMOGRAMA]],
  ["sintoma", "quebr(ei|ou)|torc(i|eu)|braco quebrado|perna quebrada|pe torcido|cai|caiu|queda|corte|pancada", [CONSULTA, "radiografia-de-mao-ou-quirodactilo", "aparelhos-gessados-qualquer-tipo-e-localizacao"]],
  ["sintoma", "insonia|nao (consigo|consegue) dormir|ronco|roncando", [CONSULTA, "polissonografia-com-eeg-de-noite-inteira-com-ou-sem-teste-de-cpap-bipap-nasal-in"]],
  ["sintoma", "ansiedade|crise de ansiedade|crise de panico|panico|tristeza|triste|estresse|burnout|angustia", [CONSULTA, PSICOLOGO]],
  // doenças
  ["doenca", "depressao|bipolar|transtorno bipolar|esquizofrenia|toc|tdah|deficit de atencao|anorexia|bulimia", [CONSULTA, PSICOLOGO]],
  ["doenca", "autismo|autista|tea|espectro autista|sindrome de down|paralisia cerebral", [CONSULTA, PSICOLOGO, FONO, OCUPACIONAL]],
  ["doenca", "diabetes|diabetic[oa]|pre diabetes|acucar alto", [CONSULTA, GLICOSE, "hemoglobina-glicosilada", NUTRICIONISTA]],
  ["doenca", "pressao (muito )?(alta|baixa)|hipertensao|hipertens[oa]|colesterol|triglicerides|problema de coracao|coracao|arritmia|insuficiencia cardiaca|cardiopatia", [CONSULTA, ECG, ECO, MAPA]],
  ["doenca", "cancer|tumor|neoplasia|leucemia|linfoma|melanoma|carcinoma|metastase", [CONSULTA, BIOPSIA, "quimioterapia-sistemica", "terapia-antineoplasica-oral-para-tratamento-do-cancer"]],
  ["amplo", "gravidez|gravida|gestacao|gestante|gravidez de risco", [CONSULTA, "ultrassonografia-obstetrica-convencionalcom-ou-sem-doppler-colorido", "parto-por-via-vaginal", "parto-cesariano"]],
  ["doenca", "asma|bronquite|dpoc|enfisema|pneumonia|tuberculose|rinite", [CONSULTA, RAIO_X_TORAX, "prova-de-funcao-pulmonar-completa-ou-espirometria"]],
  ["doenca", "artrose|artrite|reumatismo|fibromialgia|lupus|gota|osteoporose|bursite|tendinite", [CONSULTA, FISIO]],
  ["doenca", "alzheimer|parkinson|demencia|esclerose multipla|epilepsia|enxaqueca|avc|derrame|infarto", [CONSULTA, "ressonancia-magnetica-de-cranio-encefalo", FISIO]],
  ["doenca", "gastrite|refluxo|ulcera|gordura no figado|cirrose|hepatite|doenca de crohn|crohn|retocolite", [CONSULTA, "endoscopia-digestiva-alta", ULTRASSOM_ABDOME]],
  ["doenca", "hipotireoidismo|hipertireoidismo|tireoide|obesidade|obes[oa]|anemia", [CONSULTA, TSH, HEMOGRAMA]],
  ["doenca", "endometriose|ovario policistico|sop|candidiase|infeccao urinaria|cistite|infeccao", [CONSULTA, "ultrassonografia-transvaginal-inclui-abdome-inferior-feminino", URINA]],
  ["doenca", "insuficiencia renal|problema (no|nos) (rim|rins)", [CONSULTA, CREATININA, "hemodialise-cronica"]],
  ["doenca", "psoriase|vitiligo|dermatite|eczema|herpes|herpes zoster", [CONSULTA]],
  // pedidos que são uma família inteira
  ["amplo", "exames?( de)? sangue|exames? laboratoriais|exames? de laboratorio|exame", [HEMOGRAMA, GLICOSE, COLESTEROL, CREATININA, TSH]],
  ["amplo", "check ?up|exames? de rotina|exames? gerais|exames", [CONSULTA, HEMOGRAMA, GLICOSE, COLESTEROL, URINA]],
  ["amplo", "exames? do coracao", [ECG, ECO, ESTEIRA, HOLTER]],
  ["amplo", "cirurgias?|operacao|operar|tratamento|procedimento", [CONSULTA]],
  ["amplo", "consultas?|medico|especialista", [CONSULTA, DENTISTA, PSICOLOGO, NUTRICIONISTA, FISIO]],
  ["amplo", "injec(ao|oes)|soro|soro na veia|medicamento na veia|remedio na veia", ["terapia-medicamentosa-injetavel-ambulatorial", "pulsoterapia", "aplicacao-de-hipossensibilizante"]],
  ["amplo", "partos?", ["parto-por-via-vaginal", "parto-cesariano"]],
  ["amplo", "proteses?", ["artroplastia-total-de-joelho-com-implantes-tratamento-cirurgico", "artroplastia-tratamento-cirurgico", "85400408"]],
  ["amplo", "aparelhos?", ["87000199", "aparelhos-gessados-qualquer-tipo-e-localizacao"]],
  ["amplo", "(mudanca|cirurgia de mudanca|troca|redesignacao|readequacao) (de )?(sexo|genero)|redesignacao sexual|transgenitalizacao", ["neovagina-colon-delgado-tubo-de-pele", "neofaloplastia-com-ou-sem-reconstrucao-uretral"]],
  ["amplo", "(cirurgia|operar|operacao) (do |de |no )?coracao", ["revascularizacao-do-miocardio", "troca-valvar", "implante-de-stent-coronario-com-ou-sem-angioplastia-por-balao-concomitante", "implante-de-marca-passo-bicameral-gerador-eletrodos-atrial-e-ventricular"]],
];

/** Onde dói ou onde é a doença. Com sintoma e doença, dizer o lugar não vira pedido. */
const CORPO =
  /\b(cabeca|cabelo|olhos?|vista|ouvidos?|nariz|boca|dentes?|garganta|pescoco|nuca|ombros?|bracos?|cotovelos?|punhos?|maos?|dedos?|peito|seios?|mamas?|costas?|coluna|lombar|barriga|estomago|abdomen|virilha|quadril|pernas?|coxas?|joelhos?|tornozelos?|pes?|calcanhar|pele|corpo|juntas?|articulac\w+|musculos?|nervo|ciatico|utero|ovarios?|colo|prostata|bexiga|rins?|figado|pulmao|pulmoes|intestino|pancreas|cerebro|tireoide|ossos?|coracao|menstrual|menstruacao|gestacional|infantil|emocional|tipo)\b/g;

const REGRAS = QUADROS.map(([tipo, frases, comeco]) => ({ tipo, comeco, frase: new RegExp(`\\b(${frases})\\b`, "g") }));

/** Só responde quando a pergunta inteira é o sintoma, a doença ou a família. Com um pedido no meio, quem responde é a lista. */
export function quadroDaPergunta(pergunta: string): Quadro | undefined {
  const t = (semAcento(pergunta).match(/[a-z0-9]+/g) ?? []).join(" ");
  for (const { tipo, comeco, frase } of REGRAS) {
    const semFrase = t.replace(frase, " ");
    if (semFrase === t) continue;
    const semLugar = tipo === "amplo" ? semFrase : semFrase.replace(CORPO, " ");
    if (!semLugar.replace(EM_VOLTA, " ").trim()) return { tipo, comeco };
  }
  return undefined;
}
