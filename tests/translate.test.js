import test from 'node:test';
import assert from 'node:assert/strict';
import { target, translate, availability, loadCache, dumpCache, LIMITS } from '../translate.js';

test('ce qui se traduit : énoncés allemands et poèmes, jamais les thèmes ni le verso', () => {
  assert.ok(target({ t: 'cloze', q: 'Der klein___ Hund' }));
  assert.ok(target({ t: 'qa', lang: 'de', q: 'Wer ist …?' }));
  assert.equal(target({ t: 'qa', q: 'Question en français ?' }), null);
  assert.equal(target({ t: 'translation', text: 'Es war einmal' }), null);
  assert.equal(target({ t: 'vocab', kind: 'de-fr', de_raw: 'Haus' }), null);
  assert.equal(target({ t: 'poem', text: 'Ich weiß nicht' }).de, 'Ich weiß nicht');
  assert.equal(target(null), null);
});
test('indisponible sans API ni traduction de la base', async () => {
  assert.equal(await availability(), 'none');
  assert.deepEqual(await translate({ de: 'Guten Tag', fr: '' }), { ok: false, why: 'none' });
});
test('la base prime ; le traducteur local sert sinon, avec cache', async () => {
  assert.deepEqual(await translate({ de: 'x', fr: 'Bonjour' }), { ok: true, text: 'Bonjour', src: 'base' });
  let calls = 0;
  globalThis.Translator = { availability: async () => 'available', create: async () => ({ translate: async s => { if (s === 'boom') throw new Error('x'); calls++; return 'FR:' + s; } }) };
  assert.equal(await availability(), 'device');
  const r = await translate({ de: 'Guten Tag', fr: '' });
  assert.equal(r.text, 'FR:Guten Tag'); assert.ok(r.fresh);
  assert.equal((await translate({ de: 'Guten Tag', fr: '' })).text, 'FR:Guten Tag'); assert.equal(calls, 1);
  assert.equal(dumpCache()['Guten Tag'], 'FR:Guten Tag');
  loadCache({ a: 'b', c: 3 }); assert.equal(dumpCache().a, 'b'); assert.equal(dumpCache().c, undefined);
  globalThis.Translator = { availability: async () => 'unavailable' };
  assert.equal(await availability(), 'none');
  assert.equal((await translate({ de: 'boom', fr: '' })).why, 'error');
  delete globalThis.Translator;
});
test('une API qui ne répond jamais : délai dépassé, pas de blocage', async () => {
  const old = { ...LIMITS }; LIMITS.check = 30; LIMITS.run = 30;
  globalThis.Translator = { availability: () => new Promise(() => {}), create: () => new Promise(() => {}) };
  assert.equal(await availability(), 'none');
  assert.equal((await translate({ de: 'hang', fr: '' })).why, 'error');
  Object.assign(LIMITS, old); delete globalThis.Translator;
});
