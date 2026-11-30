// Planification des séances, maîtrise, examens blancs et récompenses. Module pur.
import { DAY, startOfDay } from './scheduler.js';

export const DEFAULT_EXAMS = { EGAL01: '2027-01-11', EGAL02: '2027-01-11', EGAL04: '2027-01-11', EGAL05: '2027-01-11', EGAL06: '2027-01-11', TRANSV: '' };

const endOfToday = now => startOfDay(now) + DAY;
export const isDue = (st, now = Date.now()) => !!st && st.due < endOfToday(now);
export const isNew = st => !st;

// Rotation par cours pour éviter une séance faite d'un seul cours.
function roundRobin(groups, n) {
  const keys = Object.keys(groups).filter(k => groups[k].length);
  const out = []; let i = 0;
  while (out.length < n && keys.some(k => groups[k].length)) {
    const k = keys[i % keys.length]; i++;
    if (groups[k].length) out.push(groups[k].shift());
  }
  return out;
}
const byCourse = cards => cards.reduce((g, c) => ((g[c.course] ||= []).push(c), g), {});

// Proximité de l'examen : plus l'examen est proche, plus le cours passe devant.
export function urgency(course, exams, now = Date.now()) {
  const d = exams && exams[course];
  if (!d) return 0;
  const days = Math.round((new Date(d + 'T00:00:00').getTime() - startOfDay(now)) / DAY);
  return days < 0 ? 0 : 1 / Math.max(days, 1);
}

// Séance du jour : cartes dues d'abord (les plus en retard), puis nouvelles cartes prioritaires, réparties par cours.
export function daily(cards, states, { n = 20, maxNew = 10, now = Date.now(), exams = DEFAULT_EXAMS, courses = null } = {}) {
  const pool = courses ? cards.filter(c => courses.includes(c.course)) : cards;
  const due = pool.filter(c => isDue(states.get(c.cid), now)).sort((a, b) => states.get(a.cid).due - states.get(b.cid).due);
  const fresh = pool.filter(c => isNew(states.get(c.cid)))
    .sort((a, b) => (a.pri - b.pri) || (urgency(b.course, exams, now) - urgency(a.course, exams, now)));
  const takeDue = roundRobin(byCourse(due), n);
  const room = Math.min(maxNew, n - takeDue.length);
  const takeNew = room > 0 ? roundRobin(byCourse(fresh), room) : [];
  return [...takeDue, ...takeNew];
}

// Sélection libre (écran « S'entraîner ») : filtre puis ordre « à revoir d'abord ».
export function pick(cards, states, { course, unit, kind, kindOf, n = 20, onlyDue = false, now = Date.now(), rnd = Math.random } = {}) {
  let pool = cards.filter(c => (!course || c.course === course) && (!unit || c.unit === unit) && (!kind || kindOf(c) === kind));
  if (onlyDue) pool = pool.filter(c => isDue(states.get(c.cid), now));
  const rank = c => { const s = states.get(c.cid); if (!s) return 1; if (isDue(s, now)) return 0; return 2 + s.box; };
  const shuffled = pool.map(c => [rank(c), rnd(), c]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]);
  return shuffled.slice(0, n);
}

// Maîtrise : part des cartes vues et part des cartes « acquises » (boîte ≥ 3, soit 8 jours d'intervalle).
export function mastery(cards, states) {
  const m = {};
  for (const c of cards) {
    const k = c.course; const o = (m[k] ||= { total: 0, seen: 0, solid: 0, due: 0 });
    const s = states.get(c.cid); o.total++;
    if (s) { o.seen++; if (s.box >= 3) o.solid++; if (isDue(s)) o.due++; }
  }
  return m;
}
export const unitsOf = (cards, course) => [...new Set(cards.filter(c => c.course === course).map(c => c.unit))];

// Examen blanc : résout les références ; renvoie les parties avec leurs éléments, sans les références cassées.
export function resolveSim(sim, byId) {
  return (sim.parts || []).map(p => {
    const items = p.ids.map(id => byId.get(id)).filter(Boolean);
    return { ...p, items, missing: p.ids.length - items.length };
  });
}
// Note sur le total : somme des points × fraction obtenue par question.
export function simScore(parts, grades) {
  let got = 0, max = 0;
  parts.forEach((p, pi) => p.items.forEach((it, ii) => {
    const pts = p.kind === 'poem' ? (p.pts || []).reduce((a, b) => a + b, 0) : (p.pts ? p.pts[ii] : 1);
    max += pts; got += pts * (grades[`${pi}:${ii}`] ?? 0);
  }));
  return { got: Math.round(got * 2) / 2, max };
}

// Récompenses simples : XP et niveau.
export const xpFor = sc => Math.round(sc * 10) + (sc === 1 ? 2 : 0);
export const levelStart = n => 50 * (n - 1) * n;
export function levelFor(xp) {
  let n = 1; while (levelStart(n + 1) <= xp) n++;
  const a = levelStart(n), b = levelStart(n + 1);
  return { n, into: xp - a, span: b - a, p: (xp - a) / (b - a) };
}
