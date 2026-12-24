/**
 * A resposta em uma frase que qualquer um entende: sim, não ou depende.
 *
 * O carimbo e o texto oficial continuam vindo do servidor. Aqui só se escolhe o jeito de dizer. Regra
 * desta frase: ela nunca pode ser mais otimista que o carimbo. Se existe uma condição, a condição vem
 * junto do "sim".
 */
import type { ItemPublico, RespostaPublica } from "../src/resposta.ts";
import { emIngles } from "./idioma.ts";

type Par = readonly [pt: string, en: string];
export interface Frase {
  /** o sim ou o não */
  forte: string;
  /** o resto da frase */
  resto: string;
  /** em quantos dias o atendimento tem que acontecer */
  prazo: string;
}

const dia = (iso: string) => iso.split("-").reverse().join("/");

/** O que o plano precisa ter. Vazio quando serve para o plano de saúde comum, com consulta e internação. */
function precisaTer({ planos }: ItemPublico): Par | undefined {
  const tem = (p: ItemPublico["planos"][number]) => planos.includes(p);
  if (!planos.length || (tem("ambulatorial") && tem("hospitalar"))) return undefined;
  if (tem("ambulatorial")) return ["consultas e exames", "visits and exams"];
  if (tem("hospitalar")) return ["internação", "hospital stays"];
  return tem("hospitalar-com-parto") ? ["parto", "childbirth"] : ["dentista", "dental care"];
}

const ENTRA_POR_JUSTICA: Par = ["Está fora da lista, mas a Justiça manda pagar em alguns casos.", "It is not on the list, but the courts order plans to pay in some cases."];

function doItem(item: ItemPublico): [Par, Par] {
  if (item.situacao === "fora") return [["Em geral, não.", "Usually not."], ENTRA_POR_JUSTICA];
  if (item.situacao === "ainda-nao-vale") return [["Ainda não.", "Not yet."], [`Entra na lista em ${dia(item.valeDesde!)}.`, `It joins the list on ${item.valeDesde}.`]];
  const ter = precisaTer(item);
  if (item.situacao === "com-regra") {
    return [
      ["Depende.", "It depends."],
      [`O plano${ter ? ` com ${ter[0]}` : ""} tem que pagar se você se encaixa na regra da ANS.`, `A plan${ter ? ` with ${ter[1]}` : ""} has to pay if you meet the official rule.`],
    ];
  }
  const pedido: Par = ter?.[0] === "dentista" ? ["com\u00a0pedido do\u00a0dentista", "with\u00a0a\u00a0dentist’s\u00a0order"] : ["com\u00a0pedido\u00a0médico", "with\u00a0a\u00a0doctor’s\u00a0order"];
  if (!ter) return [["Sim.", "Yes."], [`O plano tem que\u00a0pagar, ${pedido[0]}.`, `The plan has to\u00a0pay, ${pedido[1]}.`]];
  return [[`Sim, se o plano tem ${ter[0]}.`, `Yes, if the plan includes ${ter[1]}.`], [`Aí ele tem que pagar, ${pedido[0]}.`, `Then it has to pay, ${pedido[1]}.`]];
}

/** Quando quem responde é a lei ou a Justiça. */
const DA_NORMA: Record<string, [Par, Par]> = {
  estetica: [["Não, se for só estética.", "Not if it is only cosmetic."], ["Se for para recuperar uma função do corpo, a resposta pode mudar.", "If it restores a function of the body, the answer can change."]],
  emagrecimento: [["Não, se for por estética.", "Not if it is cosmetic."], ["A lei deixa o plano não pagar.", "The law lets the plan refuse."]],
  reproducao: [["Não.", "No."], ["A lei deixa o plano não pagar inseminação nem fertilização.", "The law lets the plan refuse insemination and fertility treatment."]],
  remedio: [["Não, se é para usar em casa.", "Not if it is for home use."], ["Remédio contra o câncer e remédio dado na internação são exceções.", "Cancer medicine and medicine given in hospital are exceptions."]],
  importado: [["Em geral, não.", "Usually not."], ["A lei deixa de fora remédio sem registro na Anvisa e remédio de usar em casa.", "The law leaves out medicine not registered in Brazil and medicine for home use."]],
  protese: [["Em geral, não.", "Usually not."], ["Só entra o que é colocado no corpo durante uma cirurgia.", "Only what is placed in the body during surgery is covered."]],
  vacina: [["Em geral, não.", "Usually not."], ["Nenhuma vacina está na lista obrigatória.", "No vaccine is on the mandatory list."]],
  massagem: [["Não.", "No."], ["Massagem está fora da lista. Fisioterapia está nela, com pedido médico.", "Massage is not on the list. Physical therapy is, with a doctor’s order."]],
  acompanhante: [["Sim, se o plano tem internação.", "Yes, if the plan includes hospital stays."], ["Vale para menos de 18 anos, 60 ou mais, pessoa com deficiência e parto.", "It covers patients under 18, 60 or older, with a disability, or in childbirth."]],
  anestesia: [["Sim, se o procedimento é coberto.", "Yes, if the procedure is covered."], ["A anestesia e a equipe entram junto.", "Anesthesia and the team come with it."]],
  "bomba-de-insulina": [["Depende.", "It depends."], ENTRA_POR_JUSTICA],
  "home-care": [["Depende.", "It depends."], ["A Justiça manda pagar quando ele substitui o hospital, com condições.", "The courts order plans to pay when it replaces the hospital, with conditions."]],
  "plastica-pos-bariatrica": [["Sim, se for reparadora.", "Yes, if it is reconstructive."], ["A Justiça manda o plano pagar. Só por estética, não.", "The courts order the plan to pay. Not if it is only cosmetic."]],
  internacao: [["Sim, se o plano tem internação.", "Yes, if the plan includes hospital stays."], ["E ele não pode limitar os dias, nem na UTI.", "And it cannot limit the days, not even in intensive care."]],
  urgencia: [["E o plano?", "And the plan?"], ["Tem que cobrir a urgência. A espera de quem acabou de contratar é de no máximo 24 horas.", "It has to cover emergencies. New members wait 24 hours at most."]],
};

/** A pergunta tem dois lados: "botox" está na lista para espasmo e fora para ruga. */
const AVISO: Record<string, Par> = {
  estetica: [" Só por estética, ele não paga.", " It does not pay for cosmetic reasons."],
  remedio: [" Remédio para usar em casa, ele não paga.", " It does not pay for medicine to use at home."],
  "plastica-pos-bariatrica": [" Se a perda de peso veio da bariátrica, a Justiça manda pagar a plástica reparadora.", " If the weight loss came from bariatric surgery, the courts order it to pay for reconstructive surgery."],
};

function deEscolha(r: RespostaPublica): [Par, Par] {
  if (r.carimbo === "FALTA O PEDIDO") {
    return [
      ["Falta o pedido do médico.", "The doctor’s order is missing."],
      r.norma?.id === "doencas"
        ? ["Isso é uma doença. Escreva o exame ou o tratamento, ou comece por aqui:", "This is a disease. Type the exam or the treatment, or start here:"]
        : ["Isso é um sintoma. Comece pela consulta, que o plano tem que pagar:", "This is a symptom. Start with a visit, which the plan has to cover:"],
    ];
  }
  const qual: Par = r.itens.length > 1 ? ["Qual destes está no pedido do médico?", "Which of these is on the doctor’s order?"] : ["É este que está no pedido do médico?", "Is this the one on the doctor’s order?"];
  if (r.carimbo.startsWith("NA LISTA")) return [["Está na lista.", "It is on the list."], qual];
  if (r.itens.every((i) => i.situacao === "fora")) return [["Em geral, não.", "Usually not."], ["Nenhum destes está na lista. Qual é o seu?", "None of these is on the list. Which one is yours?"]];
  const aviso = AVISO[r.norma?.id ?? ""] ?? ["", ""];
  return [["Depende de qual é.", "It depends on which one."], [`${qual[0]}${aviso[0]}`, `${qual[1]}${aviso[1]}`]];
}

export function fraseCurta(r: RespostaPublica, ingles = emIngles): Frase {
  const [item] = r.itens;
  const [forte, resto]: [Par, Par] =
    r.certeza === "norma" || r.certeza === "urgencia"
      ? (DA_NORMA[r.norma!.id] ?? [[`${r.norma!.titulo}.`, `${r.norma!.titulo}.`], [r.norma!.texto, r.norma!.texto]])
      : r.certeza === "escolha"
        ? deEscolha(r)
        : r.certeza === "carimbo" && item
          ? doItem(item)
          : [["Não achei.", "Not found."], ["Isso não quer dizer que está fora. Tente o nome escrito no pedido do médico.", "That does not mean it is not covered. Try the name written on the doctor’s order."]];
  const n = ingles ? 1 : 0;
  const temPrazo = r.certeza === "carimbo" && item?.prazo && (item.situacao === "na-lista" || item.situacao === "com-regra");
  return {
    forte: forte[n],
    resto: resto[n],
    prazo: temPrazo ? (ingles ? `Deadline to get it done: ${item.prazo!.dias} business days.` : `Prazo para fazer: até ${item.prazo!.dias} dias úteis.`) : "",
  };
}
