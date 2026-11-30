// Traduction allemand → français des énoncés et passages. Aucun texte ne quitte l'appareil :
// 1) traduction fournie par la base (champs « q_fr » / « text_fr »), 2) traducteur intégré au navigateur (API Translator, exécuté sur l'appareil).
// Pas de service en ligne : le contenu des cours est privé.
const cache = new Map(); let inst = null;
export const loadCache = o => { for (const [k, v] of Object.entries(o || {})) if (typeof v === 'string') cache.set(k, v); };
export const dumpCache = (max = 300) => Object.fromEntries([...cache].slice(-max));

// Ce qui peut être traduit : énoncés de textes à trous et de questions en allemand, texte d'un poème.
// Jamais les thèmes / versions (la traduction est l'exercice) ni les cartes recto-verso (le verso est la réponse).
export function target(it) {
  if (!it) return null;
  if (it.t === 'cloze' || (it.t === 'qa' && it.lang === 'de')) return it.q ? { de: it.q, fr: it.q_fr || '' } : null;
  if (it.t === 'poem') return it.text ? { de: it.text, fr: it.text_fr || '' } : null;
  return null;
}
const api = () => (typeof globalThis.Translator !== 'undefined' ? globalThis.Translator : null);
const LANGS = { sourceLanguage: 'de', targetLanguage: 'fr' };
// Une API de navigateur qui ne répond jamais ne doit pas laisser « Traduction… » à l'écran : délai maximal.
const within = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('délai dépassé')), ms))]);
export const LIMITS = { check: 6000, run: 90000 }; // 90 s : le modèle peut devoir être téléchargé une fois

// 'device' (prêt) · 'download' (modèle à télécharger une fois) · 'none' (indisponible ici ; la base peut encore fournir les traductions)
export async function availability() {
  const T = api(); if (!T) return 'none';
  try { const a = await within(T.availability(LANGS), LIMITS.check); return a === 'available' ? 'device' : a === 'unavailable' ? 'none' : 'download'; } catch (e) { return 'none'; }
}
export async function translate({ de, fr }) {
  if (fr) return { ok: true, text: fr, src: 'base' };
  if (cache.has(de)) return { ok: true, text: cache.get(de), src: 'device' };
  const T = api(); if (!T) return { ok: false, why: 'none' };
  try {
    inst ||= await within(T.create(LANGS), LIMITS.run);
    const text = String(await within(inst.translate(de), LIMITS.run)).trim();
    if (!text) return { ok: false, why: 'error' };
    cache.set(de, text); return { ok: true, text, src: 'device', fresh: true };
  } catch (e) { inst = null; return { ok: false, why: 'error' }; }
}
