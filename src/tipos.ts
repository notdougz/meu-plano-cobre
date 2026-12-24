export type Segmento = "AMB" | "HCO" | "HSO" | "REF" | "OD" | "PAC";

export interface Procedimento {
  id: string;
  nome: string;
  oficial: string;
  dut: string | null;
  segmentos: Segmento[];
  normas: string[];
  vigencias: string[];
  subgrupo: string;
  grupo: string;
  capitulo: string;
  dut_aviso?: "texto_mais_novo_que_o_pdf";
}

export interface CodigoTuss {
  codigo: string;
  termo: string;
  coberto: boolean;
  ids: string[];
  base_legal?: string;
}

export interface Paragrafo {
  /** Marcador do jeito que está no PDF: "1.", "a.", "" */
  m: string;
  /** Nível de recuo. */
  n: number;
  t: string;
  /** 1 quando a linha é título de grupo de critérios ("Grupo I"), e não um critério. */
  g?: 1;
}

export interface ParteDaDiretriz {
  numero: string;
  titulo: string;
  texto: Paragrafo[];
  tabela?: string[][];
  remedios?: { substancia: string; localizacao?: string; indicacao: string }[];
  so_no_pdf?: string;
}

export interface Diretriz {
  numero: string;
  titulo: string;
  pagina: number;
  vigente: boolean;
  revogada_por?: string;
  riscado?: string;
  partes: ParteDaDiretriz[];
}

export interface Rol {
  versao: { lista: string; tuss: string; diretrizes: string; publicado: string; pagina: string };
  procedimentos: Procedimento[];
  tuss: CodigoTuss[];
  diretrizes: Record<string, Diretriz>;
}
