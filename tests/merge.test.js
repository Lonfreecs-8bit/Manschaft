import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeBackup, describeMerge } from '../backup.js';

const A = { cid: 'a#1', iid: 'a', course: 'X', sc: 1, ts: 10 }, B = { cid: 'b#1', iid: 'b', course: 'X', sc: 0, ts: 20 };
const local = { states: [{ id: 'a#1', box: 1, last: 10 }], attempts: [A], reports: [], items: [{ id: 'a', v: 1 }], settings: { examsSet: false, exams: { X: '2027-01-11' }, simBest: { s: 8 }, simHist: [{ id: 's', ts: 1, got: 8 }] } };
const doc = { states: [{ id: 'a#1', box: 3, last: 50 }, { id: 'b#1', box: 0, last: 20 }], attempts: [A, B, { cid: 'z', sc: 'x', ts: 1 }], reports: [{ id: 'a', ts: 5, msg: 'm' }], items: [{ id: 'a', v: 2 }, { id: 'n', v: 1 }],
  settings: { examsSet: true, exams: { X: '2027-02-02' }, simBest: { s: 12, t: 5 }, simHist: [{ id: 's', ts: 1, got: 8 }, { id: 't', ts: 2, got: 5 }] } };

test('fusion : ajoute le neuf, garde le plus récent, ignore les réponses mal formées', () => {
  const m = mergeBackup(local, doc);
  assert.deepEqual(m.addAttempts.map(a => a.cid), ['b#1']);
  assert.equal(m.states.find(s => s.id === 'a#1').box, 3);
  assert.equal(m.states.length, 2);
  assert.deepEqual(m.addItems.map(i => i.id).sort(), ['a', 'n']);
  assert.equal(m.settings.simBest.s, 12); assert.equal(m.settings.simBest.t, 5);
  assert.equal(m.settings.simHist.length, 2);
  assert.equal(m.settings.exams.X, '2027-02-02'); // dates non réglées ici : celles de la sauvegarde
  assert.equal(m.counts.newAttempts, 1); assert.equal(m.counts.updStates, 1);
});
test('fusion : les dates réglées sur cet appareil sont gardées', () => {
  const m = mergeBackup({ ...local, settings: { ...local.settings, examsSet: true } }, doc);
  assert.equal(m.settings.exams.X, '2027-01-11');
});
test('fusion idempotente : une 2e fois, rien de nouveau', () => {
  const m1 = mergeBackup(local, doc);
  const after = { states: m1.states, attempts: [...local.attempts, ...m1.addAttempts], reports: m1.reports, items: [{ id: 'a', v: 2 }, { id: 'n', v: 1 }], settings: m1.settings };
  const m2 = mergeBackup(after, doc);
  assert.equal(m2.addAttempts.length, 0); assert.equal(m2.addItems.length, 0);
  assert.equal(m2.counts.newStates + m2.counts.updStates + m2.counts.newReports, 0);
  assert.match(describeMerge(m2.counts), /rien de nouveau/);
  assert.match(describeMerge(m1.counts), /1 réponse ajoutée/);
});
