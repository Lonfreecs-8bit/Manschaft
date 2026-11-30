import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBackup, validateBackup, describeBackup, cleanAttempts, validAttempt, looksLikeBackup } from '../backup.js';

test('une sauvegarde construite est valide et se décrit au singulier / pluriel', () => {
  const d = buildBackup({ states: [{ id: 'a#x', box: 1 }], attempts: [{ cid: 'a#x', sc: 1, ts: 1 }, { cid: 'a#x', sc: 0, ts: 2 }], now: 0 });
  assert.ok(validateBackup(d).ok);
  assert.match(describeBackup(d), /^1 carte suivie, 2 réponses, sans la base/);
});
test('refuse un autre fichier ou une version future', () => {
  assert.equal(validateBackup(null).ok, false);
  assert.match(validateBackup({ kind: 'x', states: [], attempts: [] }).errors[0], /pas une sauvegarde/);
  assert.match(validateBackup({ kind: 'manschaft-backup', version: 99, states: [], attempts: [] }).errors[0], /plus récente/);
});
test('écarte les réponses mal formées (évite une XP « NaN »)', () => {
  const list = [{ cid: 'a', sc: 1, ts: 5 }, { cid: 'a', sc: 'x', ts: 5 }, { cid: 'a', sc: 2, ts: 5 }, { sc: 1, ts: 5 }, null, { cid: 'b', sc: 0.5, ts: NaN }, { cid: 'c', sc: 0, ts: 9 }];
  assert.deepEqual(cleanAttempts(list).map(a => a.cid), ['a', 'c']);
  assert.equal(validAttempt({ cid: 'a', sc: 0.5, ts: 1 }), true);
  assert.deepEqual(cleanAttempts(undefined), []);
});
test('reconnaît une sauvegarde choisie à la place de la base', () => {
  assert.equal(looksLikeBackup(JSON.stringify(buildBackup({}))), true);
  assert.equal(looksLikeBackup('{"t":"meta","kind":"allemand-base"}\n{"id":"a"}'), false);
  assert.equal(looksLikeBackup('pas du json'), false);
  assert.equal(looksLikeBackup(''), false);
});
