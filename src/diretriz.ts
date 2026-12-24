/** Texto de uma diretriz de utilização, em páginas. A do remédio de câncer tem 90 mil letras. */
import type { Diretriz } from "./tipos.ts";

export const LETRAS_POR_PAGINA = 7000;

export function linhasDaDiretriz(d: Diretriz): string[] {
  if (!d.vigente) return [`Esta diretriz não vale mais${d.revogada_por ? `: revogada pela ${d.revogada_por}` : ""}. O procedimento segue na lista, sem essa limitação.`];
  return d.partes.flatMap((parte) => [
    ...(parte.titulo ? [`## ${parte.numero} ${parte.titulo}`] : []),
    ...(parte.so_no_pdf ? [`(Este trecho só dá para ler no PDF oficial: ${parte.so_no_pdf})`] : []),
    ...parte.texto.map((p) => (p.g ? `### ${p.t}` : `${"  ".repeat(p.n)}${p.m ? `${p.m} ` : ""}${p.t}`)),
    ...(parte.remedios ?? []).map((r) => `- ${r.substancia}${r.localizacao ? ` | ${r.localizacao}` : ""} | ${r.indicacao}`),
    ...(parte.tabela ?? []).map((linha) => linha.join(" | ")),
  ]);
}

export interface PaginaDaDiretriz {
  numero: string;
  titulo: string;
  vigente: boolean;
  /** página do anexo oficial, para conferir */
  paginaNoPdf: number;
  pagina: number;
  paginas: number;
  texto: string;
}

/** Corta sempre no fim de uma linha, para nenhum critério ficar pela metade. */
export function paginaDaDiretriz(d: Diretriz, pagina = 1): PaginaDaDiretriz | undefined {
  const paginas: string[] = [""];
  for (const linha of linhasDaDiretriz(d)) {
    if (paginas.at(-1)!.length && paginas.at(-1)!.length + linha.length > LETRAS_POR_PAGINA) paginas.push("");
    paginas[paginas.length - 1] += `${linha}\n`;
  }
  const texto = paginas[pagina - 1]?.trim();
  if (texto === undefined) return undefined;
  return { numero: d.numero, titulo: d.titulo, vigente: d.vigente, paginaNoPdf: d.pagina, pagina, paginas: paginas.length, texto };
}
