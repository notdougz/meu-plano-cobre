/** Liga a guia: escreve, pergunta, preenche e carimba. */
import type { RespostaPublica } from "../src/resposta.ts";
import { bater, type Batida } from "./carimbo.ts";
import { carta } from "./carta.ts";
import { montarPorDentro } from "./dentro.ts";
import { $, comErro, emBranco, emFrase, preencher, type AoAgir } from "./guia.ts";
import { t } from "./idioma.ts";
import { abrirRegra } from "./regra.ts";

type ComTempo = RespostaPublica & { ms: number };

const guia = $<HTMLFormElement>("guia");
const entrada = $<HTMLInputElement>("pergunta");
const lugar = $("lugar-do-carimbo");
const resposta = $("resposta");
const calmo = matchMedia("(prefers-reduced-motion: reduce)");

/** o que está na guia agora */
let atual: { pergunta: string; r: RespostaPublica } | undefined;
let opcoes: ComTempo | undefined;
let pedido: AbortController | undefined;
let batida: Batida | undefined;
let esperaPergunta = 0;
let esperaCarimbo = 0;

const planos = () => [...guia.querySelectorAll<HTMLInputElement>('input[name="plano"]:checked')].map((c) => c.value);

/** A pergunta fica depois do "#", que o navegador nunca manda ao servidor. */
function guardarNoEndereco(pergunta: string): void {
  const p = new URLSearchParams();
  if (pergunta) p.set("pergunta", pergunta);
  if (pergunta && planos().length) p.set("plano", planos().join(" "));
  history.replaceState(null, "", pergunta ? `#${p}` : location.pathname + location.search);
}

/** A folha carimbada sai de cima, como quem destaca a via, e a de baixo está limpa. */
function trocarFolha(): void {
  batida?.parar();
  batida = undefined;
  if (!lugar.childElementCount) return;
  if (!calmo.matches && document.visibilityState === "visible") {
    const copia = resposta.cloneNode(true) as HTMLElement;
    copia.classList.add("folha-que-sai");
    copia.setAttribute("aria-hidden", "true");
    copia.inert = true;
    for (const e of [copia, ...copia.querySelectorAll("[id]")]) if (!e.closest("svg")) e.removeAttribute("id");
    copia.style.top = `${resposta.offsetTop}px`;
    copia.style.left = `${resposta.offsetLeft}px`;
    copia.style.width = `${resposta.offsetWidth}px`;
    copia.style.height = `${resposta.offsetHeight}px`;
    guia.append(copia);
    copia
      .animate(
        [
          { transform: "none", opacity: 1 },
          { transform: "translate(18px, -14px) rotate(-1.6deg)", opacity: 1, offset: 0.4 },
          { transform: "translate(90px, -190px) rotate(-7deg)", opacity: 0 },
        ],
        { duration: 420, easing: "cubic-bezier(.5,.1,.7,.6)" },
      )
      .finished.finally(() => copia.remove());
  }
  lugar.replaceChildren();
}

function carimbar(): void {
  clearTimeout(esperaCarimbo);
  if (!atual) return;
  $("anuncio").textContent = emFrase(atual.r);
  // quem está passando mal não precisa de carimbo
  if (atual.r.certeza === "urgencia") return;
  batida?.parar();
  batida = bater(lugar, guia, atual.r.carimbo, atual.r.base.toUpperCase());
}

const agir: AoAgir = {
  lerRegra: (regra) => void abrirRegra(regra),
  async copiar(botao, r) {
    const antes = botao.textContent;
    try {
      await navigator.clipboard.writeText(carta(r));
      botao.textContent = t("Copiado, é só colar", "Copied, just paste it");
    } catch {
      botao.textContent = t("O navegador não deixou copiar", "The browser did not allow it");
    }
    setTimeout(() => (botao.textContent = antes), 2600);
  },
  escolher: (item) => void perguntar(carimbar, item.id),
  voltar() {
    if (!opcoes) return;
    trocarFolha();
    atual = { pergunta: entrada.value, r: opcoes };
    preencher(opcoes, agir);
    esperaCarimbo = window.setTimeout(carimbar, calmo.matches ? 0 : 260);
  },
};

/** Com `item`, a pessoa já escolheu entre as opções: a resposta é daquele item, e dá para voltar. */
async function perguntar(depois?: () => void, item?: string): Promise<void> {
  clearTimeout(esperaPergunta);
  const pergunta = entrada.value.trim();
  pedido?.abort();
  if (!pergunta) {
    trocarFolha();
    atual = undefined;
    emBranco();
    guardarNoEndereco("");
    return;
  }
  const meu = (pedido = new AbortController());
  let demorou = false;
  const relogio = setTimeout(() => {
    demorou = true;
    meu.abort();
  }, 9000);
  try {
    const marcados = planos();
    const r = await fetch("/api/perguntar", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ pergunta, ...(item ? { item } : {}), ...(marcados.length ? { planos: marcados } : {}) }),
      signal: meu.signal,
    });
    if (r.status === 429) {
      const segundos = Number(r.headers.get("retry-after") ?? 3);
      trocarFolha();
      atual = undefined;
      comErro(t(`Muita pergunta de uma vez só. Tento de novo sozinho em ${segundos} segundo${segundos === 1 ? "" : "s"}.`, `Too many questions at once. I will try again by myself in ${segundos} second${segundos === 1 ? "" : "s"}.`));
      esperaPergunta = window.setTimeout(() => void perguntar(depois, item), segundos * 1000 + 150);
      return;
    }
    if (!r.ok) throw new Error(String(r.status));
    const dados: ComTempo = await r.json();
    if (meu.signal.aborted) return;
    trocarFolha();
    if (!item) opcoes = dados.itens.length > 1 && dados.certeza !== "carimbo" ? dados : undefined;
    atual = { pergunta, r: dados };
    preencher(dados, agir, !!item);
    guardarNoEndereco(pergunta);
    depois?.();
  } catch {
    if (meu.signal.aborted && !demorou) return;
    trocarFolha();
    atual = undefined;
    comErro(
        navigator.onLine
          ? t("Não consegui falar com o servidor agora. A lista continua lá: tente de novo em instantes.", "I could not reach the server now. The list is still there: try again in a moment.")
          : t("Você está sem internet. Quando voltar, é só tentar de novo.", "You are offline. When you are back, just try again."),
      () => void perguntar(carimbar, item),
    );
  } finally {
    clearTimeout(relogio);
  }
}

function tamanhoDaLetra(): void {
  const n = entrada.value.length;
  entrada.classList.toggle("comprida", n > 34);
  entrada.classList.toggle("enorme", n > 58);
}

/** Escreve letra por letra, como quem preenche. Qualquer toque da pessoa interrompe. */
let escrita = 0;
function pararDeEscrever(): void {
  escrita++;
}
async function escrever(texto: string, porLetra: number): Promise<boolean> {
  const minha = ++escrita;
  if (calmo.matches) entrada.value = texto;
  else {
    // cada letra tem a sua hora marcada: em aparelho lento saem duas de uma vez, e a escrita não atrasa
    let hora = performance.now();
    const horas = texto.split("").map((letra) => (hora += porLetra * (letra === " " ? 1.6 : 0.7 + Math.random() * 0.6)));
    for (let n = 0; n < texto.length; ) {
      const agora = performance.now();
      do n++;
      while (n < texto.length && horas[n - 1]! <= agora);
      entrada.value = texto.slice(0, n);
      await new Promise((r) => setTimeout(r, horas[n - 1]! - performance.now()));
      if (minha !== escrita) return false;
    }
  }
  tamanhoDaLetra();
  return true;
}

const aviso = $("aviso");
entrada.addEventListener("input", () => {
  aviso.textContent = "";
  pararDeEscrever();
  tamanhoDaLetra();
  clearTimeout(esperaPergunta);
  clearTimeout(esperaCarimbo);
  pedido?.abort();
  const parou = performance.now();
  esperaPergunta = window.setTimeout(
    () =>
      void perguntar(() => {
        // o carimbo só cai quando a pessoa para de escrever
        esperaCarimbo = window.setTimeout(carimbar, Math.max(0, 720 - (performance.now() - parou)));
      }),
    160,
  );
});
// a demonstração deixa um texto no campo: quem clica quer escrever o seu por cima
let falta = false;
const selecionarTudo = () => {
  if (falta) entrada.select();
  falta = false;
};
entrada.addEventListener("focus", () => {
  pararDeEscrever();
  falta = true;
  // no próximo quadro, porque o clique ainda vai pôr o cursor; se a primeira tecla chegar antes, ela mesma seleciona
  requestAnimationFrame(selecionarTudo);
});
entrada.addEventListener("keydown", selecionarTudo);

guia.addEventListener("submit", (e) => {
  e.preventDefault();
  pararDeEscrever();
  const pergunta = entrada.value.trim();
  if (!pergunta) {
    aviso.textContent = t(
      "Escreva primeiro o que o médico pediu. Pode ser do seu jeito, como “ressonância do joelho”, ou o código de 8 números que está no pedido.",
      "First type what the doctor ordered, in Portuguese. For example: “ressonância do joelho” (knee MRI), or the 8-digit code on the order.",
    );
    return entrada.focus();
  }
  if (atual?.pergunta === pergunta) carimbar();
  else void perguntar(carimbar);
  if (matchMedia("(pointer: coarse)").matches) entrada.blur();
});
for (const c of guia.querySelectorAll('input[name="plano"]')) c.addEventListener("change", () => entrada.value.trim() && void perguntar(carimbar));

export async function perguntarPor(texto: string): Promise<void> {
  const caixa = guia.getBoundingClientRect();
  if (caixa.top < -40 || caixa.top > innerHeight * 0.5) guia.scrollIntoView({ behavior: calmo.matches ? "auto" : "smooth", block: "start" });
  clearTimeout(esperaCarimbo);
  pedido?.abort();
  aviso.textContent = "";
  if (await escrever(texto, Math.min(26, 1000 / texto.length))) await perguntar(carimbar);
}
$("exemplos").addEventListener("click", (e) => {
  const b = (e.target as Element).closest("button");
  if (b) void perguntarPor(b.firstElementChild!.textContent!);
});
document.addEventListener("pergunte", (e) => void perguntarPor((e as CustomEvent<string>).detail));

for (const b of document.querySelectorAll<HTMLButtonElement>("[data-copiar]"))
  b.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(b.dataset.copiar!);
      b.classList.add("copiado");
      setTimeout(() => b.classList.remove("copiado"), 2000);
    } catch {
      getSelection()?.selectAllChildren(b);
    }
  });

function abrirPeloEndereco(): boolean {
  const p = new URLSearchParams(location.hash.slice(1));
  const pergunta = p.get("pergunta")?.slice(0, 160);
  if (!pergunta) return false;
  const marcados = new Set((p.get("plano") ?? "").split(" "));
  for (const c of guia.querySelectorAll<HTMLInputElement>('input[name="plano"]')) c.checked = marcados.has(c.value);
  entrada.value = pergunta;
  tamanhoDaLetra();
  void perguntar(carimbar);
  return true;
}
addEventListener("hashchange", abrirPeloEndereco);

// trocar de idioma leva a pergunta junto
$("outro-idioma").addEventListener("click", (e) => ((e.currentTarget as HTMLAnchorElement).hash = atual ? location.hash : ""));
// o resumo em inglês morava aqui antes de a página inteira ter tradução
if (location.hash === "#english") location.replace("/?lang=en");

emBranco();
void montarPorDentro();
if (!abrirPeloEndereco()) {
  // chegou agora: a guia se preenche sozinha uma vez, e para se a pessoa encostar nela
  const parar = () => pararDeEscrever();
  guia.addEventListener("pointerdown", parar, { once: true });
  void (async () => {
    await document.fonts.ready;
    if (!calmo.matches) await new Promise((r) => setTimeout(r, 650));
    if (escrita || entrada.value) return;
    if (await escrever("tirar a vesícula", 62)) await perguntar(carimbar);
  })();
}
