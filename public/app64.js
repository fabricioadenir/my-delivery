/* ---------- Clientes: editar a morada na ficha + formulário de morada mais claro ----------
 * Pedido do Fabricio (21/12): a Nicole Sequeira escreveu a morada "Travessa José Carvalho, 3, Soutosa",
 * mas o pedido só mostrava "3, Soutosa". Quer poder corrigir a morada no menu dos clientes.
 *
 * 1. Ficha do cliente (Mais → Clientes → cliente) → bloco "Morada" → botão "Editar morada":
 *    rua e número, localidade e indicações. Grava no último pedido do cliente (o que a ficha mostra,
 *    o mapa usa e o "Registar pedido" preenche ao escrever o telemóvel), via
 *    PUT /api/admin/customers/address → customer_update_address() (só a equipa).
 * 2. Causa: no formulário da morada o primeiro campo era "Nome desta morada" (já com "Casa") e muitos
 *    clientes escreviam lá a rua; esse nome não vai para o pedido. Agora "Rua e número" vem primeiro e o
 *    nome fica no fim, como opcional.
 */

/* ---------- 2. formulário da morada (site) ---------- */
camposMorada = function (m) {
  return `<label class="campo"><span>Rua e número da porta</span><input type="text" name="rua" value="${esc(m.rua || "")}" autocomplete="address-line1" placeholder="Ex.: Rua do Outeiro, 9"></label>
    <div class="par">
      <label class="campo"><span>Localidade ou aldeia</span><input type="text" name="localidade" value="${esc(m.localidade || "")}" autocomplete="address-level2"></label>
      <label class="campo"><span>Concelho</span><select name="zona">${CONFIG.zonas.map(z => `<option value="${z.id}" ${m.zona === z.id ? "selected" : ""}>${esc(z.nome)}</option>`).join("")}</select></label>
    </div>
    <label class="campo"><span>Indicações para o estafeta</span><input type="text" name="ref" value="${esc(m.ref || "")}" placeholder="Cor da casa, andar, ao lado de…"><small>Opcional</small></label>
    <label class="campo"><span>Nome para esta morada</span><input type="text" name="rotulo" value="${esc(m.rotulo || "")}" placeholder="Casa, trabalho…"><small>Opcional. Só para a reconhecer depois (ex.: Casa). Escreva a rua no campo de cima.</small></label>`;
};

/* ---------- 1. editar a morada na ficha do cliente ---------- */
let cliMorada = null; // { key, rua, localidade, ref }

const vClienteSemEditar = vCliente;
vCliente = function () {
  const v = vClienteSemEditar();
  const c = cliDados.find(x => x.key === cliSel);
  if (!c || !c.orders) return v;
  const botao = `<button type="button" class="btn btn-sec" data-a="cli-morada" style="margin-top:.6rem">Editar morada</button>`;
  const fecho = "</ul></div>";
  const i = v.corpo.indexOf("<h3>Morada (último pedido)</h3>");
  if (i >= 0) {
    const f = v.corpo.indexOf(fecho, i);
    v.corpo = v.corpo.slice(0, f) + "</ul>" + botao + "</div>" + v.corpo.slice(f + fecho.length);
  } else {
    // sem morada guardada (raro): bloco só com o botão, antes dos dados guardados
    const bloco = `<div class="grupo"><h3>Morada</h3><p style="margin:0">Sem morada no último pedido.</p>${botao}</div>`;
    const j = v.corpo.indexOf("<h3>Dados guardados no site</h3>");
    const k = j >= 0 ? v.corpo.lastIndexOf('<div class="grupo">', j) : -1;
    v.corpo = k >= 0 ? v.corpo.slice(0, k) + bloco + v.corpo.slice(k) : v.corpo + bloco;
  }
  return v;
};
VISTAS["adm-cliente"] = vCliente;

function vClienteMorada() {
  const c = cliDados.find(x => x.key === cliSel);
  if (!c || !cliMorada || cliMorada.key !== c.key) return { titulo: "Editar morada", corpo: `<p><button type="button" class="ligacao" data-a="cli-voltar">Voltar aos clientes</button></p><p>Cliente não encontrado.</p>` };
  const m = cliMorada;
  return { titulo: "Editar morada",
    corpo: `<p style="margin-bottom:1rem"><button type="button" class="ligacao" data-a="cli-morada-voltar">Voltar à ficha</button></p>
      <p style="margin:0 0 1rem"><strong>${esc(c.name)}</strong> · ${esc(c.phone)}</p>
      <div class="grupo">
        <label class="campo"><span>Rua e número da porta</span><input type="text" name="cm_rua" value="${esc(m.rua)}" autocomplete="off"></label>
        <label class="campo"><span>Localidade ou aldeia</span><input type="text" name="cm_localidade" value="${esc(m.localidade)}" autocomplete="off"></label>
        <label class="campo"><span>Indicações para o estafeta</span><input type="text" name="cm_ref" value="${esc(m.ref)}" autocomplete="off"><small>Opcional</small></label>
      </div>
      <p class="cli-nota">Fica gravada no último pedido do cliente: é a que aparece aqui, no mapa e ao registar um pedido novo com este telemóvel. Os pedidos anteriores ficam como estavam.</p>`,
    pe: `<div id="erros"></div><button type="button" class="btn btn-bloco" data-a="cli-morada-guardar">Guardar morada</button>` };
}
VISTAS["adm-cliente-morada"] = vClienteMorada;

Object.assign(ACOES, {
  "cli-morada"() {
    const c = cliDados.find(x => x.key === cliSel); if (!c) return;
    cliMorada = { key: c.key, rua: c.street || "", localidade: c.locality || "", ref: c.reference || "" };
    abrir("adm-cliente-morada");
  },
  "cli-morada-voltar"() { cliMorada = null; abrir("adm-cliente"); },
  async "cli-morada-guardar"(b) {
    const c = cliDados.find(x => x.key === cliSel); if (!c || !cliMorada) return;
    const val = n => (campo(n) ? campo(n).value : "").trim();
    const rua = val("cm_rua"), localidade = val("cm_localidade"), ref = val("cm_ref");
    if (!rua || !localidade) return mostrarErros(["Escreva a rua e a localidade."]);
    if (rua === (c.street || "") && localidade === (c.locality || "") && ref === (c.reference || "")) return mostrarErros(["Ainda não mudou nada na morada."]);
    b.disabled = true;
    try {
      await api("/admin/customers/address", { method: "PUT", auth: true, body: { phone: c.phone, street: rua, locality: localidade, reference: ref || null } });
    } catch (err) {
      b.disabled = false;
      if (err.status === 401 || err.status === 403) return erroGestao(err);
      return mostrarErros([err.message]);
    }
    Object.assign(c, { street: rua, locality: localidade, reference: ref || null });
    cliMorada = null;
    try { cliDados = ((await api("/admin/customers/overview", { auth: true })) || []).map(cliNum); } catch (err) { /* fica a versão local */ }
    if (typeof carregarInicio === "function") Promise.resolve(carregarInicio(true)).catch(() => { /* pedidos atualizam-se depois */ });
    abrir("adm-cliente");
    brinde("Morada atualizada");
  }
});
