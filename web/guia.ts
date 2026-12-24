/** Preenche os campos da guia com a resposta do servidor. */
import type { Norma } from "../src/normas.ts";
import type { ItemPublico, RespostaPublica } from "../src/resposta.ts";
import type { Urgencia } from "../src/urgencia.ts";
import { tintaDe } from "./carimbo.ts";
import { temCarta } from "./carta.ts";
import { carimboEmIngles, emIngles, LINGUA, t, URGENCIA_EM_INGLES } from "./idioma.ts";

export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

/** cria um elemento já com texto; nada aqui usa innerHTML */
export function el<K extends keyof HTMLElementTagNameMap>(nome: K, classe = "", ...filhos: (Node | string)[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(nome);
  if (classe) e.className = classe;
  e.append(...filhos);
  return e;
}

const NOMES: Record<string, string> = {
  ambulatorial: t("consultas e exames", "visits and exams"),
  hospitalar: t("internação", "hospital stay"),
  "hospitalar-com-parto": t("internação e parto", "hospital stay and childbirth"),
  odontologico: t("dentista", "dentist"),
};

const calmo = matchMedia("(prefers-reduced-motion: reduce)");
const campo = {
  resposta: $("resposta"),
  rotuloNome: $("rotulo-nome"),
  rotuloRegra: $("rotulo-regra"),
  rotuloResumo: $("rotulo-resumo"),
  socorro: $("socorro"),
  nome: $("nome"),
  pedacos: $("pedacos"),
  opcoes: $("opcoes"),
  codigo: $("codigo"),
  regra: $("regra"),
  planos: $("planos"),
  prazo: $("prazo"),
  carencia: $("carencia"),
  resumo: $("resumo"),
  extra: $("extra"),
  acoes: $("acoes"),
  tempo: $("tempo"),
};

const NA_LISTA_SE_CHAMA = t("Na lista da ANS, isso se chama", "On the official list, this is called");
let digitando = 0;

/** bate as letras na máquina, até 340 ms no total */
function datilografar(onde: HTMLElement, texto: string): void {
  clearInterval(digitando);
  onde.classList.toggle("comprido", texto.length > 120 && texto.length <= 220);
  onde.classList.toggle("enorme", texto.length > 220);
  if (onde.dataset.texto === texto) return;
  onde.dataset.texto = texto;
  if (calmo.matches || texto.length < 3) {
    onde.textContent = texto;
    return;
  }
  // o texto inteiro já ocupa o lugar, para o resto da guia não pular enquanto as letras saem
  const falta = el("span", "falta", texto);
  const feito = el("span");
  onde.replaceChildren(feito, falta);
  const passo = Math.max(1, Math.ceil(texto.length / 22));
  let ate = 0;
  digitando = window.setInterval(() => {
    ate = Math.min(texto.length, ate + passo);
    feito.textContent = texto.slice(0, ate);
    falta.textContent = texto.slice(ate);
    if (ate === texto.length) clearInterval(digitando);
  }, 15);
}

export function link(texto: string, endereco: string): HTMLAnchorElement {
  const a = el("a", "", texto);
  a.href = endereco;
  a.rel = "noreferrer";
  a.target = "_blank";
  return a;
}

const casas = (codigo: string) => el("span", "numero", ...[...codigo].map((n) => el("span", "", n)));

const dia = (iso: string) => iso.split("-").reverse().join("/");
export const minusculo = (titulo: string) => (titulo === titulo.toUpperCase() ? titulo.charAt(0) + titulo.slice(1).toLowerCase() : titulo);

function botao(texto: string, aoClicar: () => void, classe = ""): HTMLButtonElement {
  const b = el("button", classe, texto);
  b.type = "button";
  b.addEventListener("click", aoClicar);
  return b;
}

function pedacosDoNome(item: ItemPublico): HTMLElement[] {
  return item.palavras.slice(0, 4).map((p) =>
    el(
      "span",
      "palavra",
      ...p.pecas.map((peca) => {
        const e = el("span", peca.quer ? "peca" : "peca muda", el("b", "", peca.pedaco));
        if (peca.quer) e.append(el("span", "", peca.quer));
        return e;
      }),
    ),
  );
}

function codigosDoItem(item: ItemPublico): void {
  const mostrar = (todos: boolean) => {
    const visiveis = todos ? item.codigos : item.codigos.slice(0, 1);
    campo.codigo.replaceChildren(
      ...visiveis.map((c) => {
        const e = el("span", "codigo-inteiro", casas(c.codigo));
        e.setAttribute("aria-label", `${t("código", "code")} ${c.codigo}`);
        if (todos) e.append(el("small", "", c.termo));
        return e;
      }),
    );
    const mais = item.codigos.length - 1;
    if (mais > 0 && !todos) campo.codigo.append(botao(t(`mais ${mais}`, `${mais} more`), () => mostrar(true), "mais-codigos"));
    campo.codigo.classList.toggle("todos", todos);
  };
  mostrar(false);
  if (!item.codigos.length) campo.codigo.textContent = t("sem código", "no code");
}

export interface AoAgir {
  lerRegra(regra: NonNullable<ItemPublico["regra"]>): void;
  copiar(botao: HTMLButtonElement, r: RespostaPublica): void;
  escolher(item: ItemPublico): void;
  voltar(): void;
}

const lerNorma = (n: Norma) => link(/^ST[FJ]/.test(n.fonte.nome) ? t("Ler a decisão", "Read the ruling") : n.fonte.nome.startsWith("Lei") ? t("Ler a lei", "Read the law") : t("Ler a norma", "Read the regulation"), n.fonte.url);

function acoes(r: RespostaPublica, agir: AoAgir, veioDaLista: boolean): void {
  const regra = r.certeza === "carimbo" ? r.itens[0]?.regra : undefined;
  const copiar = botao(t("Copiar para mandar ao plano", "Copy the request letter, in Portuguese"), () => agir.copiar(copiar, r));
  campo.acoes.replaceChildren(
    ...(regra ? [botao(t(`Ler a regra ${regra.numero}`, `Read rule ${regra.numero}`), () => agir.lerRegra(regra))] : []),
    ...(temCarta(r) ? [copiar] : []),
    ...(r.norma ? [lerNorma(r.norma)] : []),
    ...(veioDaLista ? [botao(t("Voltar às opções", "Back to the options"), () => agir.voltar())] : []),
  );
}

/** A lei ou a decisão. O que precisa ser provado fica sempre à vista: é a parte que muda a vida de quem ouviu um não. */
function daNorma(n: Norma, inteira: boolean): HTMLElement[] {
  return [
    ...(inteira ? [el("p", "", el("b", "", `${n.titulo}. `), n.texto)] : []),
    ...(n.criterios ? [el("ul", "criterios", ...n.criterios.map((c) => el("li", "", c)))] : []),
    ...(n.depois ? [el("p", "", n.depois)] : []),
    ...(inteira || n.outraFonte ? [el("p", "fonte", `${t("Fonte", "Source")}: ${[...(inteira ? [n.fonte] : []), ...(n.outraFonte ? [n.outraFonte] : [])].map((f) => `${f.nome}, ${f.onde}`).join("; ")}.`)] : []),
  ];
}

/** Telefone antes de plano. Aqui nada bate, treme ou é datilografado. */
function socorrer(u: Urgencia): void {
  const { titulo, texto } = emIngles ? URGENCIA_EM_INGLES[u.id]! : u;
  campo.socorro.replaceChildren(
    el("h2", "", titulo),
    el("p", "", texto),
    el(
      "p",
      "telefones",
      ...u.telefones.map((f) => {
        const a = el("a", "", el("b", "", f.numero), ` ${f.nome}`);
        a.href = `tel:${f.numero}`;
        a.setAttribute("aria-label", t(`Ligar para ${f.numero}, ${f.nome}, ${f.quando}`, `Call ${f.numero}, ${f.nome}, free, 24 hours`));
        return a;
      }),
      el("span", "", t("de graça, 24 horas", "free, 24 hours")),
    ),
  );
  campo.socorro.hidden = false;
}

function limpar(): void {
  campo.pedacos.replaceChildren();
  campo.opcoes.replaceChildren();
  campo.opcoes.hidden = true;
  campo.nome.hidden = false;
  campo.extra.replaceChildren();
  campo.acoes.replaceChildren();
  campo.socorro.hidden = true;
  if (emIngles) $("em-ingles").textContent = "";
  campo.rotuloResumo.textContent = t("O que isso quer dizer", "What it means");
  for (const c of [campo.codigo, campo.regra, campo.planos, campo.prazo, campo.carencia]) c.textContent = "";
}

export function emBranco(): void {
  limpar();
  campo.resposta.dataset.tipo = "vazio";
  campo.rotuloNome.textContent = NA_LISTA_SE_CHAMA;
  delete campo.nome.dataset.texto;
  campo.nome.textContent = "";
  campo.resumo.textContent = "";
  campo.tempo.textContent = "";
}

export function comErro(texto: string, tentar?: () => void): void {
  emBranco();
  campo.resposta.dataset.tipo = "erro";
  campo.resumo.textContent = texto;
  if (tentar) campo.acoes.replaceChildren(botao(t("Tentar de novo", "Try again"), tentar));
}

function preencherItem(item: ItemPublico): void {
  datilografar(campo.nome, item.nome);
  campo.pedacos.replaceChildren(...pedacosDoNome(item));
  codigosDoItem(item);
  if (item.regra) campo.regra.replaceChildren(t(`nº ${item.regra.numero}, `, `no. ${item.regra.numero}, `), link(t(`página ${item.regra.pagina}`, `page ${item.regra.pagina}`), item.regra.url));
  else campo.regra.textContent = item.situacao === "fora" ? t("não está na lista", "not on the list") : t("sem condição extra", "no extra condition");
  const planos = item.planos.filter((p) => p !== "referencia").map((p) => NOMES[p]!);
  campo.planos.textContent = planos.length ? planos.join(", ") : t("nenhum", "none");
  campo.prazo.replaceChildren(...(item.prazo ? [t(`${item.prazo.dias} dias úteis`, `${item.prazo.dias} business days`)] : [t("não se aplica", "does not apply")]));
  campo.carencia.replaceChildren(...(item.carencia ? [t(`${item.carencia.dias} dias`, `${item.carencia.dias} days`), el("small", "", t(" (urgência, 24 horas)", " (emergencies, 24 hours)"))] : [t("não se aplica", "does not apply")]));
  if (item.valeDesde) campo.regra.append(el("small", "", t(` vale a partir de ${dia(item.valeDesde)}`, ` in force from ${dia(item.valeDesde)}`)));
}

/** Mostra a resposta inteira, menos o carimbo, que cai depois. */
export function preencher(r: RespostaPublica & { ms?: number }, agir: AoAgir, veioDaLista = false): void {
  limpar();
  const [item] = r.itens;
  campo.rotuloRegra.textContent = r.certeza === "norma" ? t("Base legal", "Legal basis") : t("Regra da ANS", "Rule");
  const ms = r.ms?.toLocaleString(LINGUA, { maximumFractionDigits: 1 });
  campo.tempo.textContent = ms === undefined ? "" : t(`Respondido em ${ms} ms`, `Answered in ${ms} ms`);
  campo.resposta.dataset.tipo = r.certeza;
  campo.resumo.textContent = r.certeza === "urgencia" ? "" : r.resumo;
  if (emIngles) $("em-ingles").textContent = r.certeza === "urgencia" ? "Later, about the plan: emergency care is covered. The longest wait for a new member is 24 hours." : carimboEmIngles(r.carimbo);
  if (r.urgencia) socorrer(r.urgencia);
  if (r.norma) campo.extra.replaceChildren(...daNorma(r.norma, r.certeza !== "norma"));
  acoes(r, agir, veioDaLista);

  if (r.certeza === "urgencia") {
    campo.rotuloResumo.textContent = t("Depois, sobre o plano", "Later, about the plan");
  } else if (r.certeza === "norma" && r.norma) {
    campo.rotuloNome.textContent = t("Quem responde é a lei ou a Justiça", "The law or the courts answer this one");
    datilografar(campo.nome, r.norma.titulo);
    campo.regra.textContent = `${r.norma.fonte.nome}, ${r.norma.fonte.onde}`;
  } else if (r.certeza === "carimbo" && item) {
    campo.rotuloNome.textContent = item.situacao === "fora" ? t("Nome oficial do que você perguntou", "Official name of what you asked") : NA_LISTA_SE_CHAMA;
    preencherItem(item);
  } else {
    const achei = r.certeza === "escolha";
    campo.rotuloNome.textContent = achei ? t("Qual destes está no pedido?", "Which one is on the doctor’s order?") : r.itens.length ? t("O mais parecido na lista (provavelmente não é isto)", "The closest on the list (probably not this)") : NA_LISTA_SE_CHAMA;
    campo.nome.hidden = r.itens.length > 0;
    delete campo.nome.dataset.texto;
    campo.nome.textContent = t("não achei", "not found");
    campo.opcoes.hidden = !r.itens.length;
    campo.opcoes.replaceChildren(
      ...r.itens.slice(0, achei ? 6 : 3).map((i) => {
        const b = botao("", () => agir.escolher(i));
        b.append(el("span", "", i.nome, ...(i.lugar ? [el("small", "", i.lugar)] : [])), el("span", `mini tinta-${tintaDe(i.carimbo)}`, i.carimbo));
        return el("li", "", b);
      }),
    );
  }
}

/** Uma frase para quem usa leitor de tela, no lugar do carimbo e das letras batendo. */
export function emFrase(r: RespostaPublica): string {
  if (r.certeza === "urgencia") {
    const { titulo, texto } = emIngles ? URGENCIA_EM_INGLES[r.urgencia!.id]! : r.urgencia!;
    return `${titulo}. ${texto}`;
  }
  const nome = r.certeza === "norma" ? r.norma!.titulo : r.certeza === "carimbo" ? r.itens[0]!.nome : "";
  return `${r.carimbo.toLowerCase()}. ${emIngles ? `${carimboEmIngles(r.carimbo)} ` : ""}${nome ? `${nome}. ` : ""}${r.resumo}`;
}
