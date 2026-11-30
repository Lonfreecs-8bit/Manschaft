import test from 'node:test';
import assert from 'node:assert/strict';
import { cardsFor, allCards, kindOf } from '../cards.js';
import { daily, pick, mastery, resolveSim, simScore, levelFor } from '../plan.js';
import { next, DAY } from '../scheduler.js';
import { buildBackup, validateBackup } from '../backup.js';

const noun = { id: 'n1', t: 'vocab', kind: 'noun', course: 'TRANSV', unit: 'Goethe B1', de: 'Apfel', art: 'der', pl: 'Äpfel', pl_src: '¨-', pri: 3 };
const verb = { id: 'v1', t: 'vocab', kind: 'verb', course: 'EGAL02', unit: 'F3', de: 'kommen', pres3: 'kommt', pret: 'kam', perf: 'ist gekommen', pri: 1 };
const qa = { id: 'q1', t: 'qa', course: 'EGAL05', unit: 'S3', q: 'Q?', a: 'A', kw: ['A'], lang: 'de', pri: 1 };
const voc = { id: 'w1', t: 'vocab', kind: 'fr-de', course: 'EGAL04', unit: 'V', fr: 'le poème', de_raw: 'das Gedicht (e)', pri: 1 };

test('cartes par type', () => {
  const [g, p] = cardsFor(noun);
  assert.equal(g.mode, 'choice'); assert.equal(g.answer, 'der'); assert.deepEqual(p.answers, ['die Äpfel']);
  assert.equal(cardsFor(verb).length, 2); assert.equal(cardsFor(voc).length, 2); assert.equal(cardsFor(qa)[0].mode, 'write');
  assert.equal(cardsFor({ id: 'p', t: 'poem' }).length, 0);
  assert.equal(kindOf(g), 'grammaire'); assert.equal(kindOf(cardsFor(voc)[0]), 'vocab');
});
test('séance du jour : dues d’abord, puis nouvelles prioritaires, plusieurs cours', () => {
  const cards = allCards([noun, verb, qa, voc]);
  const now = Date.UTC(2026, 11, 1, 10);
  const states = new Map([[cards[0].cid, { id: cards[0].cid, box: 1, due: now - DAY }]]);
  const d = daily(cards, states, { n: 4, maxNew: 3, now });
  assert.equal(d[0].cid, cards[0].cid);
  assert.equal(d.length, 4);
  assert.ok(new Set(d.slice(1).map(c => c.course)).size >= 2);
});
test('sélection filtrée et maîtrise', () => {
  const cards = allCards([noun, verb, qa, voc]);
  assert.ok(pick(cards, new Map(), { course: 'EGAL02', kindOf }).every(c => c.course === 'EGAL02'));
  const m = mastery(cards, new Map([[cards[2].cid, { box: 3, due: 0 }]]));
  assert.equal(m.EGAL02.seen, 1); assert.equal(m.EGAL02.solid, 1);
});
test('examen blanc : références résolues et note', () => {
  const byId = new Map([[qa.id, qa]]);
  const parts = resolveSim({ parts: [{ kind: 'qa', ids: ['q1', 'absent'], pts: [3, 2] }] }, byId);
  assert.equal(parts[0].items.length, 1); assert.equal(parts[0].missing, 1);
  assert.deepEqual(simScore(parts, { '0:0': 0.5 }), { got: 1.5, max: 3 });
});
test('répétition espacée : juste fait monter, faux remet à zéro', () => {
  const t = Date.UTC(2026, 11, 1, 10);
  const s1 = next(undefined, 1, t); assert.equal(s1.box, 1);
  assert.equal(next(s1, 0, t).box, 0);
});
test('niveaux', () => { assert.equal(levelFor(0).n, 1); assert.equal(levelFor(100).n, 2); });
test('sauvegarde aller-retour', () => {
  const b = buildBackup({ states: [{ id: 'x#a', box: 2, due: 1 }], attempts: [{ cid: 'x#a', sc: 1, ts: 1 }], settings: { a: 1 }, items: [qa], includeBase: false });
  const back = JSON.parse(JSON.stringify(b));
  assert.ok(validateBackup(back).ok); assert.equal(back.items.length, 0);
  assert.equal(validateBackup({ kind: 'autre' }).ok, false);
});
