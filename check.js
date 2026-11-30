// Correction tolérante des réponses tapées. Module pur.
// Résultat : 'juste' (1 point), 'presque' (½ point : faute de frappe ou umlaut remplacé), 'faux' (0).

const PUNCT = /[.,;:!?¡¿„“”"«»‚‘’'()\[\]{}]/g;
export function norm(s) {
  return String(s ?? '')
    .normalize('NFC')
    .replace(/…|\.\.\./g, ' ')
    .replace(PUNCT, ' ')
    .replace(/[–—]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}
// Variante sans umlauts ni ß (ä → ae, ß → ss) pour reconnaître une saisie sans clavier allemand.
export const flat = s => norm(s).replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
const EMPTY = new Set(['', 'ø', '0', '-', '∅', 'rien', 'aucune']);

// Toutes les formes acceptées pour une réponse attendue : la réponse, ses alternatives « a / b », sans parenthèses.
export function variants(expected) {
  const out = new Set();
  const add = s => { const n = norm(s); out.add(n); };
  const e = String(expected ?? '');
  add(e);
  if (e.includes(' / ')) e.split(' / ').forEach(add);
  const noPar = e.replace(/\s*\([^)]*\)/g, '');
  if (noPar !== e) { add(noPar); if (noPar.includes(' / ')) noPar.split(' / ').forEach(add); }
  return [...out].filter(Boolean).concat(EMPTY.has(norm(e)) ? [''] : []);
}

export function lev(a, b) {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (!m) return n; if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}

// Compare une saisie à une réponse attendue (et ses alternatives éventuelles).
export function checkOne(input, expected, alts = []) {
  const given = norm(input);
  const givenEmpty = EMPTY.has(given);
  const all = [expected, ...alts];
  const vs = all.flatMap(variants);
  if (vs.includes(givenEmpty ? '' : given)) return { verdict: 'juste' };
  if (givenEmpty) return { verdict: 'faux' };
  const g2 = flat(input);
  if (vs.some(v => v && flat(v) === g2)) return { verdict: 'presque', why: 'Umlaut ou ß remplacé : écrivez ä, ö, ü, ß.' };
  const best = Math.min(...vs.filter(Boolean).map(v => lev(given, v)));
  const len = Math.max(given.length, 1);
  if (best === 1 && len >= 5) return { verdict: 'presque', why: 'Une lettre de différence.' };
  return { verdict: 'faux' };
}

// Plusieurs trous : une saisie par réponse attendue. Juste si tout est juste ; presque si rien n'est faux.
export function checkMany(inputs, expected) {
  const res = expected.map((e, i) => checkOne(inputs[i] ?? '', e));
  const verdict = res.every(r => r.verdict === 'juste') ? 'juste' : res.some(r => r.verdict === 'faux') ? 'faux' : 'presque';
  return { verdict, parts: res };
}

// Nom : l'article doit être présent quand il est demandé (« die Brote »), mais on accepte la saisie sans article
// comme « presque » pour signaler l'oubli.
export function checkNoun(input, expectedWithArticle) {
  const r = checkOne(input, expectedWithArticle);
  if (r.verdict !== 'faux') return r;
  const bare = expectedWithArticle.replace(/^(der|die|das)\s+/i, '');
  const r2 = checkOne(input, bare);
  if (r2.verdict !== 'faux') return { verdict: 'presque', why: 'Pensez à l’article.' };
  return r;
}

// Repère les mots-clés présents dans une réponse rédigée (sans accents ni casse).
export function keywordsFound(text, kws = []) {
  const t = ' ' + flat(text) + ' ';
  return kws.map(k => {
    const f = flat(k);
    // un mot-clé est trouvé s'il apparaît tel quel, ou si tous ses mots (≥ 3 lettres) apparaissent
    const words = f.split(' ').filter(w => w.length >= 3);
    return t.includes(f) || (words.length > 0 && words.every(w => t.includes(w)));
  });
}

export const score = v => (v === 'juste' ? 1 : v === 'presque' ? 0.5 : 0);
