/** Preenche os campos da guia com a resposta do servidor. */
import type { ItemPublico, RespostaPublica } from "../src/resposta.ts";
import { tintaDe } from "./carimbo.ts";

export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

/** cria um elemento já com texto; nada aqui usa innerHTML */
export function el<K extends keyof HTMLElementTagNameMap>(nome: K, classe = "", ...filhos: (Node | string)[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(nome);
  if (classe) e.className = classe;
  e.append(...filhos);
  return e;
}

const NOMES: Record<string, string> = {
  ambulatorial: "consultas e exames",
  hospitalar: "internação",
  "hospitalar-com-parto": "internação e parto",
  odontologico: "dentista",
};

const calmo = matchMedia("(prefers-reduced-motion: reduce)");
const campo = {
  resposta: $("resposta"),
  rotuloNome: $("rotulo-nome"),
  rotuloRegra: $("rotulo-regra"),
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
        e.setAttribute("aria-label", `código ${c.codigo}`);
        if (todos) e.append(el("small", "", c.termo));
        return e;
      }),
    );
    const mais = item.codigos.length - 1;
    if (mais > 0 && !todos) campo.codigo.append(botao(`mais ${mais}`, () => mostrar(true), "mais-codigos"));
    campo.codigo.classList.toggle("todos", todos);
  };
  mostrar(false);
  if (!item.codigos.length) campo.codigo.textContent = "sem código";
}

export interface AoAgir {
  lerRegra(numero: string): void;
  copiar(botao: HTMLButtonElement, item: ItemPublico): void;
  escolher(item: ItemPublico): void;
  voltar(): void;
}

function acoesDoItem(item: ItemPublico, agir: AoAgir, veioDaLista: boolean): void {
  const botoes: HTMLElement[] = [];
  if (item.regra) botoes.push(botao(`Ler a regra ${item.regra.numero}`, () => agir.lerRegra(item.regra!.numero)));
  // plano errado não ganha pedido pronto: a lista não obriga aquele plano
  if (item.noSeuPlano !== false && (item.situacao === "na-lista" || item.situacao === "com-regra")) {
    const b = botao("Copiar para mandar ao plano", () => agir.copiar(b, item));
    botoes.push(b);
  }
  if (veioDaLista) botoes.push(botao("Voltar às opções", () => agir.voltar()));
  campo.acoes.replaceChildren(...botoes);
}

/** Os cinco requisitos do Supremo (ADI 7265), fechados até alguém querer ler. */
function foraDaLista(): HTMLElement {
  const d = el(
    "details",
    "supremo",
    el("summary", "", "E se o médico insistir? O Supremo deixou uma porta aberta."),
    el("p", "", "Desde setembro de 2025 (ADI 7265), o plano ainda tem que cobrir o que está fora da lista quando as cinco coisas acontecem juntas:"),
  );
  const ul = el("ul");
  for (const r of [
    "o médico ou dentista que trata a pessoa pediu",
    "a ANS não negou a inclusão nem está analisando",
    "não existe alternativa adequada na lista",
    "há prova científica forte de que funciona e é seguro",
    "tem registro na Anvisa",
  ])
    ul.append(el("li", "", r));
  d.append(ul);
  return d;
}

function limpar(): void {
  campo.pedacos.replaceChildren();
  campo.opcoes.replaceChildren();
  campo.opcoes.hidden = true;
  campo.nome.hidden = false;
  campo.extra.replaceChildren();
  campo.acoes.replaceChildren();
  for (const c of [campo.codigo, campo.regra, campo.planos, campo.prazo, campo.carencia]) c.textContent = "";
}

export function emBranco(): void {
  limpar();
  campo.resposta.dataset.tipo = "vazio";
  campo.rotuloNome.textContent = "Na lista da ANS, isso se chama";
  delete campo.nome.dataset.texto;
  campo.nome.textContent = "";
  campo.resumo.textContent = "";
  campo.tempo.textContent = "";
}

export function comErro(texto: string, tentar?: () => void): void {
  emBranco();
  campo.resposta.dataset.tipo = "erro";
  campo.resumo.textContent = texto;
  if (tentar) campo.acoes.replaceChildren(botao("Tentar de novo", tentar));
}

function preencherItem(item: ItemPublico): void {
  datilografar(campo.nome, item.nome);
  campo.pedacos.replaceChildren(...pedacosDoNome(item));
  codigosDoItem(item);
  campo.regra.textContent = item.regra ? `nº ${item.regra.numero}, página ${item.regra.pagina}` : item.situacao === "fora" ? "não está na lista" : "sem condição extra";
  const planos = item.planos.filter((p) => p !== "referencia").map((p) => NOMES[p]!);
  campo.planos.textContent = planos.length ? planos.join(", ") : "nenhum";
  campo.prazo.replaceChildren(...(item.prazo ? [`${item.prazo.dias} dias úteis`] : ["não se aplica"]));
  campo.carencia.replaceChildren(...(item.carencia ? [`${item.carencia.dias} dias`, el("small", "", " (urgência, 24 horas)")] : ["não se aplica"]));
  if (item.valeDesde) campo.regra.append(el("small", "", ` vale a partir de ${dia(item.valeDesde)}`));
}

/** Mostra a resposta inteira. Devolve a linha miúda que vai dentro do carimbo. */
export function preencher(r: RespostaPublica & { ms?: number }, agir: AoAgir, veioDaLista = false): string {
  limpar();
  campo.rotuloRegra.textContent = r.certeza === "norma" ? "Base legal" : "Regra da ANS";
  const hoje = new Date().toLocaleDateString("pt-BR");
  campo.tempo.textContent = r.ms === undefined ? "" : `Respondido em ${r.ms.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} ms`;
  campo.resposta.dataset.tipo = r.certeza;
  campo.resumo.textContent = r.resumo;

  if (r.certeza === "norma" && r.norma) {
    campo.rotuloNome.textContent = "Não é item da lista. É regra";
    datilografar(campo.nome, r.norma.titulo);
    const link = el("a", "", `Ler na ${r.norma.fonte.nome}`);
    link.href = r.norma.fonte.url;
    link.rel = "noreferrer";
    link.target = "_blank";
    campo.acoes.replaceChildren(link);
    campo.regra.textContent = `${r.norma.fonte.nome}, ${r.norma.fonte.onde}`;
    return `ANS · ${hoje}`;
  }

  if (r.certeza === "escolha" || r.certeza === "nao-achei") {
    const achei = r.certeza === "escolha";
    campo.rotuloNome.textContent = achei ? "Qual destes está no pedido?" : r.itens.length ? "O mais parecido na lista (provavelmente não é isto)" : "Na lista da ANS, isso se chama";
    campo.nome.hidden = r.itens.length > 0;
    delete campo.nome.dataset.texto;
    campo.nome.textContent = "não achei";
    campo.opcoes.hidden = !r.itens.length;
    campo.opcoes.replaceChildren(
      ...r.itens.slice(0, achei ? 6 : 3).map((item) => {
        const b = botao("", () => agir.escolher(item));
        b.append(el("span", "", item.nome), el("span", `mini tinta-${tintaDe(item.carimbo)}`, item.carimbo));
        return el("li", "", b);
      }),
    );
    if (achei && r.norma) campo.extra.replaceChildren(el("p", "", `${r.norma.titulo}: ${r.norma.texto} (${r.norma.fonte.nome}, ${r.norma.fonte.onde})`));
    return `ANS · ${hoje}`;
  }

  const item = r.itens[0]!;
  campo.rotuloNome.textContent = item.situacao === "fora" ? "Nome oficial do que você perguntou" : "Na lista da ANS, isso se chama";
  preencherItem(item);
  acoesDoItem(item, agir, veioDaLista);
  if (item.situacao === "fora") campo.extra.replaceChildren(foraDaLista());
  if (item.regra && r.carimbo !== "NÃO NESTE PLANO") return `REGRA ${item.regra.numero} · ${hoje}`;
  return `ANS · ${hoje}`;
}

/** Uma frase para quem usa leitor de tela, no lugar do carimbo e das letras batendo. */
export function emFrase(r: RespostaPublica): string {
  const nome = r.certeza === "norma" ? r.norma!.titulo : r.certeza === "carimbo" ? r.itens[0]!.nome : "";
  return `${r.carimbo.toLowerCase()}. ${nome ? `${nome}. ` : ""}${r.resumo}`;
}
