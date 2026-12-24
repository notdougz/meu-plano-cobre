/**
 * O relógio da página.
 *
 * Com `?filme=1` o tempo só anda quando alguém chama `avancar(ms)`. Serve para gravar vídeo quadro a
 * quadro: cada foto sai no instante certo, por mais lenta que seja a máquina que grava.
 */
export const filme = typeof location !== "undefined" && new URLSearchParams(location.search).get("filme") === "1";

let hora = 0;
let fila: { quando: number; pronto: () => void }[] = [];
let ocupado = 0;
const comecou = new Map<Animation, number>();

export const agora = () => (filme ? hora : performance.now());

export const esperar = (ms: number): Promise<void> =>
  new Promise((pronto) => {
    if (filme) fila.push({ quando: hora + Math.max(0, ms), pronto });
    else setTimeout(pronto, ms);
  });

/** Enquanto a rede responde, o relógio do filme fica parado. */
export async function semContar<T>(trabalho: Promise<T>): Promise<T> {
  ocupado++;
  try {
    return await trabalho;
  } finally {
    ocupado--;
  }
}

const respirar = () => new Promise<void>((pronto) => setTimeout(pronto, 0));

async function assentar(): Promise<void> {
  do await respirar();
  while (ocupado);
  await respirar();
}

/** Toda animação da página, em CSS ou em código, anda pelo mesmo relógio. */
function animar(): void {
  for (const a of document.getAnimations()) {
    if (!comecou.has(a)) {
      a.pause();
      comecou.set(a, hora);
    }
    const passou = hora - comecou.get(a)!;
    if (passou >= Number(a.effect!.getComputedTiming().endTime)) a.finish();
    else a.currentTime = passou;
  }
}

export async function avancar(ms: number): Promise<number> {
  const fim = hora + ms;
  await assentar();
  animar();
  for (;;) {
    const proxima = fila.reduce<(typeof fila)[number] | undefined>((a, b) => (!a || b.quando < a.quando ? b : a), undefined);
    hora = proxima && proxima.quando <= fim ? proxima.quando : fim;
    animar();
    if (!proxima || proxima.quando > fim) break;
    fila = fila.filter((x) => x !== proxima);
    proxima.pronto();
    await assentar();
    animar();
  }
  await assentar();
  return hora;
}

if (filme) {
  document.documentElement.classList.add("filme");
  Object.assign(window, { avancar });
}
