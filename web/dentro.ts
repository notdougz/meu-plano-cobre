/** A página "Como foi feito": a escada da busca, a parede das perguntas e o Claude com e sem a lista. */
import type { RespostaPublica } from "../src/resposta.ts";
import { tintaDe } from "./carimbo.ts";
import { $, el } from "./dom.ts";
import { carimboEmIngles, emIngles, LINGUA, t } from "./idioma.ts";
import { lerMarcas } from "./marcas.ts";

type Nota = "certo" | "escolha" | "nao-achei" | "errado";
interface Prova {
  commit: string;
  perguntas: { p: string; nota: Nota; disse: string; era: string; real: 0 | 1 }[];
}

/** `web/gravacao.json`. O que estiver null não aparece na página. */
export interface Gravacao {
  /** as mesmas perguntas para o mesmo modelo, sem e com a ferramenta */
  comESem: null | {
    dia: string;
    perguntas: number;
    /** em quantas delas a resposta depende de uma regra com número */
    comRegra: number;
    modelos: { nome: string; sem: Placar; com: Placar }[];
    /** perguntas em que a diferença se vê, com o texto que cada um escreveu */
    exemplos: (Exemplo & { modelo: string; en: Exemplo })[];
  };
  /** uma conversa de verdade, na ordem em que aconteceu */
  conversa: null | { dia: string; modelo: string; falas: Fala[] };
}
interface Exemplo {
  pergunta: string;
  sem: string;
  com: string;
  verdade: string;
}
/** certo + errado = total de perguntas; regraCerta é das que têm regra */
export interface Placar {
  certo: number;
  errado: number;
  regraCerta: number;
}
export type Fala =
  | { quem: "pessoa" | "claude"; texto: string; en: string }
  | { quem: "ferramenta"; nome: string; pedido: Record<string, unknown>; resposta?: Pick<RespostaPublica, "carimbo" | "resumo"> };

// medido em avaliacao/avaliar-busca.ts com perguntas-prova-2.json, no commit 3ee2fad
// os sete degraus estão em avaliacao/LEIAME.md
const ESCADA: [string, number][] = [
  [t("Só o nome oficial", "Official names only"), 51.3],
  [t("Com a gramática dos médicos, apelidos e o que o Brasil mais pede", "With medical grammar, nicknames and what Brazil asks for the most"), 68.1],
  [t("Com o jeito que gente fala, escrito pelo Claude", "With the way people talk, written by Claude"), 81.5],
];

const GLIFO: Record<Nota, string> = { certo: "✓", escolha: "?", "nao-achei": "–", errado: "✗" };
const LEGENDA: [Nota, string][] = [
  ["certo", t("acertou", "right")],
  ["escolha", t("perguntou qual é", "asked which one")],
  ["nao-achei", t("disse que não achou", "said it found nothing")],
  ["errado", t("errou", "wrong")],
];

const numero = (n: number, casas = 0) => n.toLocaleString(LINGUA, { minimumFractionDigits: casas, maximumFractionDigits: casas });

function escada(): void {
  let antes = 0;
  $("escada").replaceChildren(
    ...ESCADA.map(([nome, nota]) => {
      const barra = el("span", "barra");
      const velho = el("i", "velho");
      const novo = el("i", "novo");
      velho.style.width = `${antes}%`;
      novo.style.width = `${nota - antes}%`;
      barra.append(velho, novo);
      const li = el("li", "", el("span", "degrau", nome), barra, el("b", "", `${numero(nota, 1)}%`));
      antes = nota;
      return li;
    }),
  );
}

function parede(prova: Prova): void {
  const caixa = $("parede");
  const ficha = $("ficha");
  const contar = (n: Nota) => prova.perguntas.filter((p) => p.nota === n).length;
  let filtro: Nota | undefined;

  const perguntarDeNovo = (pergunta: string) => {
    const a = el("a", "", t("Perguntar isto", "Ask this"));
    a.href = `/${emIngles ? "?lang=en" : ""}#${new URLSearchParams({ pergunta })}`;
    return a;
  };

  const mostrar = (i: number) => {
    const p = prova.perguntas[i]!;
    const botao = (texto: string, nome: string, aoClicar: () => void) => {
      const b = el("button", "", texto);
      b.type = "button";
      if (nome) b.setAttribute("aria-label", nome);
      b.addEventListener("click", aoClicar);
      return b;
    };
    // no dedo, cada carimbinho é pequeno: as setas andam de um em um, e só pelos que o filtro deixou
    const visiveis = prova.perguntas.flatMap((x, j) => (!filtro || x.nota === filtro ? [j] : []));
    const vizinha = (passo: number) => {
      const adiante = passo > 0 ? visiveis.find((j) => j > i) : visiveis.findLast((j) => j < i);
      mostrar(adiante ?? visiveis.at(passo > 0 ? 0 : -1)!);
    };
    ficha.replaceChildren(
      el("p", "pergunta-da-ficha", p.p),
      el("p", "", el("span", `mini nota-${p.nota}`, GLIFO[p.nota]), t(` respondeu “${p.disse}”`, ` answered “${p.disse}”`), ...(p.nota === "certo" ? [] : [t(`. O certo era: ${p.era}`, `. The right answer was: ${p.era}`)]), "."),
      el(
        "p",
        "acoes",
        botao("←", t("pergunta anterior", "previous question"), () => vizinha(-1)),
        botao("→", t("próxima pergunta", "next question"), () => vizinha(1)),
        perguntarDeNovo(p.p),
      ),
    );
    for (const b of caixa.children) b.classList.toggle("escolhido", (b as HTMLElement).dataset.i === String(i));
  };

  // a ordem é a da prova, com os erros onde caíram
  const botoes = prova.perguntas.map((p, i) => {
    const b = el("button", `selo nota-${p.nota}`, GLIFO[p.nota]);
    b.type = "button";
    b.dataset.i = String(i);
    b.tabIndex = i ? -1 : 0;
    b.setAttribute("aria-label", `${p.p}: ${LEGENDA.find(([n]) => n === p.nota)![1]}`);
    b.style.rotate = `${((i * 47) % 17) - 8}deg`;
    b.style.translate = `${((i * 31) % 5) - 2}px ${((i * 53) % 5) - 2}px`;
    return b;
  });
  caixa.replaceChildren(...botoes);
  const de = (e: Event) => Number((e.target as Element).closest<HTMLElement>(".selo")?.dataset.i ?? -1);
  for (const evento of ["pointerover", "focusin", "click"]) caixa.addEventListener(evento, (e) => de(e) >= 0 && mostrar(de(e)));
  // uma parada só no Tab; dentro da parede, as setas andam
  caixa.addEventListener("keydown", (e) => {
    const passo = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 12, ArrowUp: -12 }[e.key];
    if (!passo) return;
    e.preventDefault();
    const proximo = botoes[Math.min(botoes.length - 1, Math.max(0, de(e) + passo))]!;
    for (const b of botoes) b.tabIndex = b === proximo ? 0 : -1;
    proximo.focus();
  });

  $("legenda").replaceChildren(
    ...LEGENDA.map(([nota, nome]) => {
      const b = el("button", "", el("span", `mini nota-${nota}`, GLIFO[nota]), el("b", "", String(contar(nota))), ` ${nome}`);
      b.type = "button";
      b.setAttribute("aria-pressed", "false");
      b.addEventListener("click", () => {
        filtro = filtro === nota ? undefined : nota;
        for (const o of $("legenda").children) o.setAttribute("aria-pressed", String(o === b && !!filtro));
        for (const [i, selo] of botoes.entries()) selo.classList.toggle("apagado", !!filtro && prova.perguntas[i]!.nota !== filtro);
        if (filtro) mostrar(prova.perguntas.findIndex((p) => p.nota === filtro));
      });
      return b;
    }),
  );
  mostrar(Math.max(0, prova.perguntas.findIndex((p) => p.nota === "errado")));
}

function comESem(g: NonNullable<Gravacao["comESem"]>): void {
  $("com-e-sem").replaceChildren(
    ...g.modelos.map((m) => el("tr", "", el("th", "", m.nome), el("td", "", String(m.sem.certo)), el("td", "", el("b", "", String(m.com.certo))), el("td", "", `${m.sem.regraCerta} → ${m.com.regraCerta}`))),
  );
}

/** O texto do Claude do jeito que veio, com o negrito e as listas que ele marcou. */
function escrito(texto: string): HTMLElement[] {
  const linha = (trechos: { texto: string; forte: boolean }[]) => trechos.map((t) => (t.forte ? el("b", "", t.texto) : t.texto));
  return lerMarcas(texto).map(({ tipo, linhas }) => (tipo === "p" ? el("p", "", ...linhas.flatMap((l, i) => [...(i ? ["\n"] : []), ...linha(l)])) : el(tipo, "", ...linhas.map((l) => el("li", "", ...linha(l))))));
}

function conversa(c: NonNullable<Gravacao["conversa"]>): void {
  const falas = c.falas.map((f) => {
    if (f.quem !== "ferramenta") return el("div", `fala-${f.quem}`, ...escrito(emIngles ? f.en : f.texto));
    const carimbo = f.resposta && el("span", `mini tinta-${tintaDe(f.resposta.carimbo)}`, f.resposta.carimbo);
    const d = el("details", "fala-ferramenta", el("summary", "", t(`consultou ${f.nome}`, `called ${f.nome}`), ...(carimbo ? [carimbo] : [])), el("code", "", JSON.stringify(f.pedido)));
    if (f.resposta) d.append(el("p", "", emIngles ? carimboEmIngles(f.resposta.carimbo) : f.resposta.resumo));
    return d;
  });
  const [d, m, a] = c.dia.split("/");
  $("conversa").replaceChildren(el("p", "miudo", t(`Gravada em ${c.dia}, com o ${c.modelo}. O texto é o que ele escreveu, sem corte.`, `Recorded on ${a}-${m}-${d}, with ${c.modelo}. Uncut, translated from Portuguese.`)), ...falas);
}

async function montar(): Promise<void> {
  escada();
  try {
    const [prova, gravacao] = await Promise.all(["/prova.json", "/gravacao.json"].map((u) => fetch(u).then((r) => r.json())));
    parede(prova as Prova);
    const g = gravacao as Gravacao;
    if (g.comESem) comESem(g.comESem);
    if (g.conversa) conversa(g.conversa);
  } catch {
    $("ficha").textContent = t("As perguntas da prova não carregaram agora.", "The exam questions did not load now.");
  }
}

void montar();
