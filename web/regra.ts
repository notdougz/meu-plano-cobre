/** A janela com o texto oficial da regra, do jeito que está no anexo, com os critérios para marcar. */
import type { PaginaDaDiretriz } from "../src/diretriz.ts";
import { $, el, minusculo } from "./guia.ts";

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

async function continuar(numero: string, qual: number): Promise<void> {
  const d = await pagina(numero, qual);
  if (qual === 1) {
    $("anexo-titulo").textContent = `${d.numero}. ${minusculo(d.titulo)}`;
    $("anexo-fonte").textContent = `ANS, RN 465/2021, Anexo II, Diretrizes de Utilização. Página ${d.paginaNoPdf} do documento oficial.`;
    texto.replaceChildren();
    grupo = 0;
  }
  texto.append(...d.texto.split("\n").filter(Boolean).map(linha));
  if (d.pagina < d.paginas) {
    const b = el("button", "mais", `Continuar lendo (parte ${d.pagina + 1} de ${d.paginas})`);
    b.type = "button";
    b.addEventListener("click", async () => {
      b.disabled = true;
      try {
        await continuar(numero, qual + 1);
        b.remove();
      } catch {
        b.disabled = false;
        b.textContent = "Não carregou. Tentar de novo";
      }
    });
    texto.append(b);
  }
}

export async function abrirRegra(numero: string): Promise<void> {
  $("anexo-titulo").textContent = `Regra ${numero}`;
  $("anexo-fonte").textContent = "";
  texto.replaceChildren(el("p", "solto", "Abrindo o anexo…"));
  janela.showModal();
  janela.scrollTop = 0;
  try {
    await continuar(numero, 1);
  } catch {
    texto.replaceChildren(el("p", "solto", "Não consegui abrir a regra agora. Feche e tente de novo."));
  }
}

for (const d of document.querySelectorAll("dialog"))
  d.addEventListener("click", (e) => {
    if (e.target === d) d.close();
  });
