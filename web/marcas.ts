/**
 * O pouco de Markdown que o Claude usa numa conversa: parágrafo, **negrito**, lista com traço e lista
 * numerada. Devolve só dados, e quem desenha cria os elementos um por um. Nenhum HTML do texto passa.
 */
export type Trecho = { texto: string; forte: boolean };
export type Bloco = { tipo: "p" | "ul" | "ol"; linhas: Trecho[][] };

const trechos = (linha: string): Trecho[] =>
  linha
    .split(/(\*\*[^*]+\*\*)/)
    .filter(Boolean)
    .map((t) => (/^\*\*[^*]+\*\*$/.test(t) ? { texto: t.slice(2, -2), forte: true } : { texto: t, forte: false }));

export function lerMarcas(texto: string): Bloco[] {
  const blocos: Bloco[] = [];
  let atual: Bloco | undefined;
  for (const linha of texto.split("\n")) {
    if (!linha.trim()) {
      atual = undefined;
      continue;
    }
    const [, traco, numerada] = /^\s*(?:[-*]\s+(.+)|\d+[.)]\s+(.+))$/.exec(linha) ?? [];
    const tipo = traco ? "ul" : numerada ? "ol" : "p";
    if (atual?.tipo !== tipo) blocos.push((atual = { tipo, linhas: [] }));
    atual.linhas.push(trechos(traco ?? numerada ?? linha));
  }
  return blocos;
}
