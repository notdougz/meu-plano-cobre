/** O texto que a pessoa copia e manda ao plano. Só diz o que está na norma. */
import type { ItemPublico } from "../src/resposta.ts";

export function carta(item: ItemPublico): string {
  const codigos = item.codigos.slice(0, 4).map((c) => c.codigo).join(", ");
  const regra = item.regra
    ? `A cobertura segue a Diretriz de Utilização nº ${item.regra.numero} (Anexo II da mesma norma, página ${item.regra.pagina}). O pedido do meu médico explica por que eu me encaixo nela.`
    : "Para ele, a ANS não criou diretriz de utilização.";
  const prazo = item.prazo ? `\n\nPelos prazos máximos da ANS, o atendimento precisa acontecer em até ${item.prazo.dias} dias úteis, contados deste pedido.` : "";
  return [
    "Olá,",
    `Peço a autorização do procedimento "${item.oficial ?? item.nome}"${codigos ? ` (código TUSS ${codigos})` : ""}, conforme o pedido médico em anexo.`,
    `Ele está no Rol de Procedimentos da ANS (RN 465/2021, Anexo I), que é a lista de cobertura obrigatória. ${regra}`,
    `Se a resposta for não, peço a negativa por escrito, com o motivo, como manda a RN 623/2024 da ANS. O prazo dela para dizer sim ou não é: na hora em caso de urgência, até 10 dias úteis para alta complexidade ou internação marcada, e até 5 dias úteis para os demais casos.${prazo}`,
    "Aguardo o número do protocolo deste pedido.",
    "Obrigado.",
  ].join("\n\n");
}
