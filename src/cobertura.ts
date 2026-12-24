/** Transforma linha da lista em resposta: está, está com regra, só começa depois ou não está. */
import type { Achado, Busca } from "./busca.ts";
import type { CodigoTuss, Diretriz, Procedimento, Rol, Segmento } from "./tipos.ts";

export type Situacao = "na-lista" | "com-regra" | "ainda-nao-vale" | "fora";

export const CARIMBO: Record<Situacao, string> = {
  "na-lista": "NA LISTA",
  "com-regra": "NA LISTA, COM REGRA",
  "ainda-nao-vale": "AINDA NÃO VALE",
  fora: "FORA DA LISTA",
};

export type Plano = "ambulatorial" | "hospitalar" | "hospitalar-com-parto" | "referencia" | "odontologico";

export const PLANOS: Record<Plano, { segmentos: Segmento[]; nome: string; oficial: string }> = {
  ambulatorial: { segmentos: ["AMB"], nome: "Consultas e exames", oficial: "Ambulatorial" },
  hospitalar: { segmentos: ["HSO"], nome: "Internação", oficial: "Hospitalar sem obstetrícia" },
  "hospitalar-com-parto": { segmentos: ["HCO"], nome: "Internação com parto", oficial: "Hospitalar com obstetrícia" },
  referencia: { segmentos: ["REF"], nome: "Referência", oficial: "Referência (ambulatorial e hospitalar com obstetrícia)" },
  odontologico: { segmentos: ["OD"], nome: "Dentista", oficial: "Odontológico" },
};

export interface Prazo {
  dias: number;
  porque: string;
}

export interface Resposta {
  situacao: Situacao;
  carimbo: string;
  id: string;
  nome: string;
  /** nome do jeito que está na lista da ANS */
  oficial: string;
  codigos: { codigo: string; termo: string }[];
  /** tipos de plano em que o item é obrigatório */
  planos: Plano[];
  /** só vem quando a pessoa disse o tipo do plano dela */
  noSeuPlano?: boolean;
  regra?: { numero: string; titulo: string; pagina: number; atual: boolean };
  valeDesde?: string;
  normas: string[];
  prazo?: Prazo;
  capitulo: string[];
}

const LABORATORIO = /laboratorial|bioquimica|bioquímica|hematologia|imunologia|microbiologia|urinálise|coprologia|toxicologia|endocrinologia/i;

/** Prazos máximos de atendimento da ANS, em dias úteis (página oficial atualizada em 09/12/2026). */
function prazo(p: Procedimento): Prazo | undefined {
  if (/^consulta medica$/i.test(p.nome.normalize("NFD").replace(/[\u0300-\u036f]/g, ""))) {
    return { dias: 14, porque: "consulta com especialista; 7 dias para clínica médica, pediatria, ginecologia, obstetrícia e cirurgia geral" };
  }
  if (p.segmentos.length === 1 && p.segmentos[0] === "OD") return { dias: 7, porque: "dentista" };
  if (p.segmentos.includes("PAC")) return { dias: 21, porque: "procedimento de alta complexidade" };
  if (!p.segmentos.includes("AMB")) return p.segmentos.length ? { dias: 21, porque: "internação eletiva" } : undefined;
  if (LABORATORIO.test(p.subgrupo) || LABORATORIO.test(p.grupo)) return { dias: 3, porque: "exame de laboratório" };
  return { dias: 10, porque: "exame, sessão ou tratamento sem internação" };
}

export class Cobertura {
  readonly #rol: Rol;
  readonly #busca: Busca;
  readonly #porId: Map<string, Procedimento>;
  readonly #porCodigo: Map<string, CodigoTuss>;
  readonly #codigosDe = new Map<string, CodigoTuss[]>();

  constructor(rol: Rol, busca: Busca) {
    this.#rol = rol;
    this.#busca = busca;
    this.#porId = new Map(rol.procedimentos.map((p) => [p.id, p]));
    this.#porCodigo = new Map(rol.tuss.map((t) => [t.codigo, t]));
    for (const t of rol.tuss) for (const id of t.ids) this.#codigosDe.set(id, [...(this.#codigosDe.get(id) ?? []), t]);
  }

  /** Aceita o id da lista ou o código TUSS de 8 números, com ou sem pontos. */
  ver(idOuCodigo: string, opcoes: { plano?: Plano | undefined; hoje?: string } = {}): Resposta | undefined {
    const codigo = this.#porCodigo.get(idOuCodigo.replace(/[.\s-]/g, ""));
    const p = this.#porId.get(idOuCodigo) ?? (codigo?.ids[0] ? this.#porId.get(codigo.ids[0]) : undefined);
    if (p) return this.#procedimento(p, opcoes.plano, opcoes.hoje ?? new Date().toISOString().slice(0, 10));
    if (!codigo) return undefined;
    return {
      situacao: codigo.coberto ? "na-lista" : "fora",
      carimbo: CARIMBO[codigo.coberto ? "na-lista" : "fora"],
      id: codigo.codigo,
      nome: codigo.termo,
      oficial: codigo.base_legal ?? codigo.termo,
      codigos: [{ codigo: codigo.codigo, termo: codigo.termo }],
      planos: [],
      normas: codigo.base_legal ? [codigo.base_legal] : [],
      capitulo: [],
    };
  }

  #procedimento(p: Procedimento, plano: Plano | undefined, hoje: string): Resposta {
    const comeca = p.vigencias.length && p.vigencias.every((d) => d > hoje) ? p.vigencias[0] : undefined;
    const situacao: Situacao = comeca ? "ainda-nao-vale" : p.dut ? "com-regra" : "na-lista";
    const planos = (Object.keys(PLANOS) as Plano[]).filter((k) => PLANOS[k].segmentos.some((s) => p.segmentos.includes(s)));
    const diretriz = p.dut ? this.#rol.diretrizes[p.dut.split(".")[0]!] : undefined;
    const quando = prazo(p);
    return {
      situacao,
      carimbo: CARIMBO[situacao],
      id: p.id,
      nome: p.nome,
      oficial: p.oficial,
      codigos: (this.#codigosDe.get(p.id) ?? []).map((t) => ({ codigo: t.codigo, termo: t.termo })),
      planos,
      ...(plano ? { noSeuPlano: planos.includes(plano) } : {}),
      ...(p.dut ? { regra: { numero: p.dut, titulo: diretriz?.titulo ?? "", pagina: diretriz?.pagina ?? 0, atual: !p.dut_aviso } } : {}),
      ...(comeca ? { valeDesde: comeca } : {}),
      normas: p.normas,
      ...(quando ? { prazo: quando } : {}),
      capitulo: [p.capitulo, p.grupo, p.subgrupo],
    };
  }

  diretriz(numero: string): Diretriz | undefined {
    return this.#rol.diretrizes[numero.split(".")[0]!];
  }

  /**
   * Responde uma pergunta escrita do jeito da pessoa. Só carimba quando dá para carimbar:
   * a pergunta tem que aparecer no resultado, e os primeiros colocados têm que concordar
   * entre si. "Varizes pélvicas" por vídeo ou aberta são duas linhas, mas a resposta é uma só.
   */
  perguntar(pergunta: string, opcoes: { plano?: Plano | undefined; hoje?: string; limite?: number; cortes?: Cortes } = {}): Consulta {
    const cortes = opcoes.cortes ?? CORTES;
    const achados = this.#busca.buscar(pergunta, { limite: opcoes.limite ?? 8 });
    const itens = achados.flatMap((a) => {
      const r = this.ver(a.id, opcoes);
      return r ? [{ ...r, achado: a }] : [];
    });
    const [primeiro] = itens;
    if (!primeiro || primeiro.achado.cobertura < cortes.mostrar) return { certeza: "nao-achei", itens };
    const empatados = itens.filter((i) => i.achado.pontos >= primeiro.achado.pontos * cortes.empate);
    const concordam = empatados.every((i) => i.situacao === primeiro.situacao);
    if (primeiro.achado.cobertura < cortes.carimbar || !concordam) return { certeza: "escolha", itens };
    return { certeza: "carimbo", itens };
  }
}

export interface Cortes {
  /** abaixo disto é "não achei" */
  mostrar: number;
  /** abaixo disto a pessoa escolhe */
  carimbar: number;
  /** quem chega a esta fração da nota do primeiro precisa concordar com ele */
  empate: number;
}

/** Saíram de avaliacao/avaliar-carimbo.ts, nas folhas de desenvolvimento e validação. */
export const CORTES: Cortes = { mostrar: 0.45, carimbar: 0.7, empate: 0.8 };

export interface Consulta {
  certeza: "carimbo" | "escolha" | "nao-achei";
  itens: (Resposta & { achado: Achado })[];
}
