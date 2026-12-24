/** Confere o que a leitura das planilhas e do PDF não pode perder. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { rol } from "../src/dados.ts";

/** Tudo o que alguém lê de uma regra: título, texto, tabela e remédios. */
const tudoDe = (n: string) =>
  rol.diretrizes[n]!.partes.flatMap((p) => [p.titulo, ...p.texto.map((t) => t.t), ...(p.tabela ?? []).flat(), ...(p.remedios ?? []).flatMap((r) => Object.values(r))]);

const texto = (n: string) => rol.diretrizes[n]!.partes.flatMap((p) => [p.titulo, ...p.texto.map((t) => t.t)]).join(" ");

test("nada se perdeu no caminho", () => {
  assert.equal(rol.procedimentos.length, 3384);
  assert.equal(rol.tuss.length, 5995);
  assert.equal(Object.keys(rol.diretrizes).length, 177);
  assert.equal(new Set(rol.procedimentos.map((p) => p.id)).size, rol.procedimentos.length);
});

test("todo código aponta para um procedimento que existe", () => {
  const ids = new Set(rol.procedimentos.map((p) => p.id));
  for (const t of rol.tuss) {
    for (const id of t.ids) assert.ok(ids.has(id), `${t.codigo} -> ${id}`);
    assert.ok(t.coberto ? t.ids.length || t.base_legal : !t.ids.length, t.codigo);
  }
});

test("toda regra citada tem texto, ou avisa que é mais nova que o PDF", () => {
  for (const p of rol.procedimentos) {
    if (!p.dut) continue;
    const d = rol.diretrizes[p.dut.split(".")[0]!];
    assert.ok(d?.vigente || p.dut_aviso, `${p.id} cita a diretriz ${p.dut}`);
  }
});

test("regra que o PDF só riscou não volta como se valesse", () => {
  // Diretrizes 104 a 108: limite de sessões de psicólogo, fono, terapia ocupacional e fisioterapia.
  for (const n of ["104", "105", "106", "107", "108"]) {
    const d = rol.diretrizes[n]!;
    assert.equal(d.vigente, false, n);
    assert.equal(d.partes.length, 0, n);
    assert.match(d.revogada_por ?? "", /RN/, n);
  }
  const psicologo = rol.procedimentos.find((p) => p.id === "sessao-com-psicologo")!;
  assert.equal(psicologo.dut, null);
});

test("tabelas de remédio inteiras", () => {
  const remedios = (n: string) => rol.diretrizes[n]!.partes.flatMap((p) => p.remedios ?? []);
  assert.equal(new Set(remedios("64").map((r) => r.substancia)).size, 74);
  assert.equal(new Set(remedios("158").map((r) => r.substancia)).size, 15);
  for (const r of remedios("64")) assert.ok(r.indicacao.length > 10, r.substancia);
});

test("critério de regra bem lido: cirurgia bariátrica e pet-ct", () => {
  assert.match(texto("27"), /IMC/);
  assert.match(texto("60"), /linfoma/i);
});

test("nenhum texto sai com letra espaçada nem caractere quebrado", () => {
  for (const d of Object.values(rol.diretrizes)) {
    for (const parte of d.partes) {
      for (const t of parte.texto) {
        const pedacos = t.t.split(/\s+/);
        assert.ok(pedacos.length < 60 || pedacos.filter((x) => x.length === 1).length / pedacos.length < 0.5, `${parte.numero}: ${t.t.slice(0, 60)}`);
        assert.doesNotMatch(t.t, /\uFFFD|\(cid:/, parte.numero);
      }
    }
  }
});

test("acento e hífen saem inteiros em todas as regras, mesmo onde o PDF desenha a cedilha à parte", () => {
  for (const [n, d] of Object.entries(rol.diretrizes)) {
    for (const t of [d.titulo, ...tudoDe(n)]) {
      assert.equal(t, t.normalize("NFC"), `${n}: acento solto em "${t.slice(0, 80)}"`);
      assert.doesNotMatch(t, /[\u0300-\u036f\u00ad\u00b8]/, `${n}: ${t.slice(0, 80)}`);
      assert.doesNotMatch(t, /\p{L} [,;](?=\s|$)/u, `${n}: espaço antes da vírgula em "${t.slice(0, 80)}"`);
      assert.doesNotMatch(t, /\p{Ll}- (?!e |ou |gene )\p{Ll}/u, `${n}: palavra partida em "${t.slice(0, 80)}"`);
    }
  }
  const bariatrica = texto("27");
  assert.match(bariatrica, /esofagogástricas; doenças imunológicas/);
  assert.match(bariatrica, /outras condições de risco/);
  assert.match(bariatrica, /risco-benefício/);
  assert.match(tudoDe("64").join(" "), /\brefratários\b/);
  assert.match(tudoDe("86").join(" "), /cirurgião-dentista/);
});
