/**
 * A página em dois idiomas, escrita uma vez só: `[[português||English]]`, lado a lado no HTML.
 *
 * Quem muda uma frase vê a outra na mesma linha. O servidor monta as duas páginas quando liga.
 */
export type Idioma = "pt" | "en";

export const emIdioma = (html: string, idioma: Idioma): string =>
  html.replace(/\[\[([\s\S]*?)\|\|([\s\S]*?)\]\]/g, (_, pt: string, en: string) => (idioma === "pt" ? pt : en));
