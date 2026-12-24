/** Transforma linha da lista em resposta: está, está com regra, só começa depois ou não está. */
import type { Achado, Busca } from "./busca.ts";
import { NORMAS, normaDaPergunta, plasticaPosBariatrica, type Norma } from "./normas.ts";
import { quadroDaPergunta, type Tipo } from "./quadro.ts";
import { semAcento, termos, termosDaPergunta } from "./texto.ts";
import type { CodigoTuss, Diretriz, Procedimento, Rol, Segmento } from "./tipos.ts";
import { urgenciaDaPergunta, type Urgencia } from "./urgencia.ts";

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

export interface Opcoes {
  /** o que o plano da pessoa tem; plano comum costuma ter dois ou três destes */
  planos?: Plano[] | undefined;
  /** AAAA-MM-DD; parte da lista só começa a valer em uma data */
  hoje?: string;
}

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
  /** só vem quando a pessoa disse o que o plano dela tem */
  noSeuPlano?: boolean;
  regra?: { numero: string; titulo: string; pagina: number; atual: boolean };
  valeDesde?: string;
  /** quando o próprio nome oficial exclui o que a pessoa pediu: "(exceto para reversão de vasectomia)" */
  excecao?: string;
  normas: string[];
  /** em quantos dias úteis o atendimento tem que acontecer, contados do pedido */
  prazo?: Prazo;
  /** o máximo de espera, em dias corridos, para quem acabou de contratar */
  carencia?: Prazo;
  capitulo: string[];
  /** a parte da lista onde o item fica: em "Artroplastia, tratamento cirúrgico", é ela que diz que é o quadril */
  lugar?: string;
}

/** Só na cirurgia o nome da parte diz alguma coisa que o do item não diz: em "Radiografia de tórax", "Radiografias" sobra. */
const lugar = (p: Procedimento): boolean => /cirúrgicos/i.test(p.capitulo) && !/procedimentos/i.test(p.subgrupo) && !semAcento(p.nome).includes(semAcento(p.subgrupo));

const LABORATORIO = /laboratorial|bioquimica|bioquímica|hematologia|imunologia|microbiologia|urinálise|coprologia|toxicologia|endocrinologia/i;

/** Prazos máximos de atendimento da ANS, em dias úteis (página oficial atualizada em 09/12/2026). Vão do pedido até o
 * atendimento acontecer, e não até a data ser marcada: RN 566/2022, art. 3º, § 1º. */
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

/** Carência máxima da Lei 9.656/1998, art. 12, inciso V. O contrato pode pedir menos, nunca mais. */
const carencia = (p: Procedimento): Prazo =>
  /^parto|cesari/i.test(p.nome) ? { dias: 300, porque: "parto a termo" } : { dias: 180, porque: "demais casos; urgência e emergência, 24 horas" };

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
  ver(idOuCodigo: string, opcoes: Opcoes = {}): Resposta | undefined {
    const codigo = this.#porCodigo.get(idOuCodigo.replace(/[.\s-]/g, ""));
    const p = this.#porId.get(idOuCodigo) ?? (codigo?.ids[0] ? this.#porId.get(codigo.ids[0]) : undefined);
    if (p) return this.#procedimento(p, opcoes.planos, opcoes.hoje ?? new Date().toISOString().slice(0, 10));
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

  /** O mesmo que `ver`, pronto para publicar: é o que acontece quando a pessoa escolhe um item. */
  consultar(idOuCodigo: string, opcoes: Opcoes = {}): Consulta | undefined {
    const itens = this.#item(idOuCodigo, opcoes);
    return itens.length ? { certeza: "carimbo", itens } : undefined;
  }

  #procedimento(p: Procedimento, meus: Plano[] | undefined, hoje: string): Resposta {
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
      ...(meus?.length ? { noSeuPlano: meus.some((m) => planos.includes(m)) } : {}),
      ...(p.dut ? { regra: { numero: p.dut, titulo: diretriz?.titulo ?? "", pagina: diretriz?.pagina ?? 0, atual: !p.dut_aviso } } : {}),
      ...(comeca ? { valeDesde: comeca } : {}),
      normas: p.normas,
      ...(quando ? { prazo: quando } : {}),
      carencia: carencia(p),
      capitulo: [p.capitulo, p.grupo, p.subgrupo],
      ...(lugar(p) ? { lugar: p.subgrupo } : {}),
    };
  }

  diretriz(numero: string): Diretriz | undefined {
    return this.#rol.diretrizes[numero.split(".")[0]!];
  }

  /**
   * Responde uma pergunta escrita do jeito da pessoa. Só carimba quando dá para carimbar:
   *
   * - a pergunta tem que aparecer no resultado (cobertura);
   * - o resultado não pode trazer um detalhe importante que a pessoa não falou (encaixe);
   * - os primeiros colocados têm que concordar entre si. "Varizes pélvicas" por vídeo ou
   *   aberta são duas linhas, mas a resposta é uma só.
   *
   * Antes disso vêm duas perguntas: tem alguém passando mal, e isso é mesmo um pedido?
   */
  perguntar(pergunta: string, opcoes: Pergunta = {}): Consulta {
    const aviso = urgenciaDaPergunta(pergunta);
    if (aviso?.so) return { certeza: "urgencia", urgencia: aviso.urgencia, norma: NORMAS.urgencia!, itens: [] };
    const quadro = quadroDaPergunta(pergunta);
    const consulta = quadro ? this.#porOndeComecar(quadro.tipo, quadro.comeco, opcoes) : this.#naLista(pergunta, opcoes);
    return aviso ? { ...consulta, urgencia: aviso.urgencia } : consulta;
  }

  #porOndeComecar(tipo: Tipo, comeco: string[], opcoes: Pergunta): Consulta {
    const itens = comeco.flatMap((c) => this.#item(c, opcoes));
    return { certeza: "escolha", falta: tipo, itens, ...(tipo === "doenca" ? { norma: NORMAS.doencas! } : {}) };
  }

  #item(id: string, opcoes: Pergunta): Achada[] {
    const r = this.ver(id, opcoes);
    return r ? [{ ...r, achado: { tipo: "procedimento", id, nome: r.nome, pontos: 1, cobertura: 1, encaixe: 1, sobra: [], vezes: 0 } }] : [];
  }

  #naLista(pergunta: string, opcoes: Pergunta): Consulta {
    const cortes = { ...CORTES, ...opcoes.cortes };
    const doQueFala = termosDaPergunta(pergunta);
    const todos = this.#busca.buscar(pergunta, { limite: Math.max(FAMILIA, opcoes.limite ?? 0) }).flatMap((a) => {
      const r = this.ver(a.id, opcoes);
      return r ? [{ ...this.#comExcecao(r, doQueFala), achado: a }] : [];
    });
    const itens = todos.slice(0, opcoes.limite ?? 8);
    const [primeiro] = itens;
    const bateu = (i: Achada) => i.achado.cobertura >= cortes.carimbar && i.achado.encaixe >= cortes.encaixar;

    const plastica = plasticaPosBariatrica(pergunta);
    // a barriga está na lista, com regra; o resto da pele que sobra só tem a decisão do STJ
    const daLista = primeiro && bateu(primeiro) && primeiro.situacao !== "fora" && /barriga|abdom|avental/i.test(pergunta);
    if (plastica?.certeza && !daLista) return { certeza: "norma", norma: plastica.norma, itens };

    // emagreceu sem dizer que operou: não dá para dar o direito nem para carimbar a bariátrica que a busca acha
    if (plastica && !plastica.certeza) return { certeza: "escolha", norma: plastica.norma, itens: this.#item("abdominoplastia", opcoes) };

    const lei = plastica ?? normaDaPergunta(doQueFala);
    const parteDaLei = lei ? lei.quando.length / doQueFala.length : 0;
    // a lei só responde sozinha quando a lista não tem coisa melhor: "remédio" é da lei, "remédio para câncer" é da lista
    const melhorNaLista = primeiro && bateu(primeiro) && lei && primeiro.achado.cobertura > parteDaLei;
    // "antibiótico na pleura por causa de empiema" fala de antibiótico e não é remédio em casa
    if (lei?.certeza && !plastica && parteDaLei >= 0.5 && (lei.norma.tipo === "ausente" || lei.norma.tipo === "depende" || !melhorNaLista)) {
      return { certeza: "norma", norma: lei.norma, itens };
    }
    const comNorma = lei ? { norma: lei.norma } : {};
    // metade da pergunta em um nome que ainda por cima sobra é coincidência: "massagem relaxante" não é "massagem prostática"
    const longe = (i: Achada) => i.achado.cobertura < cortes.mostrar || (i.achado.cobertura < cortes.carimbar && i.achado.encaixe < cortes.metade);
    if (!primeiro || longe(primeiro)) return { certeza: "nao-achei", itens, ...comNorma };
    // pergunta com dois lados nunca ganha carimbo: "botox" está na lista para espasmo e fora para ruga
    if ((lei && !lei.junto && lei.norma.tipo !== "direito") || !bateu(primeiro)) {
      const proximos = itens.filter((i) => i.achado.cobertura >= primeiro.achado.cobertura * 0.9 && i.achado.pontos >= primeiro.achado.pontos * 0.8);
      return { certeza: "escolha", itens: proximos.length > 1 || lei ? proximos : itens, ...comNorma };
    }

    const perto = (i: Achada, quanto: number) => i.achado.pontos >= primeiro.achado.pontos * quanto;
    // empata quem chegou perto na nota e quem responde à pergunta inteira sem sobrar nada
    const empatados = todos.filter((i) => perto(i, cortes.empate) || (perto(i, cortes.discorda) && Math.min(i.achado.cobertura, i.achado.encaixe) >= cortes.inteiro));
    const concordam = empatados.every((i) => i.situacao === primeiro.situacao);
    const irmaos = this.#irmaos(primeiro, todos, (i) => perto(i, cortes.irmao)).filter((i) => !concordam || i.situacao === primeiro.situacao);
    // fora da lista não tem regra nem prazo para descobrir: escolher entre dois itens de fora não muda nada
    if (concordam && (!irmaos.length || primeiro.situacao === "fora")) return { certeza: "carimbo", itens, ...comNorma };
    const candidatos = todos.filter((i) => empatados.includes(i) || irmaos.includes(i));
    // quando a resposta é a mesma, o mais pedido vem antes; quando muda, vem antes o mais parecido
    if (concordam) candidatos.sort((a, b) => b.achado.vezes - a.achado.vezes);
    // "parto" é obrigatório dos dois jeitos, um deles com regra: dá para dizer que está na lista e perguntar qual
    const qual = candidatos.every((i) => LADO[i.situacao] === LADO[primeiro.situacao]);
    return { certeza: concordam ? "carimbo" : "escolha", ...(qual ? { qual } : {}), itens: candidatos, ...comNorma };
  }

  /**
   * "Ressonância" acha a de perna em primeiro, por um triz, e mais vinte. Se o nome do primeiro tem
   * um detalhe que a pessoa não disse, e outro item responde igual sem esse detalhe, falta perguntar
   * qual é. Menos quando quase todo mundo que pede isso quer o primeiro.
   */
  #irmaos(primeiro: Achada, todos: Achada[], perto: (i: Achada) => boolean): Achada[] {
    const { sobra, cobertura, encaixe, vezes } = primeiro.achado;
    if (!sobra.length) return [];
    const irmaos = todos.filter((i) => {
      if (i === primeiro || i.achado.cobertura < cobertura * 0.98 || !perto(i)) return false;
      const nome = new Set(termos(i.nome));
      return sobra.some((t) => !nome.has(t));
    });
    return encaixe >= 0.9 && vezes > DOMINA * Math.max(1, ...irmaos.map((i) => i.achado.vezes)) ? [] : irmaos;
  }

  #comExcecao(r: Resposta, doQueFala: string[]): Resposta {
    const excecao = r.nome.match(/\b(?:exceto|exclui)\s+([^)]+)/i)?.[1];
    if (!excecao) return r;
    const pedida = termos(excecao);
    if (!pedida.length || !pedida.every((t) => doQueFala.includes(t))) return r;
    return { ...r, situacao: "fora", carimbo: CARIMBO.fora, excecao: excecao.trim() };
  }
}

export interface Cortes {
  /** abaixo disto é "não achei" */
  mostrar: number;
  /** abaixo disto a pessoa escolhe */
  carimbar: number;
  /** quem chega a esta fração da nota do primeiro precisa concordar com ele */
  empate: number;
  /** abaixo disto o nome oficial tem um detalhe que a pessoa não falou */
  encaixar: number;
  /** acima disto, pergunta e nome dizem a mesma coisa */
  inteiro: number;
  /** se só parte da pergunta apareceu, o nome precisa caber pelo menos isto nela */
  metade: number;
  /** fração da nota do primeiro para um item contar como da mesma família */
  irmao: number;
  /** fração da nota para quem responde à pergunta inteira poder discordar do primeiro */
  discorda: number;
}

/** Saíram de avaliacao/avaliar-carimbo.ts, nas folhas de desenvolvimento e validação. */
export const CORTES: Cortes = { mostrar: 0.5, carimbar: 0.7, empate: 0.85, encaixar: 0.55, inteiro: 0.95, metade: 0.5, irmao: 0.7, discorda: 0.75 };

/** Quantos resultados olhar para saber se a pergunta serve para uma família inteira. */
const FAMILIA = 20;
/** Quantas vezes mais pedido o primeiro precisa ser para dispensar a pergunta. */
const DOMINA = 10;
const LADO: Record<Situacao, string> = { "na-lista": "dentro", "com-regra": "dentro", "ainda-nao-vale": "depois", fora: "fora" };

export interface Pergunta extends Opcoes {
  limite?: number;
  cortes?: Partial<Cortes>;
}

export interface Consulta {
  certeza: "carimbo" | "escolha" | "norma" | "nao-achei" | "urgencia";
  /** telefone que vem antes de qualquer resposta de plano */
  urgencia?: Urgencia;
  /** em "escolha": a pessoa escreveu um sintoma, uma doença ou uma família de pedidos */
  falta?: Tipo;
  /** a resposta é a mesma para todos os itens, mas falta saber de qual deles se fala */
  qual?: boolean;
  /** resposta que vem da lei, e não da lista; em "escolha", entra como aviso */
  norma?: Norma;
  itens: Achada[];
}

export type Achada = Resposta & { achado: Achado };
