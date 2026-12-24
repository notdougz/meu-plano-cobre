/** Preenche a folha com a resposta: uma frase, o prazo e o que dá para fazer com ela. Nada além. */
import type { ItemPublico, RespostaPublica } from "../src/resposta.ts";
import type { Urgencia } from "../src/urgencia.ts";
import { tintaDe } from "./carimbo.ts";
import { temCarta } from "./carta.ts";
import { $, botao, el } from "./dom.ts";
import { fraseCurta } from "./frase.ts";
import { emIngles, t, URGENCIA_EM_INGLES } from "./idioma.ts";

const lugar = {
  resposta: $("resposta"),
  socorro: $("socorro"),
  forte: $("forte"),
  resto: $("resto"),
  prazo: $("prazo"),
  opcoes: $("opcoes"),
  acoes: $("acoes"),
};

export interface AoAgir {
  copiar(r: RespostaPublica): void;
  regra(r: RespostaPublica): void;
  escolher(item: ItemPublico): void;
  voltar(): void;
}

/** Telefone antes de plano. Aqui nada bate nem treme. */
function socorrer(u: Urgencia): void {
  const { titulo, texto } = emIngles ? URGENCIA_EM_INGLES[u.id]! : u;
  lugar.socorro.replaceChildren(
    el("h2", "", titulo),
    el("p", "", texto),
    el(
      "p",
      "telefones",
      ...u.telefones.map((f) => {
        const a = el("a", "", el("b", "", f.numero), ` ${f.nome}`);
        a.href = `tel:${f.numero}`;
        a.setAttribute("aria-label", t(`Ligar para ${f.numero}, ${f.nome}, ${f.quando}`, `Call ${f.numero}, ${f.nome}, free, 24 hours`));
        return a;
      }),
      el("span", "", t("de graça, 24 horas", "free, 24 hours")),
    ),
  );
}

/** "Hemograma completo [inclui: ...]" continua sendo só o hemograma na hora de escolher */
const nomeCurto = (nome: string) => nome.replace(/\s*\[.*$/s, "");

function opcoes(r: RespostaPublica, agir: AoAgir): void {
  const escolha = r.certeza === "escolha" || r.certeza === "nao-achei";
  const itens = escolha ? r.itens.slice(0, r.certeza === "escolha" ? 6 : 3) : [];
  const diferentes = new Set(itens.map((i) => i.carimbo)).size > 1;
  lugar.opcoes.hidden = !itens.length;
  lugar.opcoes.replaceChildren(
    ...itens.map((i) => {
      const b = botao("", () => agir.escolher(i));
      b.append(el("span", "", nomeCurto(i.nome), ...(i.lugar ? [el("small", "", i.lugar)] : [])));
      if (diferentes) b.append(el("span", `mini tinta-${tintaDe(i.carimbo)}`, i.carimbo));
      return el("li", "", b);
    }),
  );
}

/** Uma vez por resposta. O carimbo e a entrada de cada linha ficam com quem chama. */
export function preencher(r: RespostaPublica, agir: AoAgir, daEscolha: boolean): void {
  const { forte, resto, prazo } = fraseCurta(r);
  lugar.resposta.dataset.tipo = r.certeza;
  lugar.resposta.dataset.tinta = tintaDe(r.carimbo);
  lugar.socorro.replaceChildren();
  if (r.urgencia) socorrer(r.urgencia);
  lugar.socorro.hidden = !r.urgencia;
  lugar.forte.textContent = forte;
  lugar.resto.textContent = resto;
  lugar.prazo.textContent = prazo;
  opcoes(r, agir);
  const temRegra = r.certeza === "carimbo" || !!r.norma;
  lugar.acoes.replaceChildren(
    ...(temCarta(r) ? [botao(t("Copiar mensagem para o plano", "Copy a message to the plan"), () => agir.copiar(r), "copiar-mensagem")] : []),
    ...(temRegra ? [botao(t("Ver a regra completa", "See the full rule"), () => agir.regra(r), "ver-regra")] : []),
    ...(daEscolha ? [botao(t("Voltar às opções", "Back to the options"), () => agir.voltar(), "ver-regra")] : []),
  );
}

export function comErro(texto: string, tentar?: () => void): void {
  lugar.resposta.dataset.tipo = "erro";
  delete lugar.resposta.dataset.tinta;
  lugar.socorro.hidden = true;
  lugar.opcoes.hidden = true;
  lugar.forte.textContent = "";
  lugar.resto.textContent = texto;
  lugar.prazo.textContent = "";
  lugar.acoes.replaceChildren(...(tentar ? [botao(t("Tentar de novo", "Try again"), tentar, "copiar-mensagem")] : []));
}
