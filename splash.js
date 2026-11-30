// Écran d'ouverture : animation d'entrée, astuces qui défilent, salutation et « mot du jour » tirés de vos données (sur l'appareil).
// Il ne retarde jamais l'app plus que nécessaire : durée minimale courte, un toucher / une touche le passe. Fonctions pures testables sans navigateur.
import { reduced } from './motion.js';

export const TIPS = [
  { t: 'Les touches 1, 2, 3 notent vos cartes sans quitter le clavier.', kbd: true },
  { t: 'Appuyez sur T pour traduire un énoncé (à activer dans Réglages).', kbd: true },
  { t: '⌘ / Ctrl + K ouvre toutes les actions d’un seul geste.', kbd: true },
  { t: 'Glissez horizontalement pour passer d’un écran à l’autre.', touch: true },
  { t: 'Touchez « FR » pour traduire un énoncé, touchez encore pour le masquer.', touch: true },
  { t: 'Tout fonctionne en mode avion, même après un redémarrage.' },
  { t: 'Exportez une sauvegarde chaque semaine : vider Safari efface tout.' },
  { t: 'Une erreur revient vite à l’écran : c’est voulu, c’est ainsi qu’on retient.' },
  { t: 'Der, die, das : apprenez toujours l’article avec le nom.' },
  { t: 'En allemand, tous les noms prennent une majuscule.' },
  { t: 'Un peu chaque jour vaut mieux qu’une longue séance le dimanche.' },
  { t: 'Pas de clavier allemand ? La barre ä ö ü ß est juste au-dessus du champ.' },
];
// n astuces au hasard, adaptées à l'appareil (pas de raccourcis clavier sur tablette, pas de glisser sur PC).
export function pickTips(touch, rnd = Math.random, n = 3) {
  const pool = TIPS.filter(x => (touch ? !x.kbd : !x.touch));
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  return pool.slice(0, n).map(x => x.t);
}
export const greeting = h => (h >= 5 && h < 12 ? 'Guten Morgen' : h >= 12 && h < 18 ? 'Guten Tag' : 'Guten Abend');

// Un mot par jour (le même toute la journée), choisi parmi les listes de vocabulaire courtes de la base.
export function wordOfDay(items, key) {
  const list = items.filter(i => i && i.t === 'vocab' && (i.kind === 'de-fr' || i.kind === 'fr-de') && i.de_raw && i.fr
    && i.de_raw.length <= 32 && i.fr.length <= 48 && !/[\/;]/.test(i.de_raw)).sort((a, b) => (a.id < b.id ? -1 : 1));
  if (!list.length) return null;
  const it = list[Math.abs(key) % list.length];
  return { de: it.de_raw, fr: it.fr };
}

const MIN_MS = { full: 3000, short: 1000, quiet: 700 };
const REVEAL_MS = { full: 1750, short: 650, quiet: 0 }; // la salutation entre après le titre
const sleep = ms => new Promise(r => setTimeout(r, ms));

// Lance l'écran (déjà dessiné dans index.html, donc visible dès la première image). Renvoie { ready(info) } :
// à appeler quand l'app est prête ; l'écran s'efface alors (après la durée minimale, ou tout de suite si on l'a passé).
export function startSplash(mode, { touch = false } = {}) {
  const el = typeof document !== 'undefined' ? document.getElementById('splash') : null;
  const stub = { ready: async () => {} };
  if (!el) return stub;
  if (mode === 'off') { el.remove(); return stub; }
  const quiet = reduced(), MIN = quiet ? MIN_MS.quiet : (MIN_MS[mode] || MIN_MS.full);
  const behind = ['app', 'tabs'].map(id => document.getElementById(id)).filter(Boolean);
  behind.forEach(n => n.setAttribute('inert', ''));
  el.classList.add('live'); if (mode === 'short') el.classList.add('short'); if (quiet) el.classList.add('quiet');
  const bar = el.querySelector('.sp-bar i'), tipEl = el.querySelector('#sp-tip'), helloEl = el.querySelector('#sp-hello'), wordEl = el.querySelector('#sp-word');
  const t0 = performance.now(); let readyAt = null, shown = 0, raf = 0, tipTimer = 0, wake = null, skipped = false, done = false;

  // barre : avance en douceur jusqu'à 90 % pendant la durée minimale, puis termine quand l'app est prête
  const tick = now => {
    const target = readyAt !== null ? 1 : Math.min(0.9, ((now - t0) / MIN) * 0.9);
    shown += (target - shown) * 0.18; bar.style.transform = `scaleX(${shown.toFixed(3)})`; raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);

  // astuces : une toutes les 1,4 s (une seule en mode animations réduites)
  const tips = pickTips(touch); let ti = 0;
  const showTip = () => { tipEl.classList.remove('in'); void tipEl.offsetWidth; tipEl.textContent = tips[ti % tips.length]; tipEl.classList.add('in'); ti++; };
  showTip(); if (!quiet) tipTimer = setInterval(showTip, 1400);

  const skip = e => { if (e.type === 'keydown' && !['Enter', ' ', 'Escape'].includes(e.key)) return; e.preventDefault && e.preventDefault(); skipped = true; if (wake) wake(); };
  el.addEventListener('pointerdown', skip); document.addEventListener('keydown', skip);

  const exit = async () => {
    if (done) return; done = true;
    clearInterval(tipTimer); el.classList.add('out');
    document.removeEventListener('keydown', skip);
    await sleep(quiet ? 0 : 560);
    cancelAnimationFrame(raf); el.remove();
    behind.forEach(n => n.removeAttribute('inert'));
    const app = document.getElementById('app'); if (app && !quiet) { app.classList.add('enter'); setTimeout(() => app.classList.remove('enter'), 700); }
    const view = document.getElementById('view'); if (view) view.focus({ preventScroll: true });
  };
  const guard = setTimeout(() => api.ready({}), 12000); // filet : une app qui ne répond pas ne reste pas masquée
  const api = {
    async ready(info = {}) {
      if (readyAt !== null) return; readyAt = performance.now(); clearTimeout(guard);
      if (info.hello) helloEl.textContent = info.hello;
      if (info.word) { wordEl.replaceChildren(); const a = document.createElement('b'); a.lang = 'de'; a.textContent = info.word.de; wordEl.append('Wort des Tages · ', a, ' — ' + info.word.fr); }
      const reveal = () => { if (done) return; if (info.hello) helloEl.classList.add('on'); if (info.word) wordEl.classList.add('on'); };
      setTimeout(reveal, Math.max(0, REVEAL_MS[quiet ? 'quiet' : mode === 'short' ? 'short' : 'full'] - (performance.now() - t0)));
      const left = Math.max(0, MIN - (performance.now() - t0));
      await new Promise(res => { const h = setTimeout(res, left); wake = () => { clearTimeout(h); res(); }; if (skipped) wake(); });
      await exit();
    },
  };
  return api;
}
