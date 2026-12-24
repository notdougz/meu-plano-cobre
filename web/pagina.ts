/** Liga a folha: escreve, pergunta, carimba e responde, uma coisa de cada vez. */
import type { ItemPublico, RespostaPublica } from "../src/resposta.ts";
import { bater, type Batida } from "./carimbo.ts";
import { carta } from "./carta.ts";
import { $, calmo, el } from "./dom.ts";
import { comErro, preencher, type AoAgir } from "./folha.ts";
import { t } from "./idioma.ts";
import { abrirRegra } from "./regra.ts";
import { agora, esperar, filme, semContar } from "./relogio.ts";

const DEMONSTRACAO = "ressonância do joelho";

const guia = $<HTMLFormElement>("guia");
const entrada = $<HTMLInputElement>("pergunta");
const carimbar = $<HTMLButtonElement>("carimbar");
const resposta = $("resposta");
const lugar = $("lugar-do-carimbo");
const aviso = $("aviso");
const bilhete = $("bilhete");

/** quanto cada linha espera pela anterior, em ms */
interface Ritmo {
  dobra: number;
  carimbo: number;
  frase: number;
  prazo: number;
}
const NORMAL: Ritmo = { dobra: 230, carimbo: 760, frase: 480, prazo: 320 };
/** quem está só olhando não sabe o que vem: cada linha espera a anterior ser lida */
const DE_DEMONSTRACAO: Ritmo = { dobra: 400, carimbo: 1300, frase: 1900, prazo: 1900 };
const DE_FILME: Ritmo = { dobra: 520, carimbo: 1500, frase: 1900, prazo: 1700 };

/** "inicio": folha limpa, com os exemplos. "escrever": a pessoa está trocando a pergunta. "resposta": carimbada. */
type Fase = "inicio" | "escrever" | "resposta";
const irPara = (fase: Fase) => (guia.dataset.fase = fase);

/** Cada coisa nova que a pessoa faz ganha uma vez. O que ficou de uma vez anterior para no próximo passo. */
let vez = 0;
let demonstrando = false;
let opcoes: { r: RespostaPublica; pergunta: string } | undefined;
let pedido: AbortController | undefined;
let batida: Batida | undefined;
let naFolha = "";

function limparFolha(fase: Fase): void {
  vez++;
  pedido?.abort();
  batida?.parar();
  lugar.replaceChildren();
  aviso.textContent = "";
  naFolha = "";
  guardarBilhete();
  irPara(fase);
}

/** A pergunta fica depois do "#", que o navegador nunca manda ao servidor. */
const guardarNoEndereco = (pergunta: string) => history.replaceState(null, "", pergunta ? `#${new URLSearchParams({ pergunta })}` : location.pathname + location.search);

/* ---------- a mensagem para o plano ---------- */

let sumirBilhete = 0;
function guardarBilhete(): void {
  clearTimeout(sumirBilhete);
  bilhete.hidden = true;
}
async function copiar(texto: string, colar: string): Promise<void> {
  let deu = true;
  try {
    if (!filme) await navigator.clipboard.writeText(texto);
  } catch {
    deu = false;
  }
  clearTimeout(sumirBilhete);
  bilhete.replaceChildren(el("b", "", deu ? colar : t("O navegador não deixou copiar. Selecione o texto:", "The browser did not allow it. Select the text:")), el("p", "", texto));
  bilhete.classList.toggle("inteiro", !deu);
  bilhete.hidden = false;
  if (deu && !filme) sumirBilhete = window.setTimeout(guardarBilhete, 7000);
}
document.addEventListener("pointerdown", (e) => {
  if (!bilhete.hidden && !(bilhete.classList.contains("inteiro") && bilhete.contains(e.target as Node))) guardarBilhete();
});

const agir: AoAgir = {
  copiar: (r) => void copiar(carta(r), t("Mensagem copiada. É só colar.", "Message copied, in Portuguese. Just paste it.")),
  regra: (r) => void abrirRegra(r),
  escolher: (item) => void perguntar(entrada.value.trim(), { item }),
  voltar() {
    if (!opcoes) return;
    const { r } = opcoes;
    limparFolha("resposta");
    void responder(r, vez, NORMAL);
  },
};

/* ---------- a resposta ---------- */

/** Dobra a ajuda, bate o carimbo, e só depois diz a frase, o prazo e o que dá para fazer. */
async function responder(r: RespostaPublica, minha: number, ritmo: Ritmo, daEscolha = false): Promise<void> {
  preencher(r, agir, daEscolha);
  const passo = (n: number) => (resposta.dataset.passo = String(n));
  const parado = calmo();
  // quem está passando mal não espera carimbo nenhum
  passo(parado || r.urgencia ? 3 : 0);
  irPara("resposta");
  tamanhoDaLetra();
  naFolha = entrada.value.trim();
  if (guia.getBoundingClientRect().top < -40) scrollTo({ top: 0, behavior: parado ? "auto" : "smooth" });
  if (r.certeza === "urgencia") return;
  const seguir = async (ms: number) => {
    if (!parado) await esperar(ms);
    return minha === vez;
  };
  if (!(await seguir(ritmo.dobra))) return;
  batida = bater(lugar, guia, r.carimbo, "");
  for (const [n, ms] of [ritmo.carimbo, ritmo.frase, ritmo.prazo].entries()) {
    if (!(await seguir(ms))) return;
    if (!r.urgencia) passo(n + 1);
  }
}

function falhar(texto: string, tentar?: () => void): void {
  comErro(texto, tentar);
  resposta.dataset.passo = "3";
  irPara("resposta");
}

interface Pedido {
  /** a pessoa já escolheu entre as opções: a resposta é daquele item, e dá para voltar */
  item?: ItemPublico;
  ritmo?: Ritmo;
}

async function perguntar(pergunta: string, { item, ritmo = NORMAL }: Pedido = {}): Promise<void> {
  limparFolha(guia.dataset.fase as Fase);
  const minha = vez;
  const meu = (pedido = new AbortController());
  const relogio = setTimeout(() => meu.abort("demorou"), 9000);
  const deNovo = () => void perguntar(pergunta, { ...(item ? { item } : {}), ritmo });
  try {
    const r = await semContar(
      fetch("/api/perguntar", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ pergunta, ...(item ? { item: item.id } : {}) }),
        signal: meu.signal,
      }),
    );
    if (minha !== vez) return;
    if (r.status === 429) {
      const segundos = Number(r.headers.get("retry-after") ?? 3);
      falhar(t(`Muita pergunta de uma vez só. Tento de novo em ${segundos} s.`, `Too many questions at once. Trying again in ${segundos} s.`));
      await esperar(segundos * 1000 + 150);
      if (minha === vez) deNovo();
      return;
    }
    if (!r.ok) throw new Error(String(r.status));
    const dados: RespostaPublica = await semContar(r.json());
    if (minha !== vez) return;
    if (!item) opcoes = dados.certeza !== "carimbo" && dados.itens.length ? { r: dados, pergunta } : undefined;
    if (!demonstrando) guardarNoEndereco(pergunta);
    await responder(dados, minha, ritmo, !!item && !!opcoes);
  } catch {
    if (minha !== vez) return;
    falhar(
      navigator.onLine
        ? t("Não consegui falar com o servidor agora. Tente de novo em instantes.", "I could not reach the server now. Try again in a moment.")
        : t("Você está sem internet. Quando voltar, é só tentar de novo.", "You are offline. When you are back, just try again."),
      deNovo,
    );
  } finally {
    clearTimeout(relogio);
  }
}

/* ---------- escrever ---------- */

const regua = document.createElement("canvas").getContext("2d")!;
/** A letra encolhe até a pergunta inteira caber no campo. Cada navegador diz uma largura para o campo, então a régua mede. */
function tamanhoDaLetra(): void {
  for (const tamanho of ["", "comprida", "enorme"]) {
    entrada.className = tamanho;
    const { fontSize, fontFamily, paddingLeft, paddingRight } = getComputedStyle(entrada);
    regua.font = `${fontSize} ${fontFamily}`;
    if (regua.measureText(entrada.value).width + 4 <= entrada.offsetWidth - 4 - parseFloat(paddingLeft) - parseFloat(paddingRight)) return;
  }
}

/** Letra por letra, como quem preenche. Em aparelho lento saem duas de uma vez, e a escrita não atrasa. */
async function escrever(texto: string, porLetra: number, minha: number): Promise<boolean> {
  if (!calmo()) {
    const comeco = agora();
    for (let n = 0; n < texto.length; ) {
      n = Math.min(texto.length, Math.max(n + 1, Math.floor((agora() - comeco) / porLetra)));
      entrada.value = texto.slice(0, n);
      tamanhoDaLetra();
      await esperar(comeco + (n + 1) * porLetra - agora());
      if (minha !== vez) return false;
    }
  }
  entrada.value = texto;
  tamanhoDaLetra();
  return true;
}

async function apertar(botao: HTMLElement): Promise<void> {
  if (calmo()) return;
  botao.classList.add("apertado");
  await esperar(150);
  botao.classList.remove("apertado");
}

async function porExemplo(texto: string): Promise<void> {
  limparFolha("inicio");
  if (await escrever(texto, Math.min(34, 700 / texto.length), vez)) await perguntar(texto);
}

entrada.addEventListener("input", () => {
  tamanhoDaLetra();
  aviso.textContent = "";
  if (guia.dataset.fase === "resposta") limparFolha("escrever");
});
// a folha carimbada deixa um texto no campo: quem toca nele quer escrever o seu por cima
let falta = false;
const selecionarTudo = () => {
  if (falta) entrada.select();
  falta = false;
};
entrada.addEventListener("focus", () => {
  falta = true;
  // no próximo quadro, porque o clique ainda vai pôr o cursor; se a primeira tecla chegar antes, ela mesma seleciona
  requestAnimationFrame(selecionarTudo);
});
entrada.addEventListener("keydown", selecionarTudo);

guia.addEventListener("submit", (e) => {
  e.preventDefault();
  const pergunta = entrada.value.trim();
  if (!pergunta) {
    aviso.textContent = t("Escreva primeiro o que o médico pediu, do jeito que você fala.", "First type what the doctor ordered, in Portuguese.");
    return entrada.focus();
  }
  if (matchMedia("(pointer: coarse)").matches) entrada.blur();
  if (guia.dataset.fase !== "resposta" || pergunta !== naFolha) void perguntar(pergunta);
});
$("limpar").addEventListener("click", () => {
  limparFolha("inicio");
  opcoes = undefined;
  entrada.value = "";
  tamanhoDaLetra();
  guardarNoEndereco("");
  entrada.focus();
});
$("exemplos").addEventListener("click", (e) => {
  const b = (e.target as Element).closest("button");
  if (b) void porExemplo(b.firstElementChild!.textContent!);
});
for (const b of document.querySelectorAll<HTMLButtonElement>("[data-copiar]"))
  b.addEventListener("click", () => void copiar(b.dataset.copiar!, t("Endereço copiado.", "Address copied.")));

/* ---------- ao abrir ---------- */

function abrirPeloEndereco(): boolean {
  const pergunta = new URLSearchParams(location.hash.slice(1)).get("pergunta")?.trim().slice(0, 160);
  if (!pergunta) return false;
  entrada.value = pergunta;
  tamanhoDaLetra();
  void perguntar(pergunta);
  return true;
}
addEventListener("hashchange", abrirPeloEndereco);
// trocar de idioma leva a pergunta junto
$("outro-idioma").addEventListener("click", (e) => ((e.currentTarget as HTMLAnchorElement).hash = location.hash));

/** antes de a folha se mexer, em ms: com a escrita, dá para ler com calma o título e a explicação, que somem na resposta */
const LER_O_TITULO = 2600;

/** Chegou agora: a folha se preenche sozinha uma vez. Qualquer toque para tudo e devolve o campo limpo. */
async function demonstrar(): Promise<void> {
  const minha = vez;
  demonstrando = true;
  await esperar(calmo() ? 0 : LER_O_TITULO);
  if (minha !== vez || !(await escrever(DEMONSTRACAO, 95, minha))) return;
  await esperar(calmo() ? 0 : 800);
  if (minha !== vez) return;
  await apertar(carimbar);
  if (minha !== vez) return;
  await perguntar(DEMONSTRACAO, { ritmo: DE_DEMONSTRACAO });
  demonstrando = false;
}
function darLugar(): void {
  if (!demonstrando) return;
  demonstrando = false;
  // a resposta já saiu: ela fica, e a pessoa escreve por cima quando quiser
  if (guia.dataset.fase === "resposta") return;
  limparFolha("inicio");
  entrada.value = "";
}
for (const gesto of ["pointerdown", "keydown", "focusin"]) document.addEventListener(gesto, darLugar, { capture: true });

/** A mesma sequência, mais devagar, com um dedo que toca nos botões. Só anda com avancar(ms): ver relogio.ts. */
async function filmar(): Promise<void> {
  const dedo = el("div", "dedo");
  document.body.append(dedo);
  const tocar = async (botao: HTMLElement) => {
    const { left, top, width, height } = botao.getBoundingClientRect();
    dedo.style.left = `${left + width * 0.62}px`;
    dedo.style.top = `${top + height * 0.56}px`;
    dedo.animate(
      [
        { opacity: 0, transform: "translate(26px, 60px) scale(1.25)" },
        { opacity: 1, transform: "none", offset: 0.42, easing: "ease-in" },
        { opacity: 1, transform: "scale(.78)", offset: 0.56 },
        { opacity: 1, transform: "none", offset: 0.7 },
        { opacity: 0, transform: "translate(10px, 30px) scale(1.1)" },
      ],
      { duration: 1200, easing: "ease-out" },
    );
    await esperar(620);
    await apertar(botao);
  };
  await esperar(1500);
  await escrever(DEMONSTRACAO, 120, vez);
  await esperar(300);
  await tocar(carimbar);
  await perguntar(DEMONSTRACAO, { ritmo: DE_FILME });
  await esperar(1900);
  const botao = document.querySelector<HTMLButtonElement>(".copiar-mensagem")!;
  await tocar(botao);
  botao.click();
}

if (location.hash === "#english") location.replace("/?lang=en");
else if (filme) void filmar();
else if (!abrirPeloEndereco()) void document.fonts.ready.then(demonstrar);
