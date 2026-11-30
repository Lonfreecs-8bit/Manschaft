// Mouvement : jetons et assistants. Tout passe par transform / opacity ; rien ne bloque un clic ; « animations réduites » respecté.
export const T = { press: 80, fast: 140, base: 200, slow: 320, count: 600 };
export const EASE = { out: 'cubic-bezier(.2,.8,.2,1)', in: 'cubic-bezier(.4,0,1,1)' };

let setting = 'auto'; // 'auto' (suit l'iPad) | 'full' | 'reduced'
const mq = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
export const setMotion = v => { setting = v; };
export const reduced = () => setting === 'reduced' || (setting === 'auto' && mq.matches);

const seen = new Set();
// vrai la première fois seulement (par lancement de l'app) : compteurs et reflet d'accueil
export const once = key => { if (seen.has(key)) return false; seen.add(key); return true; };

export function animate(el, frames, opts = {}) {
  if (!el || !el.animate || reduced()) return null;
  return el.animate(frames, { duration: T.base, easing: EASE.out, fill: 'both', ...opts });
}

// Nombre qui compte jusqu'à sa valeur (compteurs). fmtFn : nombre → texte.
export function countTo(el, to, { from = 0, ms = T.count, fmtFn = String } = {}) {
  if (!el) return;
  if (reduced() || from === to) { el.textContent = fmtFn(to); return; }
  const t0 = performance.now();
  const step = now => {
    const p = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - p, 3);
    el.textContent = fmtFn(from + (to - from) * e);
    if (p < 1 && el.isConnected) requestAnimationFrame(step); else el.textContent = fmtFn(to);
  };
  requestAnimationFrame(step);
}

// Note au rouleau : chaque chiffre est une colonne 0-9 qui glisse jusqu'à sa valeur.
export function roll(el, text) {
  el.setAttribute('aria-label', text);
  if (reduced()) { el.textContent = text; return; }
  el.innerHTML = [...text].map(ch => /\d/.test(ch)
    ? `<span class="rd" aria-hidden="true"><span class="rc" data-d="${ch}">${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].join('<br>')}</span></span>`
    : `<span aria-hidden="true">${ch}</span>`).join('');
  el.querySelectorAll('.rc').forEach((c, i) => {
    const d = +c.dataset.d;
    c.animate([{ transform: 'translateY(0)' }, { transform: `translateY(${-d * 1.1}em)` }],
      { duration: 400, easing: EASE.out, fill: 'forwards', delay: i * 40 });
  });
}

// Remplace le contenu d'un hôte avec un glissement : le nouveau arrive de 12 px, l'ancien part de 8 px (fantôme sans clic).
// dir = 1 (suivant) ou -1 (précédent). make() renvoie le nouveau nœud.
export function swap(host, make, dir = 1) {
  const node = make();
  const old = host.firstElementChild;
  if (reduced() || !old || !host.animate) { host.replaceChildren(node); if (!reduced() && node.animate) animate(node, [{ opacity: 0 }, { opacity: 1 }], { duration: 100 }); return node; }
  const hr = host.getBoundingClientRect(), r = old.getBoundingClientRect();
  old.querySelectorAll('[id]').forEach(e => e.removeAttribute('id'));
  old.removeAttribute('id');
  old.style.cssText += `;position:absolute;left:${r.left - hr.left}px;top:${r.top - hr.top}px;width:${r.width}px;pointer-events:none;`;
  old.setAttribute('aria-hidden', 'true'); old.querySelectorAll('[tabindex]').forEach(e => e.removeAttribute('tabindex'));
  host.replaceChildren(node, old);
  old.animate([{ opacity: 1, transform: 'translateX(0)' }, { opacity: 0, transform: `translateX(${-8 * dir}px)` }],
    { duration: Math.round(T.base * .6), easing: EASE.in, fill: 'forwards' }).onfinish = () => old.remove();
  node.animate([{ opacity: 0, transform: `translateX(${12 * dir}px)` }, { opacity: 1, transform: 'translateX(0)' }],
    { duration: T.base, easing: EASE.out });
  return node;
}

// Halo de survol : variables --mx / --my mises à jour une fois par image, seulement si l'appareil sait survoler.
export function spotlight(root = document) {
  if (typeof matchMedia !== 'function' || !matchMedia('(hover: hover)').matches) return;
  let raf = 0, last = null;
  root.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    last = e; if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0; const el = last.target.closest && last.target.closest('.spot'); if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', (last.clientX - r.left) + 'px'); el.style.setProperty('--my', (last.clientY - r.top) + 'px');
    });
  }, { passive: true });
}
