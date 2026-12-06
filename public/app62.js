/* ---------- Resultados → Por peça: agrupar por tipo (pedido do Fabricio a 06/12/2026) ----------
 * Há várias variantes do mesmo tipo de peça (7 Gunkan, Nigiri normal e braseado, Sashimi normal e braseado…)
 * e ele quer ver o total de cada tipo. O separador "Por peça" ganha a escolha "Por produto" / "Por tipo".
 * - Por tipo junta as peças pela 1.ª palavra do nome, como o menu do site (Gunkan, Nigiri, Sashimi,
 *   Uramaki, Hossomaki, Hot…), sem ligar a maiúsculas/acentos; "Niguiri" conta como Nigiri.
 *   Mostra o total, avulso e dentro dos combinados, e em "Ver os N tipos" cada variante com as suas peças.
 *   Um tipo com um só produto aparece com o nome do produto (ex.: Camarão Crocante).
 * - A escolha fica no aparelho. Trocar não volta a desenhar o ecrã (as duas listas já vêm desenhadas).
 */
document.head.insertAdjacentHTML("beforeend", `<style>
.rs-modo{display:inline-flex;gap:.25rem;padding:.2rem;border-radius:999px;background:var(--linha,rgba(127,127,127,.15));margin:0 0 .8rem}
.rs-modo button{border:0;background:none;padding:.4rem .9rem;border-radius:999px;font:inherit;font-size:.88rem;font-weight:700;color:var(--tinta-2);cursor:pointer}
.rs-modo button[aria-pressed="true"]{background:var(--sakura);color:var(--sobre-petala,#fff)}
.rs-lista details li.rs-var{display:list-item}
</style>`);

let rsPecaModo = LS.get("resPecaModo", "produto");

/** Chave do tipo: 1.ª palavra do nome, minúsculas e sem acentos (niguiri → nigiri). */
function rsTipoChave(nome) {
  const w = String(nome || "").trim().split(/\s+/)[0].normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  return w === "niguiri" ? "nigiri" : w;
}

/** Junta as peças por tipo. */
function rsPorTipo(pecas) {
  const grupos = new Map();
  pecas.forEach(p => {
    const k = rsTipoChave(p.nome);
    if (!grupos.has(k)) grupos.set(k, { k, nomes: {}, prods: [], total: 0, avulso: 0, em_combinados: 0, pedidos_avulso: 0, categorias: new Set() });
    const g = grupos.get(k), palavra = String(p.nome).trim().split(/\s+/)[0];
    g.nomes[palavra] = (g.nomes[palavra] || 0) + +p.total;
    g.prods.push(p);
    g.total += +p.total; g.avulso += +p.avulso; g.em_combinados += +p.em_combinados;
    g.pedidos_avulso += +p.pedidos_avulso || 0;   // soma por produto: um pedido com 2 variantes conta 2 vezes
    if (p.categoria) g.categorias.add(p.categoria);
  });
  return [...grupos.values()].map(g => {
    const palavra = Object.entries(g.nomes).sort((a, b) => b[1] - a[1])[0][0];
    g.nome = g.prods.length === 1 ? g.prods[0].nome : palavra.charAt(0).toUpperCase() + palavra.slice(1);
    g.prods.sort((a, b) => +b.total - +a.total);
    return g;
  }).sort((a, b) => b.total - a.total);
}

const rsPartes = (av, cb) => [av ? `${rsNum(av)} avulso` : "nenhuma avulso", cb ? `${rsNum(cb)} em combinados` : "nenhuma em combinados"];
const rsBarra2 = (av, cb, max) => `<span class="rx-b rs-barra2"><i style="width:${av / max * 100}%;border-radius:0"></i><i class="rs-comb" style="width:${cb / max * 100}%;border-radius:0"></i></span>`;

/** Lista "Por tipo". */
function rsPecasTipo(ps) {
  const grupos = rsPorTipo(ps.pecas), max = Math.max(...grupos.map(g => g.total), 1);
  const itens = grupos.map(g => {
    const varios = g.prods.length > 1;
    const det = rsPartes(g.avulso, g.em_combinados).join(" · ") + (varios ? ` · ${g.prods.length} tipos` : "") + ` · ${esc([...g.categorias].join(", "))}`;
    const lista = varios ? g.prods.map(p => `<li class="rs-var">${esc(p.nome)}: <strong>${rsNum(p.total)}</strong> (${rsPartes(+p.avulso, +p.em_combinados).join(" · ")})</li>`).join("") : "";
    const comb = !varios ? (g.prods[0].combinados || []).map(c => `<li>${esc(c.nome)}: ${rsNum(c.pecas)}</li>`).join("") : "";
    return { nome: g.nome, q: rsNum(g.total) + " peças", det, barra: rsBarra2(g.avulso, g.em_combinados, max),
      extra: varios ? `<details><summary>Ver os ${g.prods.length} tipos</summary><ul>${lista}</ul></details>`
        : comb ? `<details><summary>Em que combinados</summary><ul>${comb}</ul></details>` : "" };
  });
  return rsLista(itens, 10);
}

const rsPecasProduto = rsPecas;
/** Aba Por peça com a escolha Por produto / Por tipo. */
rsPecas = function (ps) {
  const base = rsPecasProduto(ps);
  const i = base.indexOf("</p>") + 4;   // depois da legenda
  const legenda = base.slice(0, i), resto = base.slice(i);
  const nota = resto.lastIndexOf(`<p class="rx-nota"`);
  const listaProduto = nota >= 0 ? resto.slice(0, nota) : resto, rodape = nota >= 0 ? resto.slice(nota) : "";
  const b = (m, t) => `<button type="button" data-a="res-peca-modo" data-modo="${m}" aria-pressed="${rsPecaModo === m}">${t}</button>`;
  return `<div class="rs-modo" role="group" aria-label="Ver peças">${b("produto", "Por produto")}${b("tipo", "Por tipo")}</div>${legenda}
    <div data-peca-modo="produto"${rsPecaModo === "produto" ? "" : " hidden"}>${listaProduto}</div>
    <div data-peca-modo="tipo"${rsPecaModo === "tipo" ? "" : " hidden"}>${rsPecasTipo(ps)}</div>${rodape}`;
};

ACOES["res-peca-modo"] = function (b) {
  rsPecaModo = b.dataset.modo; LS.set("resPecaModo", rsPecaModo);
  const painel = b.closest("[data-painel]"); if (!painel) return;
  painel.querySelectorAll("[data-a=res-peca-modo]").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
  painel.querySelectorAll("[data-peca-modo]").forEach(d => { d.hidden = d.dataset.pecaModo !== rsPecaModo; });
};

if (S.vista === "adm-painel" && painel.dados) renderFolha();
