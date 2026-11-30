// Statistiques calculées à partir de l'historique des réponses (aucun stockage supplémentaire). Fonctions pures.
export const dayKey = t => { const d = new Date(t); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };

export const activeDays = attempts => new Set(attempts.map(a => dayKey(a.ts)));

// Série : jours consécutifs avec au moins une réponse. Si aujourd'hui est encore vide, on compte à partir d'hier
// (la série ne retombe à 0 qu'à la fin d'une journée sans révision).
export function streak(days, now = Date.now()) {
  const d = new Date(now); d.setHours(12, 0, 0, 0);
  if (!days.has(dayKey(d.getTime()))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (days.has(dayKey(d.getTime()))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

// Les n derniers jours, du plus ancien à aujourd'hui : [true, false, …]
export function lastDays(days, n = 7, now = Date.now()) {
  const out = [], d = new Date(now); d.setHours(12, 0, 0, 0);
  for (let i = 0; i < n; i++) { out.unshift(days.has(dayKey(d.getTime()))); d.setDate(d.getDate() - 1); }
  return out;
}

// Nombre de réponses du jour en mode « séance du jour »
export function doneToday(attempts, now = Date.now()) {
  const k = dayKey(now);
  return attempts.filter(a => a.mode === 'daily' && dayKey(a.ts) === k).length;
}

// Plus longue série de jours consécutifs actifs (historique complet).
export function bestStreak(days) {
  const ks = [...days].sort((a, b) => a - b); let best = 0, run = 0, prev = null;
  for (const k of ks) {
    const d = new Date(Math.floor(k / 10000), Math.floor(k / 100) % 100 - 1, k % 100, 12);
    run = prev !== null && Math.round((d - prev) / 86400000) === 1 ? run + 1 : 1;
    best = Math.max(best, run); prev = d;
  }
  return best;
}
