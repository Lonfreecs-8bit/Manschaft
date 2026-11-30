import test from 'node:test';
import assert from 'node:assert/strict';
import { BADGES, badgeCtx, earnedIds, titleFor } from '../badges.js';
import { bestStreak, dayKey } from '../stats.js';

const D = 86400000, T0 = new Date(2026, 0, 5, 12).getTime();
const att = (n, sc = 1, start = T0) => Array.from({ length: n }, (_, i) => ({ cid: 'c' + i, sc, ts: start + i * 60000 }));

test('aucun historique : aucun badge', () => { assert.deepEqual(earnedIds(badgeCtx({})), []); });
test('bornes exactes : 99 / 100 réponses', () => {
  assert.ok(!earnedIds(badgeCtx({ attempts: att(99) })).includes('v100'));
  assert.ok(earnedIds(badgeCtx({ attempts: att(100) })).includes('v100'));
});
test('série d’affilée interrompue par une erreur', () => {
  const a = [...att(9), { cid: 'x', sc: 0.5, ts: T0 + 10 * 60000 }, ...att(9, 1, T0 + D)];
  assert.ok(!earnedIds(badgeCtx({ attempts: a })).includes('run10'));
  assert.ok(earnedIds(badgeCtx({ attempts: att(10) })).includes('run10'));
});
test('meilleure série de jours, même après une pause', () => {
  const days = new Set([0, 1, 2, 5, 6, 7, 8].map(i => dayKey(T0 + i * D)));
  assert.equal(bestStreak(days), 4);
  assert.equal(bestStreak(new Set()), 0);
  const a = [0, 1, 2].map(i => ({ cid: 'a', sc: 1, ts: T0 + i * D }));
  assert.ok(earnedIds(badgeCtx({ attempts: a })).includes('s3'));
});
test('cartes acquises et mi-parcours d’un cours', () => {
  const states = new Map(Array.from({ length: 50 }, (_, i) => ['k' + i, { box: 3 }]));
  assert.ok(earnedIds(badgeCtx({ states })).includes('solid50'));
  assert.ok(!earnedIds(badgeCtx({ mastery: { A: { total: 4, seen: 4 } } })).includes('half'));
  assert.ok(earnedIds(badgeCtx({ mastery: { A: { total: 10, seen: 5 } } })).includes('half'));
});
test('identifiants uniques, titres par palier', () => {
  assert.equal(new Set(BADGES.map(b => b.id)).size, BADGES.length);
  assert.equal(titleFor(1), 'Débutant'); assert.equal(titleFor(2), 'Débutant'); assert.equal(titleFor(3), 'Apprenti'); assert.equal(titleFor(99), 'Maître');
});
