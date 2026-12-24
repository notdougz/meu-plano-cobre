/**
 * Busca lexical feita para nome de procedimento.
 *
 * BM25 com campos (nome oficial, termos da TUSS, tradução do mediquês, jeito de falar), mais
 * quatro coisas que o BM25 sozinho não tem:
 *
 * - ideias em vez de palavras: apelido e nome oficial contam uma vez só;
 * - cobertura: quanto da pergunta apareceu no resultado;
 * - encaixe: quanto do resultado estava na pergunta. "Implante de silicone" cabe inteiro em
 *   "implante de silicone intravítreo", mas a pessoa não falou em olho;
 * - uso: o quanto o Brasil pede aquilo.
 *
 * Cobertura e encaixe seguram o carimbo. Se metade da pergunta não apareceu em lugar nenhum,
 * a resposta certa é "não achei", e não o vizinho mais parecido.
 */
import { traduzirLugar, traduzirParaBusca } from "./mediques.ts";
import { SINONIMOS } from "./sinonimos.ts";
import { distancia, parente, termos, termosDaPergunta } from "./texto.ts";
import type { Rol, Segmento } from "./tipos.ts";

export interface Achado {
  tipo: "procedimento" | "codigo-fora";
  /** id do procedimento ou código TUSS */
  id: string;
  nome: string;
  pontos: number;
  /** 0 a 1: quanto da pergunta este resultado responde. */
  cobertura: number;
  /** 0 a 1: quanto do nome (ou do apelido mais parecido) estava na pergunta. */
  encaixe: number;
  /** o que o nome diz e a pessoa não disse: em "ressonância", o "perna" de "ressonância de perna" */
  sobra: string[];
  /** quantas vezes o Brasil fez isso em um mês, pelos dados abertos da ANS */
  vezes: number;
}

interface Documento {
  tipo: Achado["tipo"];
  id: string;
  nome: string;
  segmentos: Segmento[];
  /** log do número de atendimentos reais, de 0 a 1 */
  uso: number;
  vezes: number;
  tamanhos: number[];
  /** cada nome que este procedimento atende, já em termos */
  faces: string[][];
}

export interface Ajustes {
  pesos: number[];
  achatamento: number[];
  k1: number;
  forcaDaCobertura: number;
  forcaDoUso: number;
  penaDoFora: number;
  forcaDoEncaixe: number;
  usarMediques: boolean;
  usarSinonimos: boolean;
  usarErros: boolean;
  usarFala: boolean;
}

export const AJUSTES: Ajustes = {
  // nome oficial, termos da TUSS, tradução do mediquês, subgrupo, começo do nome, tradução do começo, fala
  pesos: [2.6, 1.2, 0.9, 0.3, 2, 1.4, 2],
  achatamento: [0.5, 0.7, 0.5, 0.2, 0.3, 0.3, 0.5],
  k1: 1.3,
  forcaDaCobertura: 1.8,
  forcaDoUso: 0.3,
  penaDoFora: 0.85,
  forcaDoEncaixe: 1,
  usarMediques: true,
  usarSinonimos: true,
  usarErros: true,
  usarFala: true,
};

/** Em nome de procedimento, o que ele é vem antes do parêntese, do traço e do "com". */
const comeco = (nome: string): string => nome.split(/[(\[,;:]|\s[-–]\s|\s(?:com|para|por|inclui|incluindo|em|e\/ou)\s/)[0]!;

/** "(BERA)" no fim do nome oficial é como todo mundo chama o exame. */
const siglas = (nome: string): string[] => [...nome.matchAll(/\(([A-Z][A-Z0-9-]{1,11})\)/g)].map((m) => m[1]!);

/** "Com ou sem colangiografia" não é detalhe: os dois jeitos cabem no mesmo nome. */
const TANTO_FAZ = /\b(com ou sem|e\/ou|inclui|incluindo|exceto|qualquer|por videolaparoscopia ou)\b.*$/i;
/** Palavras de todo nome oficial, que não dizem de qual se fala. */
const GENERICAS = new Set(termos("tratamento cirurgico cirurgia clinico procedimento consulta avaliacao sessao total completo simples convencional geral pesquisa dosagem determinacao rotina paciente receptor doador medico"));

const FINALISTAS = 60;
const PALAVRA_VAGA = 12;

type Alternativa = string[];
interface Ideia {
  alternativas: Alternativa[];
  /** 0 a 1: "exame" e "cirurgia" quase não ajudam a escolher */
  forca: number;
  /** 0 a 1: palavra corrigida vale menos que palavra certa, senão "tatuagem" vira "titulagem" */
  confianca: number;
  /** o que a pessoa escreveu, para explicar o resultado */
  escrito: string;
}

interface Regra {
  gatilho: string[];
  alternativas: Alternativa[];
}

/** Palavras que toda pergunta tem e que quase não separam um procedimento do outro. */
const FRACAS = new Map(
  Object.entries({
    exame: 0.25, teste: 0.4, cirurgia: 0.35, operacao: 0.35, operar: 0.35, tratamento: 0.3, tratar: 0.3, procedimento: 0.2, tirar: 0.5, retirar: 0.5,
    remover: 0.5, medir: 0.3, sangue: 0.4, dentista: 0.3, hospital: 0.2, crianca: 0.3, bebe: 0.4, adulto: 0.2, aparelho: 0.6, maquina: 0.3, doenca: 0.2,
    cancer: 0.6, dor: 0.3, problema: 0.2, sessao: 0.6, consulta: 0.8, remedio: 0.6, corpo: 0.3,
  }).map(([p, f]) => [termos(p)[0]!, f]),
);

const REGRAS: Regra[] = SINONIMOS.flatMap(([popular, oficial]) => {
  const alternativas = oficial.split("|").map(termos);
  return popular.split("|").map((p) => ({ gatilho: termos(p), alternativas }));
}).sort((a, b) => b.gatilho.length - a.gatilho.length);

export class Busca {
  readonly #docs: Documento[] = [];
  /** termo -> [documento, campo, vezes, ...] */
  readonly #listas = new Map<string, number[]>();
  readonly #quantos = new Map<string, number>();
  readonly #medias: number[] = [];
  readonly #porTamanho = new Map<number, string[]>();
  readonly #parentes = new Map<string, string[]>();
  readonly #codigos = new Map<string, { id: string; tipo: Achado["tipo"] }[]>();
  readonly #a: Ajustes;

  constructor(rol: Rol, frequencia: Record<string, number>, fala: Record<string, string[]>, ajustes: Partial<Ajustes> = {}) {
    this.#a = { ...AJUSTES, ...ajustes };
    const falas = (id: string) => (this.#a.usarFala ? (fala[id] ?? []) : []);
    const termosPorId = new Map<string, string[]>();
    const usoPorId = new Map<string, number>();
    for (const t of rol.tuss) {
      const n = frequencia[t.codigo] ?? 0;
      for (const id of t.ids) {
        termosPorId.set(id, [...(termosPorId.get(id) ?? []), t.termo]);
        usoPorId.set(id, (usoPorId.get(id) ?? 0) + n);
      }
      const destinos = t.coberto ? t.ids.map((id) => ({ id, tipo: "procedimento" as const })) : [{ id: t.codigo, tipo: "codigo-fora" as const }];
      this.#codigos.set(t.codigo, destinos);
    }
    const teto = Math.log1p(2_000_000);
    for (const p of rol.procedimentos) {
      const tuss = termosPorId.get(p.id) ?? [];
      this.#indexar(
        { tipo: "procedimento", id: p.id, nome: p.nome, segmentos: p.segmentos, uso: Math.log1p(usoPorId.get(p.id) ?? 0) / teto, vezes: usoPorId.get(p.id) ?? 0, tamanhos: [], faces: [] },
        [
          p.nome,
          tuss.join(" "),
          this.#popular(p.nome),
          `${p.subgrupo} ${this.#a.usarMediques ? traduzirLugar(p.subgrupo) : ""}`,
          comeco(p.nome),
          this.#popular(comeco(p.nome)),
          falas(p.id).join(" "),
        ],
        [p.nome, comeco(p.nome), ...siglas(p.nome), ...tuss.flatMap((t) => [comeco(t), ...siglas(t)]), ...falas(p.id)],
      );
    }
    for (const t of rol.tuss) {
      if (t.coberto) continue;
      this.#indexar(
        { tipo: "codigo-fora", id: t.codigo, nome: t.termo, segmentos: [], uso: Math.log1p(frequencia[t.codigo] ?? 0) / teto, vezes: frequencia[t.codigo] ?? 0, tamanhos: [], faces: [] },
        [t.termo, "", this.#popular(t.termo), "", comeco(t.termo), this.#popular(comeco(t.termo)), falas(t.codigo).join(" ")],
        [t.termo, comeco(t.termo), ...siglas(t.termo), ...falas(t.codigo)],
      );
    }
    for (let c = 0; c < this.#a.pesos.length; c++) this.#medias.push(this.#docs.reduce((s, d) => s + d.tamanhos[c]!, 0) / this.#docs.length || 1);
    for (const termo of this.#listas.keys()) {
      const n = termo.length;
      this.#porTamanho.set(n, [...(this.#porTamanho.get(n) ?? []), termo]);
      const p = parente(termo);
      if (p) this.#parentes.set(p, [...(this.#parentes.get(p) ?? []), termo]);
    }
  }

  #popular(nome: string): string {
    return this.#a.usarMediques ? traduzirParaBusca(nome).join(" ") : "";
  }

  #indexar(doc: Documento, campos: string[], faces: string[]): void {
    const n = this.#docs.push(doc) - 1;
    doc.faces = [...new Set(faces)].map((f) => [...new Set(termos(f))]).filter((f) => f.length);
    const vistos = new Set<string>();
    campos.forEach((texto, campo) => {
      const conta = new Map<string, number>();
      const ts = termos(texto);
      doc.tamanhos.push(ts.length);
      for (const t of ts) conta.set(t, (conta.get(t) ?? 0) + 1);
      for (const [t, vezes] of conta) {
        let lista = this.#listas.get(t);
        if (!lista) this.#listas.set(t, (lista = []));
        lista.push(n, campo, vezes);
        vistos.add(t);
      }
    });
    for (const t of vistos) this.#quantos.set(t, (this.#quantos.get(t) ?? 0) + 1);
  }

  #raridade(termo: string): number {
    const n = this.#quantos.get(termo) ?? 0;
    return Math.log(1 + (this.#docs.length - n + 0.5) / (n + 0.5));
  }

  /** "ressonancia" escrito "resonansia" ainda tem que achar a ressonância. */
  #consertar(termo: string): { termos: string[]; confianca: number } {
    if (!this.#a.usarErros || termo.length < 5 || /\d/.test(termo) || FRACAS.has(termo)) return { termos: [], confianca: 1 };
    const familia = this.#parentes.get(parente(termo) ?? "");
    if (familia) return { termos: familia.slice(0, 4), confianca: 0.9 };
    const limite = termo.length >= 8 ? 2 : 1;
    let melhor = limite + 1;
    let achados: string[] = [];
    for (let n = termo.length - limite; n <= termo.length + limite; n++) {
      for (const candidato of this.#porTamanho.get(n) ?? []) {
        const d = distancia(termo, candidato, Math.min(limite, melhor));
        if (d < melhor) {
          melhor = d;
          achados = [candidato];
        } else if (d === melhor && d <= limite) achados.push(candidato);
      }
    }
    achados.sort((x, y) => (this.#quantos.get(y) ?? 0) - (this.#quantos.get(x) ?? 0));
    return { termos: achados.slice(0, 3), confianca: melhor === 1 ? 0.95 : 0.65 };
  }

  /** Troca palavras soltas por ideias: apelido e nome oficial viram alternativas da mesma coisa. */
  ideias(pergunta: string): Ideia[] {
    const todos = termos(pergunta);
    const uteis = new Set(termosDaPergunta(pergunta));
    const usados = new Array<boolean>(todos.length).fill(false);
    const saida: { em: number; ideia: Ideia }[] = [];
    if (this.#a.usarSinonimos) {
      for (const { gatilho, alternativas } of REGRAS) {
        const n = gatilho.length;
        for (let i = 0; i + n <= todos.length; i++) {
          if (!gatilho.every((g, j) => !usados[i + j] && (todos[i + j] === g || this.#parecidas(todos[i + j]!, g)))) continue;
          usados.fill(true, i, i + n);
          const escrito = todos.slice(i, i + n);
          saida.push({ em: i, ideia: { escrito: escrito.join(" "), forca: 1, confianca: 1, alternativas: [...alternativas, escrito] } });
        }
      }
    }
    todos.forEach((termo, i) => {
      if (usados[i] || !uteis.has(termo)) return;
      const { termos: perto, confianca } = this.#quantos.has(termo) ? { termos: [termo], confianca: 1 } : this.#consertar(termo);
      const alternativas = perto.length ? perto.map((t) => [t]) : [[termo]];
      saida.push({ em: i, ideia: { escrito: termo, forca: FRACAS.get(termo) ?? 1, confianca, alternativas } });
    });
    return saida.sort((a, b) => a.em - b.em).map((x) => x.ideia);
  }

  #parecidas(a: string, b: string): boolean {
    return this.#a.usarErros && b.length >= 6 && !this.#quantos.has(a) && distancia(a, b, 1) <= 1;
  }

  /** Pontos de um termo em cada documento onde ele aparece. */
  #pontuar(termo: string): Map<number, number> {
    const { pesos, achatamento, k1 } = this.#a;
    const somas = new Map<number, number>();
    const lista = this.#listas.get(termo) ?? [];
    for (let i = 0; i < lista.length; i += 3) {
      const [d, campo, vezes] = [lista[i]!, lista[i + 1]!, lista[i + 2]!];
      const norma = 1 - achatamento[campo]! + (achatamento[campo]! * this.#docs[d]!.tamanhos[campo]!) / this.#medias[campo]!;
      somas.set(d, (somas.get(d) ?? 0) + (pesos[campo]! * vezes) / norma);
    }
    const idf = this.#raridade(termo);
    for (const [d, tf] of somas) somas.set(d, (idf * tf) / (k1 + tf));
    return somas;
  }

  buscar(pergunta: string, opcoes: { limite?: number; soCobertos?: boolean } = {}): Achado[] {
    const limite = opcoes.limite ?? 8;
    const codigo = pergunta.replace(/[.\s-]/g, "").match(/^\d{8}$/)?.[0];
    if (codigo) {
      return (this.#codigos.get(codigo) ?? []).slice(0, limite).flatMap(({ id }) => {
        const d = this.#docs.find((x) => x.id === id);
        return d ? [{ tipo: d.tipo, id, nome: d.nome, pontos: 100, cobertura: 1, encaixe: 1, sobra: [], vezes: d.vezes }] : [];
      });
    }

    const ideias = this.ideias(pergunta);
    if (!ideias.length) return [];
    const pesoDaIdeia = ideias.map((x) => x.forca * Math.max(...x.alternativas.map((alt) => alt.reduce((s, t) => s + this.#raridade(t), 0) / alt.length)));
    const pesoTotal = pesoDaIdeia.reduce((s, p) => s + p, 0);
    const pontos = new Map<number, number>();
    const coberto = new Map<number, number>();

    ideias.forEach((ideia, i) => {
      const melhores = new Map<number, { pontos: number; parte: number }>();
      for (const alternativa of ideia.alternativas) {
        const soma = new Map<number, { pontos: number; peso: number }>();
        const pesoAlternativa = alternativa.reduce((s, t) => s + this.#raridade(t), 0);
        for (const termo of new Set(alternativa)) {
          for (const [d, p] of this.#pontuar(termo)) {
            const s = soma.get(d) ?? { pontos: 0, peso: 0 };
            soma.set(d, { pontos: s.pontos + p, peso: s.peso + this.#raridade(termo) });
          }
        }
        // apelido longo não pode valer mais que palavra solta só por ter mais termos
        const escala = pesoDaIdeia[i]! / pesoAlternativa;
        for (const [d, s] of soma) {
          const parte = Math.min(1, s.peso / pesoAlternativa) * ideia.confianca;
          const nota = s.pontos * escala * parte;
          const atual = melhores.get(d);
          if (!atual || nota > atual.pontos) melhores.set(d, { pontos: nota, parte });
        }
      }
      for (const [d, m] of melhores) {
        pontos.set(d, (pontos.get(d) ?? 0) + m.pontos);
        coberto.set(d, (coberto.get(d) ?? 0) + (m.parte * pesoDaIdeia[i]!) / pesoTotal);
      }
    });

    const saida: (Achado & { doc: Documento })[] = [];
    for (const [d, base] of pontos) {
      const doc = this.#docs[d]!;
      if (opcoes.soCobertos && doc.tipo !== "procedimento") continue;
      const cobertura = coberto.get(d)!;
      const nota =
        base *
        cobertura ** this.#a.forcaDaCobertura *
        (1 + this.#a.forcaDoUso * doc.uso) *
        (doc.tipo === "codigo-fora" ? this.#a.penaDoFora : 1);
      saida.push({ tipo: doc.tipo, id: doc.id, nome: doc.nome, pontos: nota, cobertura, encaixe: 0, sobra: [], vezes: doc.vezes, doc });
    }
    saida.sort((a, b) => b.pontos - a.pontos);

    // o encaixe é mais caro, então só quem já chegou perto do topo passa por ele
    const daPergunta = new Set(ideias.flatMap((x) => x.alternativas.flat()));
    const finalistas = saida.slice(0, FINALISTAS);
    // "tirar pinta" serve para queimar e para cortar: apelido com dois nomes oficiais não diz qual dos dois
    const dito = new Set(ideias.flatMap((x) => [...x.escrito.split(" "), ...(x.alternativas.length > 2 && x.confianca === 1 ? [] : x.alternativas.flat())]));
    for (const a of finalistas) {
      a.encaixe = this.#encaixar(a.doc.faces, daPergunta);
      a.pontos *= 1 + this.#a.forcaDoEncaixe * a.encaixe;
    }
    return finalistas
      .sort((a, b) => b.pontos - a.pontos)
      .slice(0, limite)
      .map(({ doc: _, ...achado }) => ({ ...achado, sobra: this.#sobra(achado.nome, dito) }));
  }

  #sobra(nome: string, dito: Set<string>): string[] {
    return [...new Set(termos(nome.replace(TANTO_FAZ, "").replace(/\([^)]*\)?/g, " ")))].filter((t) => !dito.has(t) && !GENERICAS.has(t));
  }

  /** De todos os nomes que o procedimento atende, o que a pergunta mais preenche. */
  #encaixar(faces: string[][], daPergunta: Set<string>): number {
    let melhor = 0;
    for (const face of faces) {
      // "Implante (de quê?)": palavra solta que está em dezenas de nomes não identifica nenhum
      const vaga = face.length === 1 && (this.#quantos.get(face[0]!) ?? 0) > PALAVRA_VAGA;
      let dentro = 0;
      let total = 0;
      for (const t of face) {
        const peso = this.#raridade(t) * (FRACAS.get(t) ?? 1);
        total += peso;
        if (daPergunta.has(t)) dentro += peso;
      }
      const nota = total ? (dentro / total) * (vaga ? 0.5 : 1) : 0;
      if (nota > melhor) melhor = nota;
    }
    return melhor;
  }
}
