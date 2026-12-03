/* ---------- Natal: neve a cair e logótipo com touca (pedido do Fabricio a 03/12/2026) ----------
 * Liga-se sozinho de 1 de dezembro a 6 de janeiro (Dia de Reis) e desliga-se depois, sem mexer em nada.
 * A neve fica por cima do conteúdo mas por baixo do topo, do carrinho, do checkout e da gestão (z-index 10),
 * não apanha toques e não aparece a quem pediu menos animações no telemóvel.
 */
const NATAL_INICIO = "12-01";   // mês-dia
const NATAL_FIM = "01-06";      // mês-dia (inclusive)
const NATAL_LOGO_TOPO = "img/logo-simbolo-natal.png";
const NATAL_LOGO_ABERTURA = "img/logo-completo-natal.webp";

function emNatal(d = new Date()) {
  const md = String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  return md >= NATAL_INICIO || md <= NATAL_FIM;
}

/** Troca os dois logótipos pelos de Natal (topo e círculo da abertura). */
function logosNatal() {
  const topo = document.querySelector("#marca img");
  if (topo && !topo.src.includes(NATAL_LOGO_TOPO)) topo.src = NATAL_LOGO_TOPO;
  const ab = document.querySelector("#travessa.com-logo img");
  if (ab && !ab.src.includes(NATAL_LOGO_ABERTURA)) ab.src = NATAL_LOGO_ABERTURA;
}

/** Neve num canvas fixo sobre a página. */
function nevar() {
  if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const cv = document.createElement("canvas");
  cv.id = "neve";
  cv.setAttribute("aria-hidden", "true");
  cv.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:10";
  document.body.appendChild(cv);
  const ctx = cv.getContext("2d");
  let L = 0, A = 0, flocos = [], ultimo = 0, rodando = true;

  function novo(topo) {
    const r = 1.2 + Math.random() * 2.6;
    return { x: Math.random() * L, y: topo ? -10 - Math.random() * A * 0.2 : Math.random() * A,
             r, v: 0.35 + r * 0.22 + Math.random() * 0.3, fase: Math.random() * 6.28, osc: 0.3 + Math.random() * 0.7 };
  }
  function medir() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    L = innerWidth; A = innerHeight;
    cv.width = Math.round(L * dpr); cv.height = Math.round(A * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round(Math.min(90, Math.max(35, L / 12)));
    while (flocos.length < n) flocos.push(novo(false));
    flocos.length = n;
  }
  function passo(t) {
    if (!rodando) return;
    const dt = Math.min(3, ultimo ? (t - ultimo) / 16.7 : 1);
    ultimo = t;
    ctx.clearRect(0, 0, L, A);
    for (const f of flocos) {
      f.fase += 0.012 * dt;
      f.y += f.v * dt;
      f.x += Math.sin(f.fase) * f.osc * 0.5 * dt;
      if (f.y > A + 6 || f.x < -10 || f.x > L + 10) Object.assign(f, novo(true));
      // contorno azulado leve para se ver também sobre fundo branco
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r + 0.8, 0, 6.2832); ctx.fillStyle = "rgba(120,140,185,.28)"; ctx.fill();
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.2832); ctx.fillStyle = "rgba(255,255,255,.92)"; ctx.fill();
    }
    requestAnimationFrame(passo);
  }
  medir();
  addEventListener("resize", medir);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) rodando = false;
    else if (!rodando) { rodando = true; ultimo = 0; requestAnimationFrame(passo); }
  });
  requestAnimationFrame(passo);
}

if (emNatal()) {
  try { CONFIG.logoUrl = NATAL_LOGO_TOPO; } catch (e) {}
  const montarAntesNatal = montarPagina;
  montarPagina = function () { montarAntesNatal(); logosNatal(); };
  logosNatal();
  if (document.body) nevar(); else addEventListener("DOMContentLoaded", nevar);
}
