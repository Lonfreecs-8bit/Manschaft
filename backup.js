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

export const describeBackup = d =>
  `${d.states.length} carte${d.states.length > 1 ? 's' : ''} suivie${d.states.length > 1 ? 's' : ''}, ${d.attempts.length} réponse${d.attempts.length > 1 ? 's' : ''}` +
  (d.items && d.items.length ? `, base de ${d.items.length} éléments` : ', sans la base') + (d.exportedAt ? ` (exportée le ${d.exportedAt.slice(0, 10)})` : '');
