// Sauvegarde complète (progression, réglages, signalements, et base en option). Module pur.
export const BACKUP_KIND = 'manschaft-backup';
export const BACKUP_VERSION = 1;

export function buildBackup({ states = [], attempts = [], settings = {}, reports = [], items = [], includeBase = true, now = Date.now() }) {
  return { kind: BACKUP_KIND, version: BACKUP_VERSION, exportedAt: new Date(now).toISOString(), states, attempts, settings, reports, items: includeBase ? items : [] };
}

export function validateBackup(doc) {
  const errors = [];
  if (!doc || typeof doc !== 'object') return { ok: false, errors: ['fichier illisible'] };
  if (doc.kind !== BACKUP_KIND) errors.push('ce fichier n’est pas une sauvegarde de cette app');
  if (doc.version > BACKUP_VERSION) errors.push('sauvegarde créée par une version plus récente de l’app');
  for (const k of ['states', 'attempts']) if (!Array.isArray(doc[k])) errors.push(`champ « ${k} » manquant`);
  if (Array.isArray(doc.states) && doc.states.some(s => !s || typeof s.id !== 'string' || typeof s.box !== 'number')) errors.push('progression mal formée');
  return { ok: errors.length === 0, errors };
}

// Réponse exploitable : identifiant de carte, note entre 0 et 1, horodatage. Les autres sont écartées à la restauration
// (sinon l'XP devient « NaN » et les statistiques se faussent).
export const validAttempt = a => !!a && typeof a.cid === 'string' && typeof a.sc === 'number' && a.sc >= 0 && a.sc <= 1 && Number.isFinite(a.ts);
export const cleanAttempts = list => (Array.isArray(list) ? list.filter(validAttempt) : []);

// Reconnaît une sauvegarde (même choisie par erreur dans « Importer la base »).
export function looksLikeBackup(text) {
  const t = String(text || '').trimStart();
  if (!t.startsWith('{')) return false;
  try { const d = JSON.parse(t); return !!d && d.kind === BACKUP_KIND; } catch (e) { return false; }
}

export const describeBackup = d =>
  `${d.states.length} carte${d.states.length > 1 ? 's' : ''} suivie${d.states.length > 1 ? 's' : ''}, ${d.attempts.length} réponse${d.attempts.length > 1 ? 's' : ''}` +
  (d.items && d.items.length ? `, base de ${d.items.length} éléments` : ', sans la base') + (d.exportedAt ? ` (exportée le ${d.exportedAt.slice(0, 10)})` : '');

// Fusion (sans rien perdre) : réponses ajoutées si absentes, carte gardée avec sa dernière révision la plus récente,
// éléments de base manquants ou plus récents ajoutés, meilleures notes d'examen conservées. Idempotente.
// local / doc : { states, attempts, reports, items, settings }. Renvoie ce qu'il faut écrire + des compteurs.
export function mergeBackup(local, doc) {
  const sMap = new Map((local.states || []).map(s => [s.id, s])); let newStates = 0, updStates = 0;
  for (const s of doc.states || []) {
    const c = sMap.get(s.id);
    if (!c) { sMap.set(s.id, s); newStates++; } else if ((s.last || 0) > (c.last || 0)) { sMap.set(s.id, s); updStates++; }
  }
  const key = a => a.cid + '|' + a.ts, seen = new Set((local.attempts || []).map(key)), addAttempts = [];
  for (const a of cleanAttempts(doc.attempts)) { const k = key(a); if (!seen.has(k)) { seen.add(k); addAttempts.push(a); } }
  const rk = r => r.id + '|' + r.ts, rs = new Set((local.reports || []).map(rk));
  const reports = (local.reports || []).concat((doc.reports || []).filter(r => r && !rs.has(rk(r))));
  const iMap = new Map((local.items || []).map(i => [i.id, i])), addItems = [];
  for (const i of doc.items || []) { const c = iMap.get(i.id); if (!c || (i.v || 1) > (c.v || 1)) addItems.push(i); }
  const ls = local.settings || {}, ds = doc.settings || {}, settings = { ...ds, ...ls };
  if (!ls.examsSet && ds.examsSet) { settings.exams = ds.exams; settings.examsSet = true; }
  settings.simBest = { ...(ds.simBest || {}) };
  for (const [id, v] of Object.entries(ls.simBest || {})) settings.simBest[id] = Math.max(v, settings.simBest[id] ?? v);
  const hk = h => h.id + '|' + h.ts, hs = new Set((ls.simHist || []).map(hk));
  settings.simHist = (ls.simHist || []).concat((ds.simHist || []).filter(h => h && !hs.has(hk(h))));
  return { states: [...sMap.values()], addAttempts, reports, addItems, settings,
    counts: { newStates, updStates, newAttempts: addAttempts.length, newItems: addItems.length, newReports: reports.length - (local.reports || []).length } };
}
const pl = (n, a, b) => (n > 1 ? b : a);
export const describeMerge = c => {
  const parts = [];
  if (c.newAttempts) parts.push(`${c.newAttempts} réponse${pl(c.newAttempts, '', 's')} ajoutée${pl(c.newAttempts, '', 's')}`);
  if (c.newStates) parts.push(`${c.newStates} carte${pl(c.newStates, '', 's')} suivie${pl(c.newStates, '', 's')} ajoutée${pl(c.newStates, '', 's')}`);
  if (c.updStates) parts.push(`${c.updStates} carte${pl(c.updStates, '', 's')} mise${pl(c.updStates, '', 's')} à jour`);
  if (c.newItems) parts.push(`${c.newItems} élément${pl(c.newItems, '', 's')} de base ajouté${pl(c.newItems, '', 's')}`);
  if (c.newReports) parts.push(`${c.newReports} signalement${pl(c.newReports, '', 's')}`);
  return parts.length ? parts.join(', ') : 'rien de nouveau : cet appareil contient déjà tout';
};
