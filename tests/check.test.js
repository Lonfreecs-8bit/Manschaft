import test from 'node:test';
import assert from 'node:assert/strict';
import { checkOne, checkMany, checkNoun, keywordsFound, norm } from '../check.js';

test('casse, espaces et ponctuation ignorés', () => {
  assert.equal(checkOne('  Der Rattenfänger kam in die Stadt ', 'Der Rattenfänger kam in die Stadt.').verdict, 'juste');
});
test('verbe séparable : « … » facultatif', () => {
  assert.equal(checkOne('zieht an', 'zieht … an').verdict, 'juste');
  assert.equal(checkOne('zieht ... an', 'zieht … an').verdict, 'juste');
});
test('umlaut remplacé = presque, faute d’une lettre = presque, sinon faux', () => {
  assert.equal(checkOne('faehrt', 'fährt').verdict, 'presque');
  assert.equal(checkOne('Strasse', 'Straße').verdict, 'presque');
  assert.equal(checkOne('vergast', 'vergaß').verdict, 'faux');
  assert.equal(checkOne('Verkaüfer', 'der Verkäufer').verdict, 'faux');
  assert.equal(checkOne('der Verkäfer', 'der Verkäufer').verdict, 'presque');
});
test('alternatives « a / b » et parenthèses', () => {
  assert.equal(checkOne('möglich', 'mög- / möglich').verdict, 'juste');
  assert.equal(checkOne('kauf-', 'kauf- (käuf-)').verdict, 'juste');
  assert.equal(checkOne('am öftesten', 'am häufigsten / am öftesten').verdict, 'juste');
});
test('trou vide (Ø)', () => {
  assert.equal(checkMany(['er', 'er', 'Ø', 'e'], ['er', 'er', '', 'e']).verdict, 'juste');
  assert.equal(checkMany(['er', '', '', 'e'], ['er', 'er', '', 'e']).verdict, 'faux');
});
test('pluriel : article attendu', () => {
  assert.equal(checkNoun('die Äpfel', 'die Äpfel').verdict, 'juste');
  assert.equal(checkNoun('Äpfel', 'die Äpfel').verdict, 'presque');
  assert.equal(checkNoun('die Apfel', 'die Äpfel').verdict, 'presque');
});
test('mots-clés trouvés sans tenir compte des accents', () => {
  assert.deepEqual(keywordsFound('Die Kurfürsten: Mainz, Koeln und Trier (Goldene Bulle 1356)', ['Kurfürsten', 'Köln', '1356', 'Brandenburg']), [true, true, true, false]);
});
test('norm', () => { assert.equal(norm('„Was ist Aufklärung?“'), 'was ist aufklärung'); });
