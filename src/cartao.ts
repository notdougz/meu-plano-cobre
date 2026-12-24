/** Junta o cartão em um arquivo só. Ele roda isolado dentro do assistente e não pode buscar nada fora. */
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { PLANOS } from "./cobertura.ts";
import { rol } from "./dados.ts";

/** O anexo com as regras. É o mesmo arquivo de pipeline/fontes.json. */
const REGRAS = `${rol.versao.pagina}/Anexo_II_DUT_2021_RN_465.2021_RN682.2026.pdf`;

const ler = (nome: string) => readFileSync(new URL(`../web/cartao/${nome}`, import.meta.url), "utf8");

export function montarCartao(): string {
  const base = {
    lista: rol.versao.lista,
    publicado: rol.versao.publicado.split("-").reverse().join("/"),
    pagina: rol.versao.pagina,
    regras: REGRAS,
    planos: Object.fromEntries(Object.entries(PLANOS).map(([k, p]) => [k, p.nome])),
    letras: JSON.parse(ler("letras.json")) as unknown,
  };
  // sem função no replace, um "$&" no meio do código viraria outra coisa
  return ler("cartao.html")
    .replace("/*ESTILO*/", () => ler("cartao.css"))
    .replace("/*BASE*/", () => JSON.stringify(base).replaceAll("<", "\\u003c"))
    .replace("/*PROGRAMA*/", () => stripTypeScriptTypes(ler("cartao.ts")));
}
