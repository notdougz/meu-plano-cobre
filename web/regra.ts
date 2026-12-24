/** A janela com o texto oficial da regra, do jeito que está no anexo, com os critérios para marcar. */
import type { PaginaDaDiretriz } from "../src/diretriz.ts";
import type { ItemPublico } from "../src/resposta.ts";
import { $, el, link, minusculo } from "./guia.ts";
import { t } from "./idioma.ts";

const janela = $<HTMLDialogElement>("anexo");
const texto = $("anexo-texto");
let grupo = 0;

/** "  a. Pacientes maiores de 18 anos;" vira uma linha com caixa; título e texto solto ficam como estão */
function linha(bruta: string): HTMLElement {
  if (bruta.startsWith("### ") || bruta.startsWith("## ")) {
    grupo++;
    return el("h3", "", bruta.replace(/^#+ /, ""));
  }
  const nivel = (/^ */.exec(bruta)![0].length / 2) | 0;
  const limpa = bruta.trim();
  const item = /^([a-z]{1,2}\.|[ivx]+\.|•|-)\s+(.*)$/s.exec(limpa);
  if (!item || limpa.startsWith("- ")) {
    const p = el("p", nivel ? "solto fundo" : "solto", limpa.replace(/^- /, ""));
    return p;
  }
  const caixa = el("input");
  caixa.type = "checkbox";
  const r = el("label", nivel > 1 ? "criterio fundo" : "criterio", caixa, el("span", "", el("b", "", item[1]!), ` ${item[2]}`));
  r.dataset.grupo = String(grupo);
  return r;
}

async function pagina(numero: string, qual: number): Promise<PaginaDaDiretriz> {
  const r = await fetch(`/api/diretriz/${numero}/${qual}`);
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}

async function continuar(numero: string, qual: number, url: string): Promise<void> {
  const d = await pagina(numero, qual);
  if (qual === 1) {
    $("anexo-titulo").textContent = `${d.numero}. ${minusculo(d.titulo)}`;
    $("anexo-fonte").replaceChildren(
      t("ANS, RN 465/2021, Anexo II, Diretrizes de Utilização. ", "ANS, RN 465/2021, Annex II, usage rules. "),
      link(t(`Abrir o PDF oficial na página ${d.paginaNoPdf}`, `Open the official PDF on page ${d.paginaNoPdf}`), url),
    );
    texto.replaceChildren();
    grupo = 0;
  }
  texto.append(...d.texto.split("\n").filter(Boolean).map(linha));
  if (d.pagina < d.paginas) {
    const b = el("button", "mais", t(`Continuar lendo (parte ${d.pagina + 1} de ${d.paginas})`, `Keep reading (part ${d.pagina + 1} of ${d.paginas})`));
    b.type = "button";
    b.addEventListener("click", async () => {
      b.disabled = true;
      try {
        await continuar(numero, qual + 1, url);
        b.remove();
      } catch {
        b.disabled = false;
        b.textContent = t("Não carregou. Tentar de novo", "It did not load. Try again");
      }
    });
    texto.append(b);
  }
}

export async function abrirRegra({ numero, url }: NonNullable<ItemPublico["regra"]>): Promise<void> {
  $("anexo-titulo").textContent = t(`Regra ${numero}`, `Rule ${numero}`);
  $("anexo-fonte").textContent = "";
  texto.replaceChildren(el("p", "solto", t("Abrindo o anexo…", "Opening the annex…")));
  janela.showModal();
  janela.scrollTop = 0;
  try {
    await continuar(numero, 1, url);
  } catch {
    texto.replaceChildren(el("p", "solto", t("Não consegui abrir a regra agora. Feche e tente de novo.", "I could not open the rule now. Close this and try again.")));
  }
}

janela.addEventListener("click", (e) => {
  if (e.target === janela) janela.close();
});
