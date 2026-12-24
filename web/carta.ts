/** O texto que a pessoa copia e manda ao plano. Só diz o que está na norma. */
import type { ItemPublico } from "../src/resposta.ts";

export function carta(item: ItemPublico): string {
  const codigos = item.codigos.slice(0, 4).map((c) => c.codigo);
  const codigo = codigos.length ? ` (código${codigos.length > 1 ? "s" : ""} TUSS ${codigos.join(", ")})` : "";
  const regra = item.regra
    ? `A cobertura segue a Diretriz de Utilização nº ${item.regra.numero} (Anexo II da mesma norma, página ${item.regra.pagina}), e o pedido médico explica por que o meu caso se encaixa nela.`
    : "Para ele, a ANS não criou condição extra.";
  // RN 623/2024: 10 dias úteis para alta complexidade e internação marcada, 5 para o resto
  const demorado = item.prazo?.dias === 21;
  return [
    "Olá,",
    `Peço a autorização de "${item.nome}"${codigo}, conforme o pedido médico em anexo.`,
    `O procedimento está no Rol da ANS (RN 465/2021, Anexo I), que é a lista de cobertura obrigatória. ${regra}`,
    `Pela RN 623/2024 da ANS, a resposta precisa sair em até ${demorado ? "10" : "5"} dias úteis, ou na hora se for urgência. Se for não, peço a negativa por escrito, com o motivo.${
      item.prazo ? ` E o atendimento precisa acontecer em até ${item.prazo.dias} dias úteis, contados deste pedido (prazos máximos de atendimento da ANS).` : ""
    }`,
    "Aguardo o número do protocolo. Agradeço a atenção.",
  ].join("\n\n");
}
