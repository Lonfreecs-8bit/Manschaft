// Base d'entraînement (JSONL) : lecture, validation par type, fusion par identifiant (upsert).
// Module pur : aucune dépendance au navigateur (testé en Node).

export const KIND = 'allemand-base';
export const SCHEMA = 1;
export const TYPES = ['vocab', 'cloze', 'qa', 'translation', 'term', 'poem', 'exam_sim'];
const COMMON = ['id', 't', 'course', 'unit'];
const ORIGINS = ['doc', 'doc+claude', 'claude'];
const REVIEWS = ['ok', 'a_verifier', 'auto'];
const empty = v => v === undefined || v === null || v === '';

// Contrôle d'un élément ; renvoie la liste des problèmes (chaînes), vide si l'élément est valide.
export function checkRecord(r) {
  const p = [];
  if (!r || typeof r !== 'object' || Array.isArray(r)) return ['ligne qui n’est pas un objet JSON'];
  if (r.t === 'deleted') return typeof r.id === 'string' && r.id ? [] : ['« deleted » sans id'];
  for (const k of COMMON) if (empty(r[k])) p.push(`champ « ${k} » manquant`);
  if (!empty(r.t) && !TYPES.includes(r.t)) p.push(`type « ${r.t} » inconnu`);
  if (r.origin !== undefined && !ORIGINS.includes(r.origin)) p.push('champ « origin » invalide');
  if (r.review !== undefined && !REVIEWS.includes(r.review)) p.push('champ « review » invalide');
  const req = (...ks) => ks.forEach(k => { if (empty(r[k])) p.push(`${r.t} : champ « ${k} » manquant`); });
  switch (r.t) {
    case 'vocab':
      if (r.kind === 'noun') req('de', 'art', 'pl');
      else if (r.kind === 'verb') req('de', 'pret', 'perf');
      else if (r.kind === 'de-fr' || r.kind === 'fr-de') req('fr', 'de_raw');
      else p.push('vocab : « kind » invalide');
      break;
    case 'cloze': req('q'); if (!Array.isArray(r.a) || !r.a.length) p.push('cloze : « a » doit être une liste de réponses'); break;
    case 'qa': req('q', 'a'); break;
    case 'translation': req('text', 'model'); if (!['de-fr', 'fr-de'].includes(r.dir)) p.push('translation : « dir » doit valoir de-fr ou fr-de'); break;
    case 'term': req('term', 'defn'); break;
    case 'poem': req('title', 'text'); break;
    case 'exam_sim': if (!Array.isArray(r.parts) || !r.parts.length) p.push('exam_sim : « parts » manquant'); break;
  }
  return p;
}

// Lit un texte JSONL. Renvoie { meta, records, errors } ; errors : [{ line, msg }].
// Les lignes invalides sont écartées ; les autres sont gardées.
export function parseJsonl(text, { maxErrors = 50 } = {}) {
  const out = { meta: null, records: [], errors: [] };
  const lines = String(text || '').replace(/^﻿/, '').split(/\r?\n/);
  const seen = new Set();
  lines.forEach((raw, i) => {
    const line = raw.trim();
    if (!line) return;
    const n = i + 1;
    let r;
    try { r = JSON.parse(line); } catch (e) { push(n, 'JSON illisible'); return; }
    if (r && r.t === 'meta') {
      if (r.kind !== KIND) push(n, `fichier d’un autre type (« ${r.kind} »)`);
      else if (r.schemaVersion > SCHEMA) push(n, `version de format ${r.schemaVersion} trop récente pour l’app (≤ ${SCHEMA})`);
      out.meta = r; return;
    }
    const pb = checkRecord(r);
    if (pb.length) { push(n, `${r && r.id ? r.id + ' : ' : ''}${pb.join(' ; ')}`); return; }
    if (seen.has(r.id)) { push(n, `${r.id} : identifiant en double dans le fichier`); return; }
    seen.add(r.id);
    out.records.push(r);
  });
  if (!out.meta && out.records.length === 0 && out.errors.length === 0) push(0, 'fichier vide');
  return out;
  function push(line, msg) { if (out.errors.length < maxErrors) out.errors.push({ line, msg }); }
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Prépare la fusion d'un import dans la base locale (Map id → élément).
// Nouveau → ajouté ; même id avec contenu différent → remplacé (sauf version plus ancienne) ; « deleted » → retiré.
export function planMerge(local, incoming) {
  const plan = { add: [], update: [], del: [], same: 0, older: 0 };
  for (const r of incoming) {
    const cur = local.get(r.id);
    if (r.t === 'deleted') { if (cur) plan.del.push(r.id); continue; }
    if (!cur) plan.add.push(r);
    else if ((r.v || 1) < (cur.v || 1)) plan.older++;
    else if (same(cur, r)) plan.same++;
    else plan.update.push(r);
  }
  return plan;
}

export const describePlan = p =>
  `${p.add.length} ajouté${p.add.length > 1 ? 's' : ''}, ${p.update.length} modifié${p.update.length > 1 ? 's' : ''}, ${p.del.length} supprimé${p.del.length > 1 ? 's' : ''}` +
  (p.same ? `, ${p.same} inchangé${p.same > 1 ? 's' : ''}` : '') + (p.older ? `, ${p.older} ignoré${p.older > 1 ? 's' : ''} (version plus ancienne)` : '');

// Applique un plan à une Map (copie) : utile pour les tests et l'aperçu.
export function applyPlan(local, plan) {
  const m = new Map(local);
  for (const r of plan.add) m.set(r.id, r);
  for (const r of plan.update) m.set(r.id, r);
  for (const id of plan.del) m.delete(id);
  return m;
}

export const COURSES = {
  EGAL01: 'Grammaire (L1EGAL01)', EGAL02: 'Module de langue (L1EGAL02)', EGAL04: 'Littérature (L1EGAL04)',
  EGAL05: 'Civilisation (L1EGAL05)', EGAL06: 'Bande dessinée (L1EGAL06)', TRANSV: 'Vocabulaire Goethe B1',
};
export const SHORT = { EGAL01: 'Grammaire', EGAL02: 'Langue', EGAL04: 'Littérature', EGAL05: 'Civilisation', EGAL06: 'BD', TRANSV: 'Goethe B1' };
export const courseName = c => COURSES[c] || c;
