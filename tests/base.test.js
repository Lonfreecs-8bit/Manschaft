import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseJsonl, planMerge, applyPlan, describePlan, checkRecord } from '../base.js';

const meta = '{"t":"meta","kind":"allemand-base","schemaVersion":1,"pack":"x","count":2}';
const a = { id: 'a', t: 'qa', course: 'EGAL05', unit: 'u', q: 'Q?', a: 'A', v: 1 };
const b = { id: 'b', t: 'cloze', course: 'EGAL01', unit: 'u', q: 'Q', a: ['x'], v: 1 };

test('lit un JSONL valide et ignore les lignes vides', () => {
  const r = parseJsonl([meta, JSON.stringify(a), '', JSON.stringify(b)].join('\n'));
  assert.equal(r.records.length, 2); assert.equal(r.errors.length, 0); assert.equal(r.meta.pack, 'x');
});
test('signale ligne et champ fautifs', () => {
  const r = parseJsonl([meta, '{pas du json', JSON.stringify({ ...b, id: 'c', a: [] }), JSON.stringify({ id: 'd', t: 'qa', course: 'X', unit: 'u' })].join('\n'));
  assert.equal(r.records.length, 0);
  assert.deepEqual(r.errors.map(e => e.line), [2, 3, 4]);
  assert.match(r.errors[1].msg, /« a » doit être une liste/);
  assert.match(r.errors[2].msg, /« q » manquant/);
});
test('refuse un autre type de fichier et les doublons', () => {
  const r = parseJsonl(['{"t":"meta","kind":"qcm-base","schemaVersion":1}', JSON.stringify(a), JSON.stringify(a)].join('\n'));
  assert.match(r.errors[0].msg, /autre type/); assert.match(r.errors[1].msg, /double/);
});
test('fusion : ajout, modification, suppression, inchangé, version plus ancienne', () => {
  const local = new Map([['a', a], ['b', b], ['z', { ...a, id: 'z', v: 3 }]]);
  const inc = [{ ...a, a: 'A2' }, b, { t: 'deleted', id: 'b' }, { ...a, id: 'n' }, { ...a, id: 'z', v: 2 }];
  const p = planMerge(local, inc);
  assert.equal(p.add.length, 1); assert.equal(p.update.length, 1); assert.deepEqual(p.del, ['b']); assert.equal(p.same, 1); assert.equal(p.older, 1);
  const m = applyPlan(local, p);
  assert.equal(m.get('a').a, 'A2'); assert.ok(!m.has('b')); assert.ok(m.has('n')); assert.equal(m.get('z').v, 3);
  assert.match(describePlan(p), /1 ajouté, 1 modifié, 1 supprimé/);
});
test('« deleted » sans id est refusé', () => { assert.ok(checkRecord({ t: 'deleted' }).length); });

const REAL = process.env.BASE || ''; // BASE=/chemin/base.jsonl node --test : vérifie la vraie base (jamais commitée)
test('la vraie base se lit sans erreur', { skip: !(REAL && fs.existsSync(REAL)) && 'définir BASE pour tester la vraie base' }, () => {
  const r = parseJsonl(fs.readFileSync(REAL, 'utf8'));
  assert.equal(r.errors.length, 0, JSON.stringify(r.errors.slice(0, 3)));
  assert.equal(r.records.length, r.meta.count);
});
