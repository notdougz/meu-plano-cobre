/** Conta quantas perguntas passaram e como terminaram. Nunca o que foi perguntado, nem por quem. */
export class Uso {
  readonly desde = new Date().toISOString();
  readonly #carimbos = new Map<string, number>();
  #pagina = 0;
  #assistente = 0;
  readonly #tempos: number[] = [];

  contar(origem: "pagina" | "assistente", carimbo: string, ms?: number): void {
    if (origem === "pagina") this.#pagina++;
    else this.#assistente++;
    this.#carimbos.set(carimbo, (this.#carimbos.get(carimbo) ?? 0) + 1);
    if (ms === undefined) return;
    this.#tempos.push(ms);
    if (this.#tempos.length > 500) this.#tempos.shift();
  }

  resumo() {
    const emOrdem = [...this.#tempos].sort((a, b) => a - b);
    const p = (q: number) => Number((emOrdem[Math.floor(emOrdem.length * q)] ?? 0).toFixed(1));
    return { desde: this.desde, pela_pagina: this.#pagina, por_assistente: this.#assistente, carimbos: Object.fromEntries(this.#carimbos), ms: { metade: p(0.5), quase_todas: p(0.95) } };
  }
}
