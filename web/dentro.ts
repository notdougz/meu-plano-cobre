/** Os números da parte de baixo: a escada da busca, a parede das perguntas e o que ainda for gravado. */
import type { RespostaPublica } from "../src/resposta.ts";
import { tintaDe } from "./carimbo.ts";
import { $, el } from "./guia.ts";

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
    modelos: { nome: string; sem: Placar; com: Placar }[];
    /** uma pergunta em que a diferença se vê */
    exemplos: { pergunta: string; modelo: string; sem: string; com: string; verdade: string }[];
  };
  /** uma conversa de verdade, na ordem em que aconteceu */
  conversa: null | { dia: string; modelo: string; falas: Fala[] };
}
/** certo + errado + naoSabe = total de perguntas; regraErrada conta à parte, dentro delas */
export interface Placar {
  certo: number;
  errado: number;
  /** disse que não sabe ou mandou conferir */
  naoSabe: number;
  /** citou número de regra que não existe ou é de outra coisa */
  regraErrada: number;
}
export type Fala =
  | { quem: "pessoa" | "claude"; texto: string }
  | { quem: "ferramenta"; nome: string; pedido: Record<string, unknown>; resposta?: Pick<RespostaPublica, "carimbo" | "resumo"> };

// medido em avaliacao/avaliar-busca.ts com perguntas-prova-2.json, no commit 3ee2fad
const ESCADA: [string, number, string?][] = [
  ["Só o nome oficial", 51.3],
  ["O código e os termos da tabela TUSS", 52.9],
  ["A gramática do mediquês", 58.0, "colecist = vesícula, ectomia = retirar"],
  ["Erro de digitação", 62.2, "“resonancia” vale"],
  ["Apelidos", 63.9, "“chapa” é raio-X"],
  ["O que o Brasil mais pede", 68.1, "12,8 milhões de itens de outubro de 2025, dos dados abertos da ANS"],
  ["O jeito que gente fala", 81.5, "o Claude leu a lista antes e escreveu como alguém pediria cada item"],
];

const GLIFO: Record<Nota, string> = { certo: "✓", escolha: "?", "nao-achei": "–", errado: "✗" };
const LEGENDA: [Nota, string][] = [
  ["certo", "acertou"],
  ["escolha", "perguntou qual é"],
  ["nao-achei", "disse que não achou"],
  ["errado", "errou"],
];

const numero = (n: number, casas = 0) => n.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });

function escada(): void {
  let antes = 0;
  $("escada").replaceChildren(
    ...ESCADA.map(([nome, nota, exemplo]) => {
      const barra = el("span", "barra");
      const velho = el("i", "velho");
      const novo = el("i", "novo");
      velho.style.width = `${antes}%`;
      novo.style.width = `${nota - antes}%`;
      barra.append(velho, novo);
      const li = el("li", "", el("span", "degrau", el("strong", "", nome), ...(exemplo ? [el("small", "", exemplo)] : [])), barra, el("b", "", `${numero(nota, 1)}%`));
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
      el("p", "", el("span", `mini nota-${p.nota}`, GLIFO[p.nota]), ` respondeu “${p.disse}”`, ...(p.nota === "certo" ? [] : [`. O certo era: ${p.era}`]), "."),
      el(
        "p",
        "acoes",
        botao("←", "pergunta anterior", () => vizinha(-1)),
        botao("→", "próxima pergunta", () => vizinha(1)),
        botao("Perguntar isto na guia", "", () => document.dispatchEvent(new CustomEvent("pergunte", { detail: p.p }))),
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
  const linha = (nome: string, p: Placar) => {
    const barra = el("span", "barra");
    for (const [parte, classe] of [
      [p.certo, "certo"],
      [p.naoSabe, "nao-achei"],
      [p.errado, "errado"],
    ] as const) {
      const i = el("i", `nota-${classe}`, parte ? String(parte) : "");
      i.style.width = `${(parte / g.perguntas) * 100}%`;
      barra.append(i);
    }
    return el("li", "", el("span", "degrau", nome, ...(p.regraErrada ? [el("small", "", `citou ${p.regraErrada} regra${p.regraErrada > 1 ? "s" : ""} errada${p.regraErrada > 1 ? "s" : ""}`)] : [])), barra, el("b", "", `${numero((p.certo / g.perguntas) * 100)}%`));
  };
  const lista = el("ol", "escada placar");
  for (const m of g.modelos) lista.append(linha(`${m.nome}, sozinho`, m.sem), linha(`${m.nome}, com a lista`, m.com));
  $("com-e-sem").replaceChildren(
    el("span", "rotulo", el("b", "", "19"), " O mesmo Claude, com e sem a lista"),
    el("p", "", `As mesmas ${g.perguntas} perguntas da prova, feitas em ${g.dia}. Verde é resposta certa, cinza é “não sei”, vermelho é resposta errada dita com certeza.`),
    lista,
    ...g.exemplos.map((e) =>
      el(
        "div",
        "duas-respostas",
        el("p", "pergunta-da-ficha", e.pergunta),
        el("p", "", el("b", "", `${e.modelo}, sozinho: `), e.sem),
        el("p", "", el("b", "", "Com a lista: "), e.com),
        el("p", "miudo", `O certo: ${e.verdade}`),
      ),
    ),
  );
  $("com-e-sem").hidden = false;
}

function conversa(c: NonNullable<Gravacao["conversa"]>): void {
  const falas = c.falas.map((f) => {
    if (f.quem !== "ferramenta") {
      // o modelo escreve **negrito** e parágrafos; o resto fica como veio
      const paragrafos = f.texto.split(/\n{2,}/).map((t) => el("p", "", ...t.split(/(\*\*[^*]+\*\*)/).map((x) => (x.startsWith("**") ? el("b", "", x.slice(2, -2)) : x))));
      return el("div", `fala-${f.quem}`, ...paragrafos);
    }
    const d = el("details", "fala-ferramenta", el("summary", "", `usou ${f.nome}`, ...(f.resposta ? [el("span", `mini tinta-${tintaDe(f.resposta.carimbo)}`, f.resposta.carimbo)] : [])), el("code", "", JSON.stringify(f.pedido)));
    if (f.resposta) d.append(el("p", "", f.resposta.resumo));
    return d;
  });
  $("conversa").replaceChildren(el("span", "rotulo", `Conversa gravada em ${c.dia}, com o ${c.modelo}`), el("div", "falas", ...falas));
  $("conversa").hidden = false;
}

export async function montarPorDentro(): Promise<void> {
  escada();
  try {
    const [prova, gravacao] = await Promise.all(["/prova.json", "/gravacao.json"].map((u) => fetch(u).then((r) => r.json())));
    parede(prova as Prova);
    const g = gravacao as Gravacao;
    if (g.comESem) comESem(g.comESem);
    if (g.conversa) conversa(g.conversa);
  } catch {
    $("ficha").textContent = "As perguntas da prova não carregaram agora.";
  }
}
