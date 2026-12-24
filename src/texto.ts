/** Prepara texto em português para a busca: sem acento, sem plural, sem palavra que não diz nada. */

const LIGACAO = new Set(
  "a o as os um uma uns umas de da do das dos em no na nos nas num numa por pelo pela pelos pelas para pra pro com sem e ou que se ao aos sobre entre ate".split(" "),
);

/** Só some da pergunta, nunca do nome oficial: "médica" importa em "consulta médica". */
const CONVERSA = new Set(
  (
    "eu ele ela me meu minha meus minhas seu sua seus suas nosso isso isto esse essa este esta eh ser ter tem tenho ta estou sao foi vai vou como " +
    "qual quais quando onde porque mais muito tambem ja so algum alguma fazer faz feito preciso precisa precisar queria quero gostaria pode posso " +
    "poder saber sera seria medico medica doutor doutora pediu pede passou mandou plano convenio cobre cobrir cobertura coberto cobertos direito " +
    "autoriza autorizar autorizacao negou negaram liberar libera obrigado obrigada paga pagar saude ans rol lista tipo coisa negocio la aqui ver " +
    "colocar botar junto outro outra outros outras dar usar filho filha mae pai marido esposa urgente ontem hoje amanha semana toda todo todas todos tudo ano mes vez vezes " +
    "dentro volta antes depois durante ainda ate mesmo valor preco custa quanto quantos serve funciona bom boa melhor"
  ).split(" "),
);

export function semAcento(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function palavras(texto: string): string[] {
  return (
    semAcento(texto)
      // "anti-HBs", "anti HBs" e "antiHBs" são a mesma palavra
      .replace(/\banti[\s-]+(?=[a-z]{2})/g, "anti")
      .match(/[a-z0-9]+/g) ?? []
  );
}

const PLURAIS: [RegExp, string][] = [
  [/(oes|aes)$/, "ao"],
  [/ais$/, "al"],
  [/eis$/, "el"],
  [/ois$/, "ol"],
  [/res$/, "r"],
  [/zes$/, "z"],
  [/ns$/, "m"],
  [/([^su])s$/, "$1"],
  [/us$/, "u"],
];

/**
 * Tira plural, gênero e a vogal final. Não vai além disso de propósito: em nome de
 * procedimento, "gastrectomia" e "gastroscopia" não podem virar a mesma coisa.
 */
export function radical(palavra: string): string {
  // em "anti-HBs" e "anti-HBe" a última letra é o exame
  if (/^antihb[a-z]?$/.test(palavra)) return palavra;
  let p = palavra;
  if (p.length > 4) {
    for (const [fim, troca] of PLURAIS) {
      if (fim.test(p)) {
        p = p.replace(fim, troca);
        break;
      }
    }
  }
  if (p.length > 4) p = p.replace(/[aeo]$/, "");
  return p.replace(/ss/g, "s").replace(/rr/g, "r");
}

/** Letra solta conta, menos as vogais de ligação: em "vitamina D" a letra é o que importa. */
const util = (p: string) => !LIGACAO.has(p);

/**
 * Raiz curta, só para achar parente de palavra que não existe na lista: "congelar" e
 * "congelamento", "dilatar" e "dilatação". Curta demais para usar na busca inteira.
 */
export function parente(termo: string): string | null {
  const curta = termo.replace(/(a|i|u)?(ment|ca|dor|dur|gem|nte|nci|tori|tiv|d|r)$/, "").replace(/[aeiou]$/, "");
  return curta.length >= 5 && curta.length < termo.length ? curta : null;
}

/** Termos de um nome oficial. */
export function termos(texto: string): string[] {
  return palavras(texto).filter(util).map(radical);
}

/** Termos de uma pergunta: tira também a conversa em volta. */
export function termosDaPergunta(texto: string): string[] {
  return palavras(texto)
    .filter((p) => util(p) && !CONVERSA.has(p))
    .map(radical);
}

/** Distância de edição com troca de vizinhas, que é como se erra no celular. Para cedo quando passa do limite. */
export function distancia(a: string, b: string, limite: number): number {
  if (Math.abs(a.length - b.length) > limite) return limite + 1;
  let antes: number[] = [];
  let linha = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const nova = [i];
    let menor = i;
    for (let j = 1; j <= b.length; j++) {
      const custo = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(linha[j]! + 1, nova[j - 1]! + 1, linha[j - 1]! + custo);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, antes[j - 2]! + 1);
      nova.push(v);
      if (v < menor) menor = v;
    }
    if (menor > limite) return limite + 1;
    antes = linha;
    linha = nova;
  }
  return linha[b.length]!;
}
