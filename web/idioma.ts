/** O idioma da página é o que o servidor escreveu no <html>. As respostas da lista saem sempre em português, que é o texto oficial. */
export const emIngles = document.documentElement.lang === "en";
export const LINGUA = emIngles ? "en" : "pt-BR";
export const t = <T>(pt: T, en: T): T => (emIngles ? en : pt);

/** O que cada carimbo quer dizer, para quem não lê português. */
const CARIMBOS: Record<string, string> = {
  "NA LISTA": "On the list. The plan has to cover it.",
  "NA LISTA, COM REGRA": "On the list, with a rule. The plan has to cover it when the patient meets the rule.",
  "NA LISTA, ESCOLHA QUAL": "On the list. This name fits more than one procedure, so pick the one on the doctor's order.",
  "AINDA NÃO VALE": "Coming to the list, but not in force yet.",
  "NÃO NESTE PLANO": "On the list, but not for the type of plan you ticked.",
  "FORA DA LISTA": "Not on the list. The plan usually does not have to pay, but the courts have set exceptions.",
  "FORA POR LEI": "Brazilian law lets health plans leave this out.",
  "É SEU DIREITO": "This is your right.",
  "É SEU DIREITO, SE FOR REPARADORA": "This is your right, as long as the surgery is reconstructive.",
  "DEPENDE DO CASO": "It depends. This is not on the list, but the courts have said when the plan has to cover it.",
  "ESCOLHA QUAL": "This name fits more than one procedure. Pick the one on the doctor's order.",
  "FALTA O PEDIDO": "This is a symptom or a disease, and the list is made of visits, exams and treatments. Start with one of these.",
  "NÃO ACHEI": "Not found. That does not mean it is not covered.",
};
export const carimboEmIngles = (carimbo: string): string => CARIMBOS[carimbo] ?? "";

/** O aviso de urgência é o único texto da resposta que sai traduzido inteiro: ninguém pode ter que adivinhar. */
export const URGENCIA_EM_INGLES: Record<string, { titulo: string; texto: string }> = {
  samu: { titulo: "If this is happening now, call 192", texto: "It can be serious. In Brazil, call SAMU, the public ambulance service, or go to the nearest emergency room. The plan can wait." },
  parto: { titulo: "If this is happening now, go to the maternity hospital", texto: "If there is bleeding, very strong pain or the baby is already coming, call SAMU, the public ambulance service in Brazil. The plan can wait." },
  cvv: { titulo: "You do not have to go through this alone", texto: "In Brazil you can talk to someone at CVV right now, by phone, without giving your name. If you are in danger at this moment, call 192 or go to an emergency room." },
  tentativa: { titulo: "Call 192 now", texto: "This is an emergency. In Brazil, call SAMU, the public ambulance service, and do not leave the person alone. Later, CVV is there to listen, at 188." },
};
