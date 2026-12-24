/** O texto que a pessoa copia e manda ao plano. Diz a mesma coisa que a página, e só o que está na norma ou na decisão. */
import type { ItemPublico, RespostaPublica } from "../src/resposta.ts";

const PRAZO = "Pela RN 623/2024 da ANS, a resposta precisa sair em até";
const NEGATIVA = "Se for não, peço a negativa por escrito, com o motivo.";
const FECHO = "Aguardo o número do protocolo. Agradeço a atenção.";

/** Só ganha pedido pronto quem tem em que se apoiar: a lista, ou uma decisão com o que é preciso provar. */
export function temCarta(r: RespostaPublica): boolean {
  if (r.certeza === "norma") return r.norma!.tipo === "depende" || r.norma!.id === "plastica-pos-bariatrica";
  const [item] = r.itens;
  if (r.certeza !== "carimbo" || !item) return false;
  // plano errado e item que ainda não vale não têm o que pedir
  return item.situacao === "fora" ? r.norma?.id === "fora-da-lista" : item.noSeuPlano !== false && item.situacao !== "ainda-nao-vale";
}

function pedido(item: ItemPublico): string {
  const codigos = item.codigos.slice(0, 4).map((c) => c.codigo);
  const codigo = codigos.length ? ` (código${codigos.length > 1 ? "s" : ""} TUSS ${codigos.join(", ")})` : "";
  return `Peço a autorização de "${item.nome}"${codigo}, conforme o pedido médico em anexo.`;
}

function daLista(item: ItemPublico): string[] {
  const regra = item.regra
    ? `A cobertura segue a Diretriz de Utilização nº ${item.regra.numero} (Anexo II da mesma norma, página ${item.regra.pagina}), e o pedido médico explica por que o meu caso se encaixa nela.`
    : "Para ele, a ANS não criou condição extra.";
  // RN 623/2024: 10 dias úteis para alta complexidade e internação marcada, 5 para o resto. Quando o atendimento tem
  // que acontecer antes disso, como em exame de laboratório, a resposta sai dentro do prazo dele (art. 12, § 1º)
  const resposta = Math.min(item.prazo?.dias === 21 ? 10 : 5, item.prazo?.dias ?? Infinity);
  return [
    pedido(item),
    `O procedimento está no Rol da ANS (RN 465/2021, Anexo I), que é a lista de cobertura obrigatória. ${regra}`,
    `${PRAZO} ${resposta} dias úteis, ou na hora se for urgência. ${NEGATIVA}${
      item.prazo ? ` E o atendimento precisa acontecer em até ${item.prazo.dias} dias úteis, contados deste pedido (prazos máximos de atendimento da ANS).` : ""
    }`,
  ];
}

const O_QUE_PEDIR: Record<string, string> = {
  "bomba-de-insulina": "a bomba de insulina, com os materiais que ela usa",
  "home-care": "a internação domiciliar (home care), com a enfermagem, os remédios e os materiais",
  "plastica-pos-bariatrica": "a cirurgia plástica reparadora depois da bariátrica: [nome que está no pedido médico]",
};

function daJustica(r: RespostaPublica): string[] {
  const { id, criterios, fonte } = r.norma!;
  const comeco = r.certeza === "norma" ? `Peço a autorização para ${O_QUE_PEDIR[id]}, conforme o pedido médico em anexo.` : pedido(r.itens[0]!);
  const porque = criterios
    ? `Sei que não está no Rol da ANS. Peço a cobertura com base na decisão do ${fonte.nome}, de ${fonte.onde.replace(/^julgad[oa] em /, "")}. O que ela exige, e o que junto para mostrar cada ponto:`
    : `Peço a cobertura com base na decisão do ${fonte.nome}, de ${fonte.onde.replace(/^julgad[oa] em /, "")}: o plano tem que cobrir a plástica reparadora ou funcional indicada pelo médico depois da bariátrica. O laudo em anexo explica por que a minha não é estética.`;
  return [
    comeco,
    criterios ? `${porque}\n${criterios.map((c, i) => `${i + 1}. ${c}: [o que mostra isso]`).join("\n")}` : porque,
    `${PRAZO} 5 dias úteis, 10 se for alta complexidade ou internação marcada, ou na hora se for urgência. ${NEGATIVA}`,
  ];
}

export function carta(r: RespostaPublica): string {
  const [item] = r.itens;
  return ["Olá,", ...(item && item.situacao !== "fora" ? daLista(item) : daJustica(r)), FECHO].join("\n\n");
}
