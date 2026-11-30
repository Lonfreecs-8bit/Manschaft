import test from 'node:test';
import assert from 'node:assert/strict';
import { TIPS, pickTips, greeting, wordOfDay, startSplash } from '../splash.js';

test('astuces adaptées à l’appareil, sans doublon', () => {
  const tablet = pickTips(true, () => 0.3, 50), pc = pickTips(false, () => 0.3, 50);
  assert.ok(tablet.every(t => !TIPS.find(x => x.t === t).kbd), 'pas de raccourcis clavier sur tablette');
  assert.ok(pc.every(t => !TIPS.find(x => x.t === t).touch), 'pas de « glisser » sur PC');
  assert.equal(new Set(tablet).size, tablet.length);
  assert.equal(pickTips(false, Math.random, 3).length, 3);
});
test('salutation selon l’heure (bornes)', () => {
  assert.equal(greeting(4), 'Guten Abend'); assert.equal(greeting(5), 'Guten Morgen'); assert.equal(greeting(11), 'Guten Morgen');
  assert.equal(greeting(12), 'Guten Tag'); assert.equal(greeting(17), 'Guten Tag'); assert.equal(greeting(18), 'Guten Abend'); assert.equal(greeting(23), 'Guten Abend');
});
test('mot du jour : stable dans la journée, court, jamais une liste d’alternatives', () => {
  const mk = (id, de_raw, fr, kind = 'de-fr') => ({ id, t: 'vocab', kind, de_raw, fr });
  const items = [mk('b', 'die Mauer', 'le mur'), mk('a', 'das Haus', 'la maison'), mk('c', 'a / b', 'x'), mk('d', 'x'.repeat(40), 'long'), { id: 'e', t: 'cloze' }, { id: 'f', t: 'vocab', kind: 'noun', de: 'Haus' }];
  assert.deepEqual(wordOfDay(items, 20260101), wordOfDay(items.slice().reverse(), 20260101));
  assert.ok(['das Haus', 'die Mauer'].includes(wordOfDay(items, 7).de));
  assert.equal(wordOfDay([], 1), null); assert.equal(wordOfDay([{ id: 'x', t: 'cloze' }], 1), null);
});
test('sans écran dans la page : ne fait rien et ne plante pas', async () => {
  const s = startSplash('full'); await s.ready({ hello: 'x' });
});
