/** Os números da parte de baixo: a escada da busca, a parede das perguntas e o que ainda for gravado. */
import type { RespostaPublica } from "../src/resposta.ts";
import { tintaDe } from "./carimbo.ts";
import { $, el } from "./guia.ts";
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
const ESCADA: [string, number, string?][] = [
  [t("Só o nome oficial", "Official names only"), 51.3],
  [t("O código e os termos da tabela TUSS", "The code and the terms of the official table"), 52.9],
  [t("A gramática do mediquês", "The grammar of medical jargon"), 58.0, t("colecist = vesícula, ectomia = retirar", "colecist = gallbladder, ectomia = removal")],
  [t("Erro de digitação", "Typos"), 62.2, t("“resonancia” vale", "“resonancia” is fine")],
  [t("Apelidos", "Nicknames"), 63.9, t("“chapa” é raio-X", "“chapa”, a plate, is an X-ray")],
  [t("O que o Brasil mais pede", "What Brazil asks for the most"), 68.1, t("12,8 milhões de itens de outubro de 2025, dos dados abertos da ANS", "12.8 million items from October 2025, from the agency’s open data")],
  [t("O jeito que gente fala", "The way people talk"), 81.5, t("o Claude leu a lista antes e escreveu como alguém pediria cada item", "Claude read the list beforehand and wrote how someone would ask for each item")],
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
      el("p", "", el("span", `mini nota-${p.nota}`, GLIFO[p.nota]), t(` respondeu “${p.disse}”`, ` answered “${p.disse}”`), ...(p.nota === "certo" ? [] : [t(`. O certo era: ${p.era}`, `. The right answer was: ${p.era}`)]), "."),
      el(
        "p",
        "acoes",
        botao("←", t("pergunta anterior", "previous question"), () => vizinha(-1)),
        botao("→", t("próxima pergunta", "next question"), () => vizinha(1)),
        botao(t("Perguntar isto na guia", "Ask this on the form"), "", () => document.dispatchEvent(new CustomEvent("pergunte", { detail: p.p }))),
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
  const erros = (real: 0 | 1) => prova.perguntas.filter((p) => p.real === real && p.nota === "errado").length;
  const quantas = (real: 0 | 1) => prova.perguntas.filter((p) => p.real === real).length;
  $("ressalva-da-parede").replaceChildren(
    el("b", "", t("Ressalva:", "Keep in mind:")),
    t(
      ` nas ${quantas(1)} frases reais ele errou ${erros(1)}, e nas ${quantas(0)} escritas por outro modelo errou ${erros(0)}. A nota é a do dia em que abri as folhas. Parte desses erros já foi corrigida, e só uma folha nova diria a nota de hoje.`,
      ` it got ${erros(1)} of the ${quantas(1)} real phrases wrong, against ${erros(0)} of the ${quantas(0)} written by another model. The score is from the day the sheets were opened. Some of these mistakes are fixed by now, and only a new sheet could tell today’s score.`,
    ),
  );
  mostrar(Math.max(0, prova.perguntas.findIndex((p) => p.nota === "errado")));
}

function comESem(g: NonNullable<Gravacao["comESem"]>): void {
  const linha = (nome: string, p: Placar) => {
    const barra = el("span", "barra");
    for (const [parte, classe] of [
      [p.certo, "certo"],
      [p.errado, "errado"],
    ] as const) {
      const i = el("i", `nota-${classe}`, parte ? String(parte) : "");
      i.style.width = `${(parte / g.perguntas) * 100}%`;
      barra.append(i);
    }
    const regra = t(`número da regra: ${p.regraCerta} de ${g.comRegra}`, `rule number: ${p.regraCerta} of ${g.comRegra}`);
    return el("li", "", el("span", "degrau", el("strong", "", nome), el("small", "", regra)), barra, el("b", "", t(`${p.certo} de ${g.perguntas}`, `${p.certo} of ${g.perguntas}`)));
  };
  const lista = el("ol", "escada placar");
  for (const m of g.modelos) lista.append(linha(t(`${m.nome}, de memória`, `${m.nome}, from memory`), m.sem), linha(t(`${m.nome}, com a lista`, `${m.nome}, with the list`), m.com));
  const dia = g.dia.split("/");
  $("com-e-sem").append(
    el(
      "p",
      "fala",
      t(
        "Cada modelo respondeu duas vezes: de memória e podendo consultar esta lista. O Haiku, o menor, com a lista acertou o mesmo que o Opus, o maior, de memória. Em 10 perguntas a resposta depende de uma regra: citar o número dela é o que dá para mostrar ao plano.",
        "Each model answered twice: from memory, and free to look things up on this list. Haiku, the smallest, with the list scored the same as Opus, the largest, from memory. In 10 questions the answer depends on a rule: its number is what a patient can show to the plan.",
      ),
    ),
    lista,
    el(
      "p",
      "ressalva",
      el("b", "", t("Ressalva:", "Keep in mind:")),
      t(
        ` foi uma rodada só, em ${g.dia}. São ${g.perguntas} perguntas, e 3 a mais ou a menos pode ser sorte. O sorteio é o mesmo que mede a busca, e parte dos erros dele já tinha sido corrigida antes: com a lista, a nota é um teto.`,
        ` this was a single run, on ${dia[2]}-${dia[1]}-${dia[0]}. There are ${g.perguntas} questions, so 3 more or 3 less can be luck. They come from the same draw that measures the search, and some of its mistakes had already been fixed: with the list, the score is a ceiling.`,
      ),
    ),
    el(
      "div",
      "exemplos-do-teste",
      ...g.exemplos.map((e) => {
        const x = emIngles ? e.en : e;
        return el(
          "div",
          "duas-respostas",
          el("p", "pergunta-da-ficha", x.pergunta),
          el("p", "", el("b", "", t(`${e.modelo}, de memória: `, `${e.modelo}, from memory: `)), x.sem),
          el("p", "", el("b", "", t(`${e.modelo}, com a lista: `, `${e.modelo}, with the list: `)), x.com),
          el("p", "miudo", t(`O certo: ${x.verdade}`, `The right answer: ${x.verdade}`)),
        );
      }),
    ),
    ...(emIngles ? [el("p", "miudo", "Questions and answers translated from Portuguese.")] : []),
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
  $("conversa").append(el("p", "miudo", t(`Gravada em ${c.dia}, com o ${c.modelo}. O texto é o que ele escreveu, sem corte.`, `Recorded on ${a}-${m}-${d}, with ${c.modelo}. Uncut, translated from Portuguese.`)), el("div", "falas", ...falas));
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
    $("ficha").textContent = t("As perguntas da prova não carregaram agora.", "The exam questions did not load now.");
  }
}
