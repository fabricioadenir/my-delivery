/* ---------- Fotos leves servidas pela Vercel (pedido do Fabricio a 06/12/2026: poupar o Supabase) ----------
 * O Supabase gratuito passou os 5 GB/mês de tráfego, quase tudo fotos: cada visita descarregava as fotos
 * inteiras (1400 px, ~300 kB), até para as miniaturas de 64 px.
 * O GitHub (scripts/fotos_otimizar.py, de 2 em 2 horas) cria versões WebP em /fotos/<id>-<largura>.webp
 * e a lista fotos/lista.js (window.FOTOS_PRONTAS). Aqui, sem mexer nos dados nem no resto do código:
 * - qualquer <img> com uma foto do Supabase que já tenha versões passa a usar a versão certa:
 *   miniatura (.foto, 64 px) → 256 px; cartão (.foto-g) → 828/1080 px; foto ampliada e o resto → 1400 px;
 * - vale para HTML posto com innerHTML/insertAdjacentHTML e para img.src = … (foto ampliada, pré-carregar);
 * - se uma versão falhar, a imagem volta sozinha à foto original do Supabase;
 * - fotos sem versões (acabadas de enviar) continuam a vir do Supabase até à próxima passagem do GitHub.
 * Os dados (D.produtos, gestão, gravar produto) continuam sempre com os endereços originais.
 */
const FOTO_SUPA = /^(https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/public\/fotos\/)([0-9a-f]{32})\.(jpg|jpeg|png|webp)$/;
const FOTO_LEVE = /\/fotos\/([0-9a-f]{32})-\d+\.webp$/;
let fotoBase = "";

/** Tipo de imagem pelas classes: miniatura, cartão ou grande. */
function fotoTipo(classes) {
  const c = " " + (classes || "") + " ";
  return c.includes(" foto ") ? "mini" : c.includes(" foto-g ") ? "cartao" : "grande";
}

/** Atributos da versão leve de uma foto do Supabase, ou null se ainda não houver versões. */
function fotoLeve(url, tipo) {
  const m = FOTO_SUPA.exec(String(url || ""));
  if (!m || !(window.FOTOS_PRONTAS || {})[m[2]]) return null;
  fotoBase = m[1];
  const v = w => `/fotos/${m[2]}-${w}.webp`;
  if (tipo === "mini") return { src: v(256) };
  if (tipo === "cartao") return { src: v(828), srcset: `${v(828)} 828w, ${v(1080)} 1080w`, sizes: "(min-width: 600px) 340px, 100vw" };
  return { src: v(1400) };
}

/** Devolve o endereço original (Supabase) de uma versão leve; os outros ficam iguais. */
function fotoOriginal(url) {
  const m = FOTO_LEVE.exec(String(url || "")), ext = m && (window.FOTOS_PRONTAS || {})[m[1]];
  return ext && fotoBase ? fotoBase + m[1] + "." + ext : url;
}

/** Troca, num pedaço de HTML, as fotos do Supabase pelas versões leves. */
function fotosNoHtml(html) {
  if (typeof html !== "string" || !html.includes("/storage/v1/object/public/fotos/")) return html;
  return html.replace(/<img\b[^>]*>/gi, tag => {
    if (/\ssrcset=/i.test(tag)) return tag;
    const s = /\ssrc="([^"]*)"/i.exec(tag); if (!s) return tag;
    const orig = s[1].replace(/&amp;/g, "&"), leve = fotoLeve(orig, fotoTipo((/\sclass="([^"]*)"/i.exec(tag) || [])[1]));
    if (!leve) return tag;
    return tag.replace(s[0], ` src="${leve.src}"${leve.srcset ? ` srcset="${leve.srcset}" sizes="${leve.sizes}"` : ""} data-orig="${s[1]}"`);
  });
}

(function () {
  const html = Object.getOwnPropertyDescriptor(Element.prototype, "innerHTML");
  Object.defineProperty(Element.prototype, "innerHTML", {
    configurable: true, enumerable: html.enumerable,
    get() { return html.get.call(this); },
    set(v) { html.set.call(this, fotosNoHtml(v)); },
  });
  const juntar = Element.prototype.insertAdjacentHTML;
  Element.prototype.insertAdjacentHTML = function (pos, v) { return juntar.call(this, pos, fotosNoHtml(v)); };

  const src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "src");
  Object.defineProperty(HTMLImageElement.prototype, "src", {
    configurable: true, enumerable: src.enumerable,
    get() { return src.get.call(this); },
    set(v) {
      delete this.dataset.falhou;
      const leve = fotoLeve(fotoOriginal(v), fotoTipo(this.className));
      this.removeAttribute("srcset"); this.removeAttribute("sizes");
      if (leve) { this.dataset.orig = fotoOriginal(v); src.set.call(this, leve.src); }
      else { delete this.dataset.orig; src.set.call(this, v); }
    },
  });

  /* Se a versão leve falhar, volta à foto original (uma vez por imagem). */
  window.addEventListener("error", ev => {
    const img = ev.target;
    if (!(img instanceof HTMLImageElement) || !img.dataset.orig || img.dataset.falhou) return;
    img.dataset.falhou = "1";
    img.removeAttribute("srcset"); img.removeAttribute("sizes");
    src.set.call(img, img.dataset.orig);
  }, true);
})();

/* A foto ampliada recebe o endereço da miniatura em que se tocou: passa sempre o original.
 * Este ficheiro carrega antes dos outros (para apanhar o menu logo à primeira), por isso espera por eles. */
document.addEventListener("DOMContentLoaded", () => {
  if (typeof abrirFoto !== "function") return;
  const abrirSemLeve = abrirFoto;
  abrirFoto = function (src, nome, origem) { return abrirSemLeve(fotoOriginal(src), nome, origem); };
});

/* Imagens já na página antes deste ficheiro carregar passam às versões leves (por segurança). */
document.querySelectorAll("img[src*='/storage/v1/object/public/fotos/']").forEach(img => {
  const orig = img.getAttribute("src"), leve = fotoLeve(orig, fotoTipo(img.className));
  if (!leve) return;
  img.dataset.orig = orig;
  if (leve.srcset) { img.setAttribute("sizes", leve.sizes); img.setAttribute("srcset", leve.srcset); }
  img.setAttribute("src", leve.src);
});
