/** O pouco que as duas páginas usam para montar a tela. Nada aqui usa innerHTML. */
export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

export function el<K extends keyof HTMLElementTagNameMap>(nome: K, classe = "", ...filhos: (Node | string)[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(nome);
  if (classe) e.className = classe;
  e.append(...filhos);
  return e;
}

export function link(texto: string, endereco: string): HTMLAnchorElement {
  const a = el("a", "", texto);
  a.href = endereco;
  a.rel = "noreferrer";
  a.target = "_blank";
  return a;
}

export function botao(texto: string, aoClicar: () => void, classe = ""): HTMLButtonElement {
  const b = el("button", classe, texto);
  b.type = "button";
  b.addEventListener("click", aoClicar);
  return b;
}

export const calmo = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
