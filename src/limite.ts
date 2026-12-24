/** Balde de fichas por endereço: gasta uma por pedido e enche de novo com o tempo. */
export class Limite {
  readonly #baldes = new Map<string, { fichas: number; em: number }>();
  readonly cabe: number;
  readonly porSegundo: number;
  readonly maximoDeBaldes: number;

  constructor(cabe: number, porSegundo: number, maximoDeBaldes = 10_000) {
    this.cabe = cabe;
    this.porSegundo = porSegundo;
    this.maximoDeBaldes = maximoDeBaldes;
  }

  /** Devolve 0 quando pode passar, ou quantos segundos esperar. */
  gastar(quem: string, agora = Date.now()): number {
    const b = this.#baldes.get(quem) ?? { fichas: this.cabe, em: agora };
    b.fichas = Math.min(this.cabe, b.fichas + ((agora - b.em) / 1000) * this.porSegundo);
    b.em = agora;
    // reinserir deixa o mais antigo na frente, que é quem sai quando enche
    this.#baldes.delete(quem);
    this.#baldes.set(quem, b);
    if (this.#baldes.size > this.maximoDeBaldes) this.#baldes.delete(this.#baldes.keys().next().value!);
    if (b.fichas < 1) return Math.ceil((1 - b.fichas) / this.porSegundo);
    b.fichas -= 1;
    return 0;
  }
}
