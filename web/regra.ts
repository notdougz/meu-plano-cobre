/** A regra completa: tudo o que a primeira tela não diz, em português simples, e o texto oficial embaixo. */
import type { PaginaDaDiretriz } from "../src/diretriz.ts";
import type { Fonte, Norma } from "../src/normas.ts";
import type { ItemPublico, RespostaPublica } from "../src/resposta.ts";
import { $, el, link } from "./dom.ts";
import { fraseCurta } from "./frase.ts";
import { carimboEmIngles, emIngles, t } from "./idioma.ts";

const janela = $<HTMLDialogElement>("anexo");
const corpo = $("anexo-corpo");
const oficial = $("anexo-texto");
const LISTA = "https://www.gov.br/ans/pt-br/acesso-a-informacao/participacao-da-sociedade/atualizacao-do-rol-de-procedimentos";
let grupo = 0;
/** quem abre outra regra no meio da carga não vê a anterior chegar */
let aberta = 0;

const PLANOS: Record<string, string> = {
  ambulatorial: t("consultas e exames", "visits and exams"),
  hospitalar: t("internação", "hospital stays"),
  "hospitalar-com-parto": t("internação e parto", "hospital stays and childbirth"),
  odontologico: t("dentista", "dental care"),
};
const PORQUE: Record<string, string> = {
  dentista: "dental care",
  "procedimento de alta complexidade": "high-complexity procedure",
  "internação eletiva": "planned hospital stay",
  "exame de laboratório": "lab test",
  "exame, sessão ou tratamento sem internação": "exam, session or treatment without a hospital stay",
};

/* ---------- o que vale para este pedido ---------- */

/** colecist + ectomia: vesícula, retirar */
function pedacos(item: ItemPublico): HTMLElement[] {
  if (!item.palavras.length) return [];
  const palavras = item.palavras.slice(0, 4).map((p) =>
    el("span", "palavra", ...p.pecas.map((x) => el("span", x.quer ? "peca" : "peca muda", el("b", "", x.pedaco), ...(x.quer ? [el("span", "", x.quer)] : [])))),
  );
  return [el("div", "pedacos", ...palavras)];
}

const emLista = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")}${t(" ou ", " or ")}${xs.at(-1)}` : xs[0]!);
const linha = (rotulo: string, ...valor: (Node | string)[]) => el("div", "", el("dt", "", rotulo), el("dd", "", ...valor));

function codigos(item: ItemPublico): (Node | string)[] {
  const [primeiro, ...outros] = item.codigos;
  if (!primeiro) return [t("não tem", "none")];
  if (!outros.length) return [primeiro.codigo];
  const mais = el("details", "", el("summary", "", t(`e mais ${outros.length}`, `and ${outros.length} more`)), ...outros.map((c) => el("p", "", el("b", "", c.codigo), ` ${c.termo}`)));
  return [primeiro.codigo, mais];
}

function doItem(item: ItemPublico): HTMLElement[] {
  const fora = item.situacao === "fora";
  const planos = item.planos.filter((p) => p !== "referencia").map((p) => PLANOS[p]!);
  const { prazo, carencia, regra } = item;
  const condicao = fora
    ? []
    : [
        linha(
          t("Condição", "Condition"),
          regra
            ? t(`A pessoa precisa se encaixar na regra ${regra.numero} da ANS. O texto dela está logo abaixo.`, `The patient has to meet rule ${regra.numero}. Its text is below.`)
            : t("Só o pedido do médico ou do dentista.", "Only the order from the doctor or dentist."),
          ...(regra && !regra.atual ? [t(" Ela mudou depois deste PDF, então confira com o plano.", " It changed after this PDF, so check with the plan.")] : []),
        ),
      ];
  return [
    el("p", "datilo nome-oficial", item.nome),
    ...pedacos(item),
    el(
      "dl",
      "dados",
      linha(t("Código para o plano", "Code for the plan"), ...codigos(item)),
      ...(planos.length && !fora ? [linha(t("Vale para plano com", "Applies to plans with"), emLista(planos))] : []),
      ...condicao,
      ...(prazo && !fora && !item.valeDesde ? [linha(t("Prazo para fazer", "Deadline to get it done"), t(`Até ${prazo.dias} dias úteis depois do pedido: ${prazo.porque}.`, `${prazo.dias} business days from the request${PORQUE[prazo.porque] ? `: ${PORQUE[prazo.porque]}` : ""}.`))] : []),
      ...(carencia && !fora
        ? [linha(t("Plano novo", "New plan"), t(`Quem acabou de contratar pode ter que esperar até ${carencia.dias} dias. Em urgência, até 24 horas.`, `New members may have to wait up to ${carencia.dias} days. In an emergency, up to 24 hours.`))]
        : []),
      ...(regra ? [] : [linha(t("De onde vem", "Source"), link(t("Lista oficial da ANS, RN 465/2021", "Official list, RN 465/2021"), LISTA))]),
    ),
  ];
}

const fonte = (f: Fonte) => link(`${f.nome}, ${f.onde}`, f.url);

/** O que precisa ser provado é a parte que muda a vida de quem ouviu um não. */
function daNorma(n: Norma): HTMLElement[] {
  return [
    el("h3", "", n.titulo),
    el("p", "solto", n.texto),
    ...(n.criterios ? [el("ul", "criterios", ...n.criterios.map((c) => el("li", "", c)))] : []),
    ...(n.depois ? [el("p", "solto", n.depois)] : []),
    el("p", "anexo-fonte", t("Fonte: ", "Source: "), fonte(n.fonte), ...(n.outraFonte ? ["; ", fonte(n.outraFonte)] : []), "."),
  ];
}

/* ---------- o texto oficial da regra ---------- */

/** "  a. Pacientes maiores de 18 anos;" vira uma linha com caixa; título e texto solto ficam como estão */
function linhaOficial(bruta: string): HTMLElement {
  if (bruta.startsWith("### ") || bruta.startsWith("## ")) {
    grupo++;
    return el("h3", "", bruta.replace(/^#+ /, ""));
  }
  const nivel = (/^ */.exec(bruta)![0].length / 2) | 0;
  const limpa = bruta.trim();
  const item = /^([a-z]{1,2}\.|[ivx]+\.|•|-)\s+(.*)$/s.exec(limpa);
  if (!item || limpa.startsWith("- ")) return el("p", nivel ? "solto fundo" : "solto", limpa.replace(/^- /, ""));
  const caixa = el("input");
  caixa.type = "checkbox";
  const r = el("label", nivel > 1 ? "criterio fundo" : "criterio", caixa, el("span", "", el("b", "", item[1]!), ` ${item[2]}`));
  r.dataset.grupo = String(grupo);
  return r;
}

async function continuar(regra: NonNullable<ItemPublico["regra"]>, qual: number, minha: number): Promise<void> {
  const r = await fetch(`/api/diretriz/${regra.numero}/${qual}`);
  if (!r.ok) throw new Error(String(r.status));
  const d: PaginaDaDiretriz = await r.json();
  if (minha !== aberta) return;
  if (qual === 1) {
    grupo = 0;
    oficial.replaceChildren(
      el("h3", "titulo-da-regra", t(`O que diz a regra ${d.numero}`, `What rule ${d.numero} says`)),
      el("p", "anexo-fonte", ...(emIngles ? ["The official text, in Portuguese. "] : []), link(t(`Ver no PDF da ANS, página ${d.paginaNoPdf}`, `See it in the official PDF, page ${d.paginaNoPdf}`), regra.url)),
    );
  }
  const trecho = el("div", "", ...d.texto.split("\n").filter(Boolean).map(linhaOficial));
  trecho.lang = "pt-BR";
  oficial.append(trecho);
  if (d.pagina >= d.paginas) return;
  const b = el("button", "mais", t(`Continuar lendo (parte ${d.pagina + 1} de ${d.paginas})`, `Keep reading (part ${d.pagina + 1} of ${d.paginas})`));
  b.type = "button";
  b.addEventListener("click", async () => {
    b.disabled = true;
    try {
      await continuar(regra, qual + 1, minha);
      b.remove();
    } catch {
      b.disabled = false;
      b.textContent = t("Não carregou. Tentar de novo", "It did not load. Try again");
    }
  });
  oficial.append(b);
}

export async function abrirRegra(r: RespostaPublica): Promise<void> {
  const minha = ++aberta;
  const { forte, resto } = fraseCurta(r);
  const item = r.certeza === "carimbo" ? r.itens[0] : undefined;
  $("anexo-titulo").textContent = r.certeza === "urgencia" ? r.norma!.titulo : `${forte} ${resto}`;
  corpo.replaceChildren(
    ...(emIngles && r.certeza !== "urgencia" ? [el("p", "solto", `The stamp says “${r.carimbo.toLowerCase()}”. ${carimboEmIngles(r.carimbo)}`)] : []),
    ...(item ? doItem(item) : []),
    // o nome oficial às vezes exclui bem o que a pessoa pediu
    ...(item?.excecao ? [el("p", "solto", r.resumo)] : []),
    ...(r.norma ? daNorma(r.norma) : []),
  );
  oficial.replaceChildren();
  janela.showModal();
  janela.scrollTop = 0;
  if (!item?.regra) return;
  oficial.replaceChildren(el("p", "solto", t("Abrindo o texto da regra…", "Opening the text of the rule…")));
  try {
    await continuar(item.regra, 1, minha);
  } catch {
    if (minha === aberta) oficial.replaceChildren(el("p", "solto", t("Não consegui abrir o texto agora. ", "I could not open the text now. "), link(t(`Ver no PDF da ANS, página ${item.regra.pagina}`, `See it in the official PDF, page ${item.regra.pagina}`), item.regra.url)));
  }
}

janela.addEventListener("click", (e) => {
  if (e.target === janela) janela.close();
});
