/* ---------- Natal: flocos de neve (cristais) a cair e logótipo com touca (pedido do Fabricio a 03/12/2026) ----------
 * Liga-se sozinho de 1 a 25 de dezembro e desliga-se depois, sem mexer em nada (até 26/12/2026 ia até 6 de janeiro).
 * Enquanto está ligado, as pétalas da abertura ficam escondidas (só neve).
 * A neve fica por cima do conteúdo mas por baixo do topo, do carrinho, do checkout e da gestão (z-index 10),
 * não apanha toques e não aparece a quem pediu menos animações no telemóvel.
 */
const NATAL_INICIO = "12-01";   // mês-dia
const NATAL_FIM = "12-25";      // mês-dia (inclusive, no mesmo ano)
const NATAL_LOGO_TOPO = "img/logo-simbolo-natal.png";
const NATAL_LOGO_ABERTURA = "img/logo-completo-natal.webp";

function emNatal(d = new Date()) {
  const md = String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  return md >= NATAL_INICIO && md <= NATAL_FIM;
}

/** Troca os dois logótipos pelos de Natal (topo e círculo da abertura). */
function logosNatal() {
  const topo = document.querySelector("#marca img");
  if (topo && !topo.src.includes(NATAL_LOGO_TOPO)) topo.src = NATAL_LOGO_TOPO;
  const ab = document.querySelector("#travessa.com-logo img");
  if (ab && !ab.src.includes(NATAL_LOGO_ABERTURA)) ab.src = NATAL_LOGO_ABERTURA;
}

/**
 * Desenha um cristal de neve de 6 pontas num canvas pequeno (desenhado uma vez e reutilizado).
 * modelo: 0 = ramos em V, 1 = ramos em V com ponta dupla, 2 = estrela com losango no centro.
 */
function cristal(modelo, px) {
  const c = document.createElement("canvas");
  c.width = c.height = px;
  const g = c.getContext("2d");
  const R = px / 2 - 3;
  g.translate(px / 2, px / 2);
  g.lineCap = "round";
  g.lineJoin = "round";
  function braco() {
    g.beginPath();
    g.moveTo(0, 0); g.lineTo(0, -R);
    const ramos = modelo === 2 ? [[0.55, 0.28]] : modelo === 1 ? [[0.38, 0.3], [0.68, 0.24]] : [[0.45, 0.32], [0.72, 0.2]];
    for (const [pos, tam] of ramos) {
      const y = -R * pos, t = R * tam;
      g.moveTo(0, y); g.lineTo(-t * 0.8, y - t);
      g.moveTo(0, y); g.lineTo(t * 0.8, y - t);
    }
    if (modelo === 1) { const y = -R * 0.9, t = R * 0.1; g.moveTo(0, y); g.lineTo(-t, y - t); g.moveTo(0, y); g.lineTo(t, y - t); }
    g.stroke();
  }
  function centro() {
    if (modelo !== 2) return;
    g.beginPath();
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, r = R * 0.22; g[i ? "lineTo" : "moveTo"](Math.sin(a) * r, -Math.cos(a) * r); }
    g.closePath(); g.stroke();
  }
  // 1.º contorno azulado (para se ver em fundo claro), depois o branco por cima
  for (const [cor, larg] of [["rgba(110,135,185,.45)", px * 0.075], ["rgba(255,255,255,.96)", px * 0.04]]) {
    g.strokeStyle = cor; g.lineWidth = larg;
    for (let i = 0; i < 6; i++) { braco(); g.rotate(Math.PI / 3); }
    centro();
  }
  return c;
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
  const modelos = [0, 1, 2].map(m => cristal(m, 64));
  let L = 0, A = 0, flocos = [], ultimo = 0, rodando = true;

  function novo(topo) {
    const t = 7 + Math.random() * 15;              // tamanho em px (7 a 22)
    return { x: Math.random() * L, y: topo ? -t - Math.random() * A * 0.2 : Math.random() * A,
             t, m: modelos[Math.floor(Math.random() * modelos.length)],
             v: 0.3 + t * 0.03 + Math.random() * 0.35,
             fase: Math.random() * 6.28, osc: 0.3 + Math.random() * 0.7,
             ang: Math.random() * 6.28, rot: (Math.random() - 0.5) * 0.02,
             alfa: 0.75 + Math.random() * 0.25 };
  }
  function medir() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    L = innerWidth; A = innerHeight;
    cv.width = Math.round(L * dpr); cv.height = Math.round(A * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round(Math.min(55, Math.max(22, L / 20)));
    while (flocos.length < n) flocos.push(novo(false));
    flocos.length = n;
  }
  function passo(tempo) {
    if (!rodando) return;
    const dt = Math.min(3, ultimo ? (tempo - ultimo) / 16.7 : 1);
    ultimo = tempo;
    const dpr = cv.width / L;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, L, A);
    for (const f of flocos) {
      f.fase += 0.012 * dt;
      f.y += f.v * dt;
      f.x += Math.sin(f.fase) * f.osc * 0.5 * dt;
      f.ang += f.rot * dt;
      if (f.y > A + f.t || f.x < -f.t || f.x > L + f.t) Object.assign(f, novo(true));
      ctx.setTransform(dpr, 0, 0, dpr, f.x * dpr, f.y * dpr);
      ctx.rotate(f.ang);
      ctx.globalAlpha = f.alfa;
      ctx.drawImage(f.m, -f.t / 2, -f.t / 2, f.t, f.t);
    }
    ctx.globalAlpha = 1;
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
  document.head.insertAdjacentHTML("beforeend", "<style>#petalas{display:none!important}</style>");
  try { CONFIG.logoUrl = NATAL_LOGO_TOPO; } catch (e) {}
  const montarAntesNatal = montarPagina;
  montarPagina = function () { montarAntesNatal(); logosNatal(); };
  logosNatal();
  if (document.body) nevar(); else addEventListener("DOMContentLoaded", nevar);
}
