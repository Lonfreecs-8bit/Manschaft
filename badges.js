// Badges : tout se déduit de l'historique (réponses, cartes, maîtrise), rien à synchroniser. Module pur.
import { activeDays, bestStreak } from './stats.js';

export const BADGES = [
  { id: 'first', fam: 'Débuts', name: 'Premier pas', desc: 'Répondre à une première carte', test: c => c.total >= 1 },
  { id: 'v100', fam: 'Volume', name: 'Cent réponses', desc: 'Répondre à 100 cartes', test: c => c.total >= 100 },
  { id: 'v500', fam: 'Volume', name: 'Cinq cents', desc: 'Répondre à 500 cartes', test: c => c.total >= 500 },
  { id: 'v1000', fam: 'Volume', name: 'Mille réponses', desc: 'Répondre à 1 000 cartes', test: c => c.total >= 1000 },
  { id: 's3', fam: 'Régularité', name: 'Trois jours de suite', desc: 'Réviser 3 jours consécutifs', test: c => c.bestStreak >= 3 },
  { id: 's7', fam: 'Régularité', name: 'Une semaine', desc: 'Réviser 7 jours consécutifs', test: c => c.bestStreak >= 7 },
  { id: 's30', fam: 'Régularité', name: 'Un mois', desc: 'Réviser 30 jours consécutifs', test: c => c.bestStreak >= 30 },
  { id: 'run10', fam: 'Excellence', name: 'Sans faute', desc: '10 réponses justes d’affilée', test: c => c.run >= 10 },
  { id: 'right100', fam: 'Excellence', name: 'Cent justes', desc: '100 réponses justes en tout', test: c => c.right >= 100 },
  { id: 'solid50', fam: 'Excellence', name: 'Bien ancré', desc: '50 cartes acquises (intervalle ≥ 8 jours)', test: c => c.solid >= 50 },
  { id: 'half', fam: 'Débuts', name: 'À mi-chemin', desc: 'Voir la moitié des cartes d’un cours', test: c => c.halfCourse },
  { id: 'lv5', fam: 'Volume', name: 'Niveau 5', desc: 'Atteindre le niveau 5', test: c => c.levelN >= 5 },
];

// attempts : [{ cid, sc, ts }] ; states : Map ou tableau d'états { box } ; mastery : { cours: { total, seen } }
export function badgeCtx({ attempts = [], states = new Map(), mastery = {}, levelN = 1 }) {
  const list = attempts.slice().sort((a, b) => a.ts - b.ts);
  let run = 0, best = 0, right = 0;
  for (const a of list) { if (a.sc === 1) { right++; run++; best = Math.max(best, run); } else run = 0; }
  const sts = states instanceof Map ? [...states.values()] : states;
  return {
    total: list.length, right, run: best, bestStreak: bestStreak(activeDays(list)), levelN,
    solid: sts.filter(s => s.box >= 3).length,
    halfCourse: Object.values(mastery).some(m => m.total >= 10 && m.seen / m.total >= 0.5),
  };
}
export const earnedIds = ctx => BADGES.filter(b => b.test(ctx)).map(b => b.id);

const TITLES = ['Débutant', 'Apprenti', 'Lecteur', 'Initié', 'Connaisseur', 'Spécialiste', 'Expert', 'Maître'];
export const titleFor = n => TITLES[Math.min(TITLES.length - 1, Math.floor((Math.max(1, n) - 1) / 2))];
