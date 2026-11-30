// Répétition espacée par QCM (boîtes de Leitner), plafonnée par la date d'examen.
export const DAY = 86400000;
export const INTERVALS = [1, 2, 4, 8, 16, 32]; // jours par boîte

export function startOfDay(t) { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }

export function daysUntil(dateStr, now = Date.now()) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const target = new Date(y, m - 1, d).getTime();
  return Math.round((target - startOfDay(now)) / DAY);
}

// state = { box, due } | undefined ; sc = score du barème (1, 0.7, 0.1, 0)
export function next(state, sc, now = Date.now(), examDate = null) {
  let box = state ? state.box : 0;
  if (sc === 1) box = Math.min(box + 1, INTERVALS.length - 1);
  else if (sc >= 0.7) box = Math.max(box, 0);
  else box = 0;
  let days = INTERVALS[box];
  if (sc < 1) days = Math.min(days, 2); // une erreur revient vite
  let due = startOfDay(now) + days * DAY;
  if (examDate) {
    const exam = startOfDay(new Date(examDate + 'T00:00:00').getTime());
    const cap = exam - DAY; // dernière révision la veille
    // Jamais « dû » le jour même : sinon un QCM réussi la veille de l'examen reviendrait aussitôt dans la séance.
    if (due > cap) due = Math.max(cap, startOfDay(now) + DAY);
  }
  return { box, due };
}
