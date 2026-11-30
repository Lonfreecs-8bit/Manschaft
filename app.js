// Manschaft — entraînement aux examens L1 S1 Allemand LLCER L.AS. Interface et stockage.
import * as DB from './db.js';
import { next as nextState, DAY, startOfDay } from './scheduler.js';
import { parseJsonl, planMerge, describePlan, COURSES, SHORT, courseName } from './base.js';
import { checkOne, checkMany, checkNoun, keywordsFound } from './check.js';
import { allCards, kindOf, KINDS } from './cards.js';
import { daily, pick, mastery, unitsOf, resolveSim, simScore, xpFor, levelFor, DEFAULT_EXAMS, isDue } from './plan.js';
import { buildBackup, validateBackup, describeBackup } from './backup.js';
import { ic, flame } from './icons.js';
import * as FX from './fx.js';
import * as M from './motion.js';
import { initOverlay } from './palette.js';
import { activeDays, streak, dayKey } from './stats.js';

const PREFS_KEY = 'manschaft-prefs';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nl = s => esc(s).replace(/\n/g, '<br>');
const plural = (n, a, b) => (n > 1 ? b : a);
const APPLE = /Mac|iPhone|iPad|iPod/.test(navigator.platform || '') || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent || ''));
const MOD = APPLE ? '⌘' : 'Ctrl';
const COURSE_ORDER = ['EGAL05', 'EGAL04', 'EGAL01', 'EGAL02', 'EGAL06', 'TRANSV'];
const UMLAUTS = ['ä', 'ö', 'ü', 'ß', 'Ä', 'Ö', 'Ü', '„', '“'];
const ACCENTS = ['glace', 'bleu', 'violet', 'rose', 'vert', 'ambre', 'graphite'];
const DEF_PREFS = { theme: 'auto', accent: 'glace', nav: 'auto', sound: 'on' };
const DEF_SETTINGS = { exams: { ...DEFAULT_EXAMS }, dailyN: 20, lastImport: null, packs: [] };

const S = {
  items: new Map(), cards: [], cardById: new Map(), states: new Map(), attempts: [], settings: { ...DEF_SETTINGS },
  prefs: { ...DEF_PREFS }, run: null, reports: [], lastBackup: null, xp: 0, mode: 'indexeddb', pendingImport: null, sim: null,
};

/* ---------------- préférences (par appareil) ---------------- */
function loadPrefs() { try { const p = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}'); S.prefs = { ...DEF_PREFS, ...p }; } catch (e) { S.prefs = { ...DEF_PREFS }; } }
function savePrefs() { try { localStorage.setItem(PREFS_KEY, JSON.stringify(S.prefs)); } catch (e) { /* stockage indisponible */ } applyPrefs(); }
function applyPrefs() {
  const d = document.documentElement, p = S.prefs;
  if (p.theme === 'auto') delete d.dataset.theme; else d.dataset.theme = p.theme;
  d.dataset.accent = ACCENTS.includes(p.accent) ? p.accent : 'glace';
  d.dataset.nav = p.nav;
  FX.setSound(p.sound !== 'off');
}
const setWide = () => { if (window.innerWidth >= 1000) document.documentElement.dataset.wide = ''; else delete document.documentElement.dataset.wide; };

/* ---------------- chargement ---------------- */
async function load() {
  S.mode = await DB.open();
  const [items, states, attempts] = await Promise.all([DB.getAll('items'), DB.getAll('state'), DB.getAll('attempts')]);
  S.items = new Map(items.map(i => [i.id, i]));
  S.states = new Map(states.map(s => [s.id, s]));
  S.attempts = attempts;
  S.settings = { ...DEF_SETTINGS, ...((await DB.kvGet('settings')) || {}) };
  S.settings.exams = { ...DEFAULT_EXAMS, ...(S.settings.exams || {}) };
  S.run = (await DB.kvGet('run')) || null;
  S.reports = (await DB.kvGet('reports')) || [];
  S.lastBackup = (await DB.kvGet('lastBackup')) || null;
  rebuild();
}
function rebuild() {
  S.cards = allCards([...S.items.values()]);
  S.cardById = new Map(S.cards.map(c => [c.cid, c]));
  S.xp = S.attempts.reduce((t, a) => t + xpFor(a.sc), 0);
}
const saveSettings = () => DB.kvSet('settings', S.settings);
const saveRun = () => (S.run ? DB.kvSet('run', S.run) : DB.kvDel('run'));
const sims = () => [...S.items.values()].filter(i => i.t === 'exam_sim');
const poems = () => [...S.items.values()].filter(i => i.t === 'poem');

/* ---------------- interface générale ---------------- */
function toast(msg, ms = 2600) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('show'), ms);
  $('#sr').textContent = msg;
}
const NAV = [
  ['home', 'Accueil', 'home'], ['train', 'S’entraîner', 'train'], ['sims', 'Examens', 'exam'],
  ['texts', 'Textes', 'book'], ['stats', 'Progrès', 'stats'], ['settings', 'Réglages', 'settings'],
];
function renderNav(route) {
  const lv = levelFor(S.xp);
  $('#side').innerHTML = `<div class="brand"><div class="glyph">${ic('star', { size: 18 })}</div><span>Manschaft</span></div>` +
    NAV.map(([r, l, i], k) => `<a class="nv ${route === r ? 'on' : ''}" href="#${r}"><span class="chip">${ic(i, { size: 20 })}</span><span class="lbl">${l}</span>${k < 6 ? `<kbd>${MOD} ${k + 1}</kbd>` : ''}</a>`).join('') +
    `<div class="side-sp"></div><div class="side-foot"><span>Niveau ${lv.n}</span><span class="num">${S.xp} XP</span></div>`;
  $('#tabs').innerHTML = NAV.filter(n => n[0] !== 'stats').map(([r, l, i]) => `<a class="tab ${route === r ? 'on' : ''}" href="#${r}">${ic(i, { size: 24 })}<span>${l}</span></a>`).join('');
}
function route() {
  const h = location.hash.replace(/^#/, '') || 'home';
  const [r, arg] = h.split('/');
  return { r, arg: arg ? decodeURIComponent(arg) : null };
}
async function render() {
  const { r, arg } = route();
  document.body.dataset.route = (r === 'run' || r === 'sim') ? 'q' : r;
  renderNav(r);
  const v = $('#view');
  const views = { home: viewHome, train: viewTrain, run: viewRun, sims: viewSims, sim: viewSim, texts: viewTexts, text: viewText, stats: viewStats, settings: viewSettings };
  try { (views[r] || viewHome)(v, arg); }
  catch (e) { console.error(e); v.innerHTML = `<div class="page"><h1>Oups</h1><p class="sub">Une erreur est survenue : ${esc(e.message)}</p><a class="btn" href="#home">Accueil</a></div>`; }
  M.spotlight(v);
}
const go = h => { if (location.hash === '#' + h) render(); else location.hash = h; };

/* ---------------- accueil ---------------- */
function nextExam() {
  const now = Date.now();
  const list = Object.entries(S.settings.exams).filter(([, d]) => d).map(([c, d]) => [c, d, Math.round((new Date(d + 'T00:00:00') - startOfDay(now)) / DAY)]).filter(x => x[2] >= 0);
  list.sort((a, b) => a[2] - b[2]);
  return list[0] || null;
}
function emptyBase(v) {
  v.innerHTML = `<div class="page"><h1>Bienvenue</h1><p class="sub">Pour commencer, importez votre base de révision (fichier <b>.jsonl</b> reçu à part). Elle reste sur cet appareil.</p>
  <div class="grp"><div class="setrow"><div class="lb">Importer la base</div><p class="desc">Choisissez <b>base-allemand-L1S1-complete.jsonl</b> (ou un paquet) dans Fichiers.</p>
  <label class="btn pri">${ic('upload')} Choisir le fichier<input type="file" accept=".jsonl,.json,.txt,application/json,text/plain" multiple hidden id="imp"></label></div></div>
  <p class="mut" style="margin-top:18px">Astuce : sur iPad, installez d’abord l’app (Partager → Sur l’écran d’accueil) puis ouvrez-la depuis l’icône avant d’importer.</p></div>`;
  v.querySelector('#imp').addEventListener('change', e => importFiles(e.target.files));
}
function viewHome(v) {
  if (!S.items.size) return emptyBase(v);
  const now = Date.now(), lv = levelFor(S.xp), days = activeDays(S.attempts), st = streak(days, now);
  const todayN = S.attempts.filter(a => dayKey(a.ts) === dayKey(now)).length;
  const m = mastery(S.cards, S.states);
  const dueAll = S.cards.filter(c => isDue(S.states.get(c.cid), now)).length;
  const plan = daily(S.cards, S.states, { n: S.settings.dailyN, maxNew: Math.round(S.settings.dailyN * 0.75), exams: S.settings.exams, now });
  const ex = nextExam();
  const backupOld = !S.lastBackup || now - S.lastBackup > 7 * DAY;
  v.innerHTML = `<div class="page wide">
    <div class="row between wrap"><div><h1>Guten Tag !</h1><p class="sub">${!S.settings.examsSet ? 'Dates d’examen provisoires : <a href="#settings">réglez-les</a> pour caler les révisions' : ex ? `Examen ${esc(SHORT[ex[0]] || ex[0])} dans <b>${ex[2]} jour${plural(ex[2], '', 's')}</b>` : 'Réglez vos dates d’examen dans Réglages'}</p></div>
    <div class="row hstreak">${flame(26)}<b class="num">${st}</b><span class="mut">jour${plural(st, '', 's')}</span></div></div>
    ${S.run && S.run.i < S.run.list.length ? `<div class="grp"><div class="ghead"><span>Séance en cours</span></div><div class="acts"><span class="grow">${esc(S.run.title)} · ${S.run.i}/${S.run.list.length}</span><a class="btn pri" href="#run">${ic('chev')} Reprendre</a><button class="btn" id="drop">Abandonner</button></div></div>` : ''}
    <div class="grp hday"><div class="ghead"><span>Séance du jour</span><span class="num">${todayN} réponse${plural(todayN, '', 's')} aujourd’hui</span></div>
      <div class="acts"><div class="grow"><b class="big num">${plan.length}</b> cartes <span class="mut">· ${dueAll} à revoir au total</span></div>
      <button class="btn pri" id="go-daily" ${plan.length ? '' : 'disabled'}>${ic('bolt')} Commencer</button></div>
      <div class="lvwrap"><div class="row between"><span class="mut">Niveau ${lv.n}</span><span class="mut num">${lv.into}/${lv.span} XP</span></div><div class="bar"><i style="--p:${lv.p.toFixed(3)}"></i></div></div></div>
    ${backupOld ? `<div class="alert">Pensez à exporter une sauvegarde (Réglages) : supprimer l’icône ou vider Safari efface tout. <a href="#settings">Sauvegarder</a></div>` : ''}
    <h2>Par cours</h2><div class="cgrid">${COURSE_ORDER.filter(c => m[c]).map(c => courseCard(c, m[c])).join('')}</div>
    ${sims().length ? `<h2>Examens blancs</h2><div class="cgrid">${sims().slice(0, 3).map(simCard).join('')}</div><p><a class="linkbtn" href="#sims">Tous les examens blancs ${ic('chev', { size: 16 })}</a></p>` : ''}
  </div>`;
  v.querySelector('#go-daily')?.addEventListener('click', () => startRun('Séance du jour', plan.map(c => c.cid), 'daily'));
  v.querySelector('#drop')?.addEventListener('click', async () => { S.run = null; await saveRun(); render(); });
}
function courseCard(c, o) {
  const p = o.total ? o.solid / o.total : 0, seen = o.total ? o.seen / o.total : 0;
  const ex = S.settings.exams[c];
  return `<a class="ccard spot" href="#train/${c}"><div class="ring" style="--p:${p.toFixed(3)}"><span>${Math.round(p * 100)}</span></div>
    <div class="grow"><b>${esc(SHORT[c] || c)}</b><small>${o.seen}/${o.total} vues · ${Math.round(seen * 100)} %${o.due ? ` · <span class="wa">${o.due} à revoir</span>` : ''}${ex && S.settings.examsSet ? ` · examen ${ex.slice(8, 10)}/${ex.slice(5, 7)}` : ''}</small></div>${ic('chev')}</a>`;
}
function simCard(s) {
  const best = S.settings.simBest && S.settings.simBest[s.id];
  return `<a class="ccard spot" href="#sim/${encodeURIComponent(s.id)}">${ic('exam')}<div class="grow"><b>${esc(s.title)}</b><small>${s.duration_min} min · /${s.total}${best != null ? ` · meilleure note ${best}/${s.total}` : ''}</small></div>${ic('chev')}</a>`;
}

/* ---------------- s'entraîner ---------------- */
function viewTrain(v, course) {
  if (!S.items.size) return emptyBase(v);
  const c = course && COURSES[course] ? course : null;
  if (!c) {
    const m = mastery(S.cards, S.states);
    v.innerHTML = `<div class="page wide"><h1>S’entraîner</h1><p class="sub">Choisissez un cours, puis une partie et un type d’exercice.</p><div class="cgrid" style="margin-top:22px">${COURSE_ORDER.filter(k => m[k]).map(k => courseCard(k, m[k])).join('')}</div></div>`;
    return;
  }
  const f = S.trainF && S.trainF.course === c ? S.trainF : (S.trainF = { course: c, unit: '', kind: '', n: 20, onlyDue: false });
  const units = unitsOf(S.cards, c);
  const pool = S.cards.filter(x => x.course === c);
  const kinds = Object.keys(KINDS).filter(k => pool.some(x => kindOf(x) === k));
  const sel = pick(S.cards, S.states, { course: c, unit: f.unit || null, kind: f.kind || null, kindOf, n: f.n, onlyDue: f.onlyDue });
  v.innerHTML = `<div class="page"><a class="linkbtn back" href="#train">${ic('back', { size: 18 })} Cours</a><h1>${esc(courseName(c))}</h1>
    <div class="grp"><div class="setrow"><div class="lb">Partie</div><div class="chips">${['', ...units].map(u => `<button class="chipb ${f.unit === u ? 'on' : ''}" data-u="${esc(u)}">${u ? esc(u) : 'Tout'}</button>`).join('')}</div></div>
    <div class="setrow"><div class="lb">Type</div><div class="chips">${['', ...kinds].map(k => `<button class="chipb ${f.kind === k ? 'on' : ''}" data-k="${k}">${k ? esc(KINDS[k]) : 'Tout'}</button>`).join('')}</div></div>
    <div class="setrow"><div class="lb">Nombre de cartes</div><div class="chips">${[10, 20, 40].map(n => `<button class="chipb ${f.n === n ? 'on' : ''}" data-n="${n}">${n}</button>`).join('')}<button class="chipb ${f.onlyDue ? 'on' : ''}" data-due="1">À revoir seulement</button></div></div>
    <div class="acts"><span class="grow mut">${sel.length} carte${plural(sel.length, '', 's')} sélectionnée${plural(sel.length, '', 's')}</span><button class="btn pri" id="go" ${sel.length ? '' : 'disabled'}>${ic('bolt')} Commencer</button></div></div>
    ${c === 'EGAL04' ? `<p style="margin-top:16px"><a class="linkbtn" href="#texts">Fiches des poèmes ${ic('chev', { size: 16 })}</a></p>` : ''}</div>`;
  v.querySelectorAll('[data-u]').forEach(b => b.addEventListener('click', () => { f.unit = b.dataset.u; render(); }));
  v.querySelectorAll('[data-k]').forEach(b => b.addEventListener('click', () => { f.kind = b.dataset.k; render(); }));
  v.querySelectorAll('[data-n]').forEach(b => b.addEventListener('click', () => { f.n = +b.dataset.n; render(); }));
  v.querySelector('[data-due]').addEventListener('click', () => { f.onlyDue = !f.onlyDue; render(); });
  v.querySelector('#go').addEventListener('click', () => startRun(`${SHORT[c]}${f.unit ? ' · ' + f.unit : ''}`, sel.map(x => x.cid), 'free'));
}

/* ---------------- séance ---------------- */
async function startRun(title, list, kind) {
  S.run = { title, list, i: 0, kind, results: [], startedAt: Date.now() };
  await saveRun(); go('run');
}
const examDateFor = course => S.settings.exams[course] || null;
async function record(card, sc, verdict) {
  const now = Date.now();
  const prev = S.states.get(card.cid);
  const schedSc = sc === 1 ? 1 : sc >= 0.5 ? 0.7 : 0;
  const st = { id: card.cid, ...nextState(prev, schedSc, now, examDateFor(card.course)), n: (prev?.n || 0) + 1, fails: (prev?.fails || 0) + (sc < 1 ? 1 : 0), last: now };
  const att = { cid: card.cid, iid: card.iid, course: card.course, sc, ts: now };
  S.states.set(card.cid, st); S.attempts.push(att); S.xp += xpFor(sc);
  S.run.results.push({ cid: card.cid, sc, verdict });
  S.run.i++;
  await DB.transact([{ store: 'state', put: st }, { store: 'attempts', put: att }, { store: 'kv', put: S.run, key: 'run' }]);
}
function viewRun(v) {
  const R = S.run;
  if (!R) return go('home');
  if (R.i >= R.list.length) return viewRunEnd(v);
  const card = S.cardById.get(R.list[R.i]);
  if (!card) { R.i++; saveRun(); return render(); }
  const item = S.items.get(card.iid);
  v.innerHTML = `<div class="prog"><i style="--p:${(R.i / R.list.length).toFixed(3)}"></i></div>
  <div class="page qpage"><div class="crumb"><div class="grow"><b class="num">${R.i + 1}/${R.list.length}</b> · ${esc(SHORT[card.course] || card.course)} · ${esc(card.unit)}</div>
    <button class="quit" id="quit">${ic('x', { size: 18 })} Quitter</button></div>
    <div class="card"><div class="row between"><span class="tag">${esc(card.label || '')}</span>${card.review === 'a_verifier' ? `<span class="pill wa" title="Réponse rédigée par Claude, à vérifier avec le cours">à vérifier</span>` : ''}</div>
    <div class="qtext ${card.prompt.length > 140 ? 'long' : ''}" lang="${card.mode === 'flash' && card.lang === 'fr' ? 'de' : ''}">${nl(card.prompt)}</div>
    <div id="zone"></div></div>
    <div class="row between foot"><button class="linkbtn" id="report">${ic('errors', { size: 16 })} Signaler une erreur</button><span class="mut">${item && item.src && item.src.file ? esc(String(item.src.file).slice(0, 60)) : ''}</span></div></div>`;
  v.querySelector('#quit').addEventListener('click', () => go('home'));
  v.querySelector('#report').addEventListener('click', () => reportItem(card.iid));
  const z = v.querySelector('#zone');
  keyHandler = null; // le raccourci de la carte précédente ne doit jamais agir sur celle-ci
  ({ choice: zoneChoice, type: zoneType, flash: zoneFlash, write: zoneWrite }[card.mode] || zoneFlash)(z, card);
}
function feedback(z, verdict, html, card, { canOverride = false, onNext }) {
  const cls = verdict === 'juste' ? 'ok' : verdict === 'presque' ? 'wa' : 'ko';
  const label = verdict === 'juste' ? 'Juste' : verdict === 'presque' ? 'Presque' : 'Faux';
  const fb = document.createElement('div');
  fb.className = `fb ${cls}`;
  fb.innerHTML = `<div class="row between"><b>${label}</b>${canOverride && verdict !== 'juste' ? `<button class="linkbtn" id="ovr">J’avais juste</button>` : ''}</div>${html}
    <div class="acts0"><button class="btn pri" id="nx">Suivant ${ic('chev', { size: 18 })}</button></div>`;
  z.appendChild(fb);
  if (verdict === 'juste') { FX.chime('perfect'); } else if (verdict === 'faux') FX.buzz(30);
  const nx = fb.querySelector('#nx'); nx.focus({ preventScroll: true });
  let sc = verdict === 'juste' ? 1 : verdict === 'presque' ? 0.5 : 0;
  fb.querySelector('#ovr')?.addEventListener('click', e => { sc = 1; verdict = 'juste'; fb.className = 'fb ok'; fb.querySelector('b').textContent = 'Juste (corrigé par vous)'; e.target.remove(); nx.focus(); });
  nx.addEventListener('click', async () => { nx.disabled = true; await (onNext ? onNext(sc, verdict) : record(card, sc, verdict)); render(); });
}
function kbBar(target) {
  const bar = document.createElement('div');
  bar.className = 'kbbar'; bar.setAttribute('aria-label', 'Lettres allemandes');
  bar.innerHTML = UMLAUTS.map(ch => `<button type="button" tabindex="-1" data-ch="${ch}">${ch}</button>`).join('');
  bar.addEventListener('pointerdown', e => e.preventDefault()); // garde le focus dans le champ
  bar.addEventListener('click', e => {
    const b = e.target.closest('[data-ch]'); if (!b) return;
    const el = (document.activeElement && document.activeElement.matches('input,textarea')) ? document.activeElement : (typeof target === 'function' ? target() : target);
    if (!el) return;
    const s = el.selectionStart ?? el.value.length, en = el.selectionEnd ?? el.value.length;
    el.value = el.value.slice(0, s) + b.dataset.ch + el.value.slice(en);
    el.focus(); el.setSelectionRange(s + 1, s + 1); el.dispatchEvent(new Event('input'));
  });
  return bar;
}
function zoneChoice(z, card) {
  z.innerHTML = `<div class="opts">${card.options.map((o, i) => `<button class="opt" data-o="${o}"><kbd>${i + 1}</kbd>${o}</button>`).join('')}</div>`;
  const answer = o => {
    z.querySelectorAll('.opt').forEach(b => { b.disabled = true; b.classList.toggle('right', b.dataset.o === card.answer); b.classList.toggle('wrong', b.dataset.o === o && o !== card.answer); });
    feedback(z, o === card.answer ? 'juste' : 'faux', `<p>${esc(card.expl)}</p>`, card, {});
  };
  z.querySelectorAll('.opt').forEach(b => b.addEventListener('click', () => answer(b.dataset.o)));
  keyHandler = e => { if (e.target.matches && e.target.matches('input,textarea')) return; const k = +e.key; if (k >= 1 && k <= card.options.length && !z.querySelector('.fb')) answer(card.options[k - 1]); };
}
function zoneType(z, card) {
  const n = card.answers.length;
  z.innerHTML = `<form class="tform" autocomplete="off">${card.answers.map((a, i) => `<input class="tin" type="text" lang="de" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="${n > 1 ? `Réponse ${i + 1}${a === '' ? ' (Ø si rien)' : ''}` : 'Votre réponse'}" aria-label="Réponse ${i + 1}">`).join('')}<button class="btn pri" type="submit">Valider</button></form>`;
  const ins = [...z.querySelectorAll('.tin')];
  if (card.kb) z.prepend(kbBar(() => ins[0]));
  setTimeout(() => ins[0].focus({ preventScroll: true }), 50);
  z.querySelector('form').addEventListener('submit', e => {
    e.preventDefault();
    if (z.querySelector('.fb')) return;
    const vals = ins.map(i => i.value);
    const r = n > 1 ? checkMany(vals, card.answers) : card.noun ? checkNoun(vals[0], card.answers[0]) : checkOne(vals[0], card.answers[0]);
    ins.forEach((i, k) => { i.readOnly = true; const p = r.parts ? r.parts[k].verdict : r.verdict; i.classList.add(p === 'juste' ? 'right' : p === 'presque' ? 'almost' : 'wrong'); });
    z.querySelector('button[type=submit]').remove();
    const exp = card.answers.map(a => a === '' ? 'Ø' : a).join(' · ');
    feedback(z, r.verdict, `<p>Réponse attendue : <b lang="de">${esc(exp)}</b></p>${r.why ? `<p class="mut">${esc(r.why)}</p>` : ''}${card.expl ? `<p class="mut">${esc(card.expl)}</p>` : ''}`, card, { canOverride: true });
  });
}
function zoneFlash(z, card) {
  z.innerHTML = `<div class="acts0"><button class="btn pri" id="rev">Révéler <kbd>Espace</kbd></button></div>`;
  const reveal = () => {
    z.innerHTML = `<div class="back" lang="${card.lang || ''}">${nl(card.back)}</div>${gradeButtons()}`;
    bindGrades(z, card);
  };
  z.querySelector('#rev').addEventListener('click', reveal);
  z.querySelector('#rev').focus({ preventScroll: true });
  keyHandler = e => { if (e.key === ' ' && z.querySelector('#rev')) { e.preventDefault(); reveal(); } };
}
const gradeButtons = (sel = null) => `<div class="grades" role="group" aria-label="Auto-évaluation"><button class="btn ko ${sel === 0 ? 'sug' : ''}" data-g="0"><kbd>1</kbd>À revoir</button><button class="btn wa ${sel === 0.5 ? 'sug' : ''}" data-g="0.5"><kbd>2</kbd>Presque</button><button class="btn ok ${sel === 1 ? 'sug' : ''}" data-g="1"><kbd>3</kbd>Je savais</button></div>`;
function bindGrades(z, card, onGrade) {
  const done = async g => { z.querySelectorAll('[data-g]').forEach(b => (b.disabled = true)); if (g === 1) FX.chime('perfect'); if (onGrade) await onGrade(g); else await record(card, g, g === 1 ? 'juste' : g ? 'presque' : 'faux'); render(); };
  z.querySelectorAll('[data-g]').forEach(b => b.addEventListener('click', () => done(+b.dataset.g)));
  keyHandler = e => { if (e.target.matches('textarea,input')) return; const m = { 1: 0, 2: 0.5, 3: 1 }[e.key]; if (m !== undefined && z.querySelector('[data-g]:not([disabled])')) done(m); };
}
function zoneWrite(z, card) {
  z.innerHTML = `<textarea class="wta" rows="4" lang="${card.kb ? 'de' : 'fr'}" placeholder="Rédigez votre réponse${card.kb ? ' en allemand' : ''}…" autocapitalize="sentences" spellcheck="false"></textarea>
    <div class="acts0"><button class="btn pri" id="cmp">Comparer au modèle <kbd>${MOD} ↵</kbd></button></div>`;
  const ta = z.querySelector('textarea');
  if (card.kb) z.prepend(kbBar(ta));
  setTimeout(() => ta.focus({ preventScroll: true }), 50);
  const compare = () => {
    ta.readOnly = true; z.querySelector('#cmp').parentElement.remove();
    const found = keywordsFound(ta.value, card.kws);
    const ratio = card.kws.length ? found.filter(Boolean).length / card.kws.length : null;
    const sug = ratio === null ? null : ratio >= 0.8 ? 1 : ratio >= 0.4 ? 0.5 : 0;
    const box = document.createElement('div');
    box.innerHTML = `<div class="model"><div class="mut">Modèle</div><div lang="de">${nl(card.model)}</div>${(card.alts || []).map(a => `<div class="mut alt">Autre possibilité : ${esc(a)}</div>`).join('')}
      ${card.pts && card.pts.length ? `<div class="mut">Points de grammaire : ${esc(card.pts.join(' · '))}</div>` : ''}${card.note ? `<div class="mut note">Note : ${esc(card.note)}</div>` : ''}</div>
      ${card.kws.length ? `<div class="kws"><div class="mut">Mots-clés attendus (cochés s’ils sont dans votre réponse)</div>${card.kws.map((k, i) => `<label class="kw ${found[i] ? 'on' : ''}"><input type="checkbox" ${found[i] ? 'checked' : ''}> ${esc(k)}</label>`).join('')}</div>` : ''}
      ${gradeButtons(sug)}`;
    z.appendChild(box);
    box.querySelectorAll('.kw input').forEach(i => i.addEventListener('change', () => i.parentElement.classList.toggle('on', i.checked)));
    bindGrades(z, card);
  };
  z.querySelector('#cmp').addEventListener('click', compare);
  ta.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); compare(); } });
}
function viewRunEnd(v) {
  const R = S.run;
  const res = R.results; const got = res.reduce((t, r) => t + r.sc, 0);
  const wrong = res.filter(r => r.sc < 1).map(r => r.cid);
  const p = res.length ? got / res.length : 0;
  v.innerHTML = `<div class="page"><h1>Séance terminée</h1><p class="sub">${esc(R.title)}</p>
    <div class="grp"><div class="stats"><div><label>Réussite</label><b class="num">${Math.round(p * 100)}<small> %</small></b></div><div><label>Cartes</label><b class="num">${res.length}</b></div><div><label>XP gagnés</label><b class="num">+${res.reduce((t, r) => t + xpFor(r.sc), 0)}</b></div></div>
    <div class="acts">${wrong.length ? `<button class="btn pri" id="redo">${ic('errors')} Refaire les ${wrong.length} erreur${plural(wrong.length, '', 's')}</button>` : ''}<a class="btn" href="#home">Accueil</a></div></div>
    ${wrong.length ? `<h2>À retravailler</h2>${wrong.slice(0, 30).map(cid => { const c = S.cardById.get(cid); return c ? `<div class="item">${esc(c.prompt.slice(0, 140))}<small>${esc(SHORT[c.course])} · ${esc(c.unit)}</small></div>` : ''; }).join('')}` : ''}</div>`;
  if (p >= 0.8 && res.length >= 5 && M.once('end-' + R.startedAt)) FX.burstFrom(v.querySelector('.stats'));
  v.querySelector('#redo')?.addEventListener('click', () => startRun('Erreurs : ' + R.title, wrong, 'free'));
  if (R.kind) { R.kind = null; saveRun(); }
}

/* ---------------- signalements ---------------- */
async function reportItem(iid) {
  const it = S.items.get(iid);
  const msg = prompt('Qu’est-ce qui est faux ? (la correction sera exportable depuis Réglages)', '');
  if (msg === null || !msg.trim()) return;
  S.reports.push({ id: iid, msg: msg.trim(), ts: Date.now(), q: it && (it.q || it.text || it.term || it.de || it.fr || '') });
  await DB.kvSet('reports', S.reports);
  toast('Signalement enregistré. Exportez-les depuis Réglages.');
}

/* ---------------- examens blancs ---------------- */
function viewSims(v) {
  if (!S.items.size) return emptyBase(v);
  const by = {}; sims().forEach(s => (by[s.course] ||= []).push(s));
  v.innerHTML = `<div class="page wide"><h1>Examens blancs</h1><p class="sub">Format des épreuves : composez, rendez la copie, puis corrigez avec le barème.</p>
    ${COURSE_ORDER.filter(c => by[c]).map(c => `<h2>${esc(courseName(c))}</h2><div class="cgrid">${by[c].map(simCard).join('')}</div>`).join('')}</div>`;
}
function viewSim(v, id) {
  const sim = S.items.get(id);
  if (!sim) return go('sims');
  const byId = S.items;
  if (!S.sim || S.sim.id !== id) S.sim = { id, phase: 'compose', ends: Date.now() + sim.duration_min * 60000, answers: {}, grades: {} };
  const X = S.sim, parts = resolveSim(sim, byId);
  const graded = X.phase === 'correct';
  const qhtml = (p, pi, it, ii) => {
    const k = `${pi}:${ii}`, ans = X.answers[k] ?? '';
    const pts = p.kind === 'poem' ? p.pts.reduce((a, b) => a + b, 0) : (p.pts ? p.pts[ii] : 1);
    let prompt = '', model = '', auto = null, ro = graded ? 'readonly' : '';
    if (it.t === 'qa') { prompt = it.q; model = it.a; }
    else if (it.t === 'translation') { prompt = `${it.dir === 'fr-de' ? 'Übersetzen Sie ins Deutsche' : 'Traduisez en français'} : ${it.text}`; model = it.model + (it.alt && it.alt.length ? `\n(ou : ${it.alt.join(' / ')})` : ''); }
    else if (it.t === 'cloze') { prompt = it.q; model = it.a.map(a => a === '' ? 'Ø' : a).join(' · '); if (graded) { const vals = String(ans).split('|'); auto = it.a.length > 1 ? checkMany(vals, it.a).verdict : checkOne(vals[0], it.a[0]).verdict; } }
    else if (it.t === 'term') { prompt = `Définissez : ${it.term}`; model = it.defn; }
    else if (it.t === 'vocab') { prompt = it.fr ? `Traduisez : ${it.fr}` : it.de; model = it.de_raw || ''; }
    else if (it.t === 'poem') { prompt = `${it.author} — « ${it.title} » (${it.year})`; model = `Plan possible :\n${(it.plan || []).join('\n')}`; }
    if (graded && auto && X.grades[k] === undefined) X.grades[k] = auto === 'juste' ? 1 : auto === 'presque' ? 0.5 : 0;
    const field = it.t === 'cloze' && it.a.length > 1
      ? `<div class="multi">${it.a.map((a, j) => `<input type="text" lang="de" data-k="${k}" data-j="${j}" value="${esc(String(ans).split('|')[j] || '')}" ${ro} placeholder="${j + 1}">`).join('')}</div>`
      : it.t === 'cloze' || it.t === 'vocab' ? `<input type="text" lang="de" data-k="${k}" value="${esc(ans)}" ${ro}>`
      : `<textarea data-k="${k}" rows="${it.t === 'poem' ? 14 : 3}" ${ro}>${esc(ans)}</textarea>`;
    return `<div class="sq" id="q${pi}-${ii}"><div class="row between"><b>${ii + 1}.</b><span class="mut num">${pts} pt${plural(pts, '', 's')}</span></div>
      <div class="qtext small">${nl(prompt)}</div>${it.t === 'poem' ? `<details class="poem"><summary>Texte du poème</summary><pre>${esc(it.text)}</pre></details><ol class="tasks">${(p.tasks || []).map((t, j) => `<li>${esc(t)} <span class="mut">(${p.pts[j]} pts)</span></li>`).join('')}</ol>` : ''}
      ${field}
      ${graded ? `<div class="model"><div class="mut">Corrigé</div><div>${nl(model)}</div>${it.kw && it.kw.length ? `<div class="mut">Mots-clés : ${esc(it.kw.join(', '))}</div>` : ''}${it.review === 'a_verifier' ? '<div class="pill wa" style="margin-top:6px">corrigé à vérifier</div>' : ''}</div>
        <div class="grades sm" data-for="${k}">${[[0, 'Faux'], [0.5, 'À moitié'], [1, 'Juste']].map(([g, l]) => `<button class="btn ${g === 1 ? 'ok' : g ? 'wa' : 'ko'} ${X.grades[k] === g ? 'sel' : ''}" data-g="${g}">${l}</button>`).join('')}</div>
        ${it.t === 'poem' ? `<button class="linkbtn" data-ai="${k}">Copier pour une correction par IA</button>` : ''}` : ''}</div>`;
  };
  const sc = simScore(parts, X.grades);
  v.innerHTML = `<div class="page simpage"><div class="crumb"><div class="grow"><b>${esc(sim.title)}</b></div>${graded ? '' : `<span class="timer num" id="timer"></span>`}<button class="quit" id="quit">${ic('x', { size: 18 })} Quitter</button></div>
    <p class="mut">${esc(sim.desc || '')}</p>
    ${parts.map((p, pi) => `<div class="grp"><div class="ghead"><span>${esc(p.label || '')}</span>${p.missing ? `<span class="wa">${p.missing} question(s) absente(s) de la base</span>` : ''}</div><div class="pad">${p.items.map((it, ii) => qhtml(p, pi, it, ii)).join('')}</div></div>`).join('')}
    <div class="dock2">${graded ? `<div class="grow"><span class="mut">Note</span> <b class="num big">${sc.got}</b><span class="mut">/${sc.max}</span></div><button class="btn" id="again">Recommencer</button><button class="btn pri" id="save">Enregistrer la note</button>`
      : `<div class="grow mut">Rendez la copie quand vous avez fini ; vous corrigerez ensuite avec le barème.</div><button class="btn pri" id="hand">Rendre la copie</button>`}</div></div>`;
  v.querySelectorAll('[data-k]').forEach(el => el.addEventListener('input', () => {
    const k = el.dataset.k;
    if (el.dataset.j !== undefined) { const all = [...v.querySelectorAll(`[data-k="${k}"]`)].map(x => x.value); X.answers[k] = all.join('|'); }
    else X.answers[k] = el.value;
  }));
  if (!graded) v.prepend(kbBar(() => v.querySelector('textarea,input')));
  v.querySelector('#quit').addEventListener('click', () => { if (graded || confirm('Quitter l’examen blanc ? Les réponses seront perdues.')) { S.sim = null; go('sims'); } });
  v.querySelector('#hand')?.addEventListener('click', () => { X.phase = 'correct'; render(); window.scrollTo(0, 0); });
  v.querySelector('#again')?.addEventListener('click', () => { S.sim = null; render(); });
  v.querySelector('#save')?.addEventListener('click', async () => {
    S.settings.simBest = S.settings.simBest || {}; const prev = S.settings.simBest[id];
    if (prev == null || sc.got > prev) S.settings.simBest[id] = sc.got;
    (S.settings.simHist ||= []).push({ id, got: sc.got, max: sc.max, ts: Date.now() });
    await saveSettings(); toast(`Note enregistrée : ${sc.got}/${sc.max}`); S.sim = null; go('sims');
  });
  v.querySelectorAll('.grades.sm').forEach(g => g.addEventListener('click', e => { const b = e.target.closest('[data-g]'); if (!b) return; X.grades[g.dataset.for] = +b.dataset.g; render(); }));
  v.querySelectorAll('[data-ai]').forEach(b => b.addEventListener('click', async () => {
    const [pi, ii] = b.dataset.ai.split(':').map(Number); const it = parts[pi].items[ii];
    const txt = `Corrige mon analyse (en allemand) du poème « ${it.title} » de ${it.author} (${it.year}) pour un devoir de L1 LLCER Allemand. Note sur 20 avec ce barème : ${parts[pi].tasks.map((t, j) => `${t} (${parts[pi].pts[j]} pts)`).join(' ; ')}. Signale les fautes d’allemand.\n\nMon texte :\n${X.answers[b.dataset.ai] || ''}`;
    try { await navigator.clipboard.writeText(txt); toast('Copié : collez-le dans Claude ou Gemini.'); } catch (e) { prompt('Copiez ce texte :', txt); }
  }));
  if (!graded) {
    const tick = () => { const el = $('#timer'); if (!el) return clearInterval(tick.h); const left = Math.max(0, X.ends - Date.now()); const m = Math.floor(left / 60000), s = Math.floor(left / 1000) % 60; el.textContent = `${m}:${String(s).padStart(2, '0')}`; el.classList.toggle('low', left < 5 * 60000); el.classList.toggle('crit', left < 60000); if (!left && !tick.done) { tick.done = true; toast('Temps écoulé : rendez la copie.', 5000); } };
    clearInterval(viewSim.h); tick(); viewSim.h = setInterval(tick, 1000); tick.h = viewSim.h;
  }
}

/* ---------------- textes ---------------- */
function viewTexts(v) {
  if (!S.items.size) return emptyBase(v);
  v.innerHTML = `<div class="page wide"><h1>Textes au programme</h1><p class="sub">Fiches d’analyse (contexte, forme, thèmes, procédés, plan). Les éléments marqués « à vérifier » sont rédigés par Claude.</p>
    <div class="cgrid" style="margin-top:22px">${poems().map(p => `<a class="ccard spot" href="#text/${encodeURIComponent(p.id)}">${ic('book')}<div class="grow"><b>${esc(p.title)}</b><small>${esc(p.author)} · ${p.year}</small></div>${ic('chev')}</a>`).join('')}</div>
    <p class="mut" style="margin-top:18px">À venir : Borchert, « Das Brot » et Frisch, « Biedermann und die Brandstifter » (prochaine mise à jour de la base).</p></div>`;
}
function viewText(v, id) {
  const p = S.items.get(id); if (!p) return go('texts');
  const last = p.author.split(' ').pop();
  const n = S.cards.filter(c => c.course === 'EGAL04' && c.unit === last).length;
  const list = (t, a) => a && a.length ? `<h2>${t}</h2><ul class="ul">${a.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '';
  v.innerHTML = `<div class="page"><a class="linkbtn back" href="#texts">${ic('back', { size: 18 })} Textes</a><h1>${esc(p.title)}</h1><p class="sub">${esc(p.author)} (${esc(p.life || '')}) · ${p.year}</p>
    ${p.review === 'a_verifier' ? '<div class="alert">Fiche rédigée par Claude d’après le cours : à vérifier.</div>' : ''}
    <div class="grp"><pre class="poemtext" lang="de">${esc(p.text)}</pre></div>
    <h2>Contexte</h2><p>${esc(p.context)}</p><h2>Forme</h2><p>${esc(p.form)}</p>
    ${list('Thèmes', p.themes)}${list('Procédés', p.devices)}${list('Plan possible', p.plan)}${list('Questions du TD', p.questions)}
    <div class="acts0" style="margin-top:22px">${n ? `<button class="btn pri" id="tr">${ic('bolt')} ${n} question${plural(n, '', 's')} sur ce texte</button>` : ''}<a class="btn" href="#sims">Examen blanc sur ce texte</a></div></div>`;
  v.querySelector('#tr')?.addEventListener('click', () => startRun(`${last} : questions`, S.cards.filter(c => c.course === 'EGAL04' && c.unit === last).map(c => c.cid), 'free'));
}

/* ---------------- progrès ---------------- */
function viewStats(v) {
  if (!S.items.size) return emptyBase(v);
  const now = Date.now(), m = mastery(S.cards, S.states);
  const days = []; for (let i = 13; i >= 0; i--) { const t = startOfDay(now) - i * DAY; days.push([t, S.attempts.filter(a => a.ts >= t && a.ts < t + DAY)]); }
  const max = Math.max(1, ...days.map(d => d[1].length));
  const week = S.attempts.filter(a => a.ts > now - 7 * DAY), wr = week.length ? week.reduce((t, a) => t + a.sc, 0) / week.length : 0;
  const fails = [...S.states.values()].filter(s => s.fails).sort((a, b) => b.fails - a.fails).slice(0, 12);
  const hist = (S.settings.simHist || []).slice(-8).reverse();
  v.innerHTML = `<div class="page wide"><h1>Progrès</h1>
    <div class="grp"><div class="kpis"><div><label>Réponses</label><b class="num">${S.attempts.length}</b></div><div><label>Réussite 7 j</label><b class="num">${Math.round(wr * 100)}<small> %</small></b></div><div><label>Série</label><b class="num">${streak(activeDays(S.attempts), now)}<small> j</small></b></div><div><label>Niveau</label><b class="num">${levelFor(S.xp).n}<small> · ${S.xp} XP</small></b></div></div></div>
    <h2>14 derniers jours</h2><div class="grp"><div class="chart">${days.map(([t, a]) => `<div class="cb" title="${new Date(t).toLocaleDateString('fr-FR')} : ${a.length}"><i style="--h:${(a.length / max).toFixed(3)}"></i><span>${new Date(t).getDate()}</span></div>`).join('')}</div></div>
    <h2>Maîtrise par cours</h2><div class="grp">${COURSE_ORDER.filter(c => m[c]).map(c => { const o = m[c]; return `<div class="mrow"><b>${esc(SHORT[c])}</b><div class="bar two"><i style="--p:${(o.seen / o.total).toFixed(3)}"></i><i class="solid" style="--p:${(o.solid / o.total).toFixed(3)}"></i></div><span class="mut num">${o.solid}/${o.total} acquises</span></div>`; }).join('')}<p class="note2 mut">Clair : cartes vues · foncé : acquises (intervalle ≥ 8 jours).</p></div>
    ${hist.length ? `<h2>Examens blancs</h2><div class="grp">${hist.map(h => { const s = S.items.get(h.id); return `<div class="mrow"><b>${esc(s ? s.title : h.id)}</b><span class="grow"></span><span class="num">${h.got}/${h.max}</span><span class="mut">${new Date(h.ts).toLocaleDateString('fr-FR')}</span></div>`; }).join('')}</div>` : ''}
    ${fails.length ? `<h2>Erreurs fréquentes</h2>${fails.map(s => { const c = S.cardById.get(s.id); return c ? `<div class="item">${esc(c.prompt.slice(0, 140))}<small>${s.fails} erreur${plural(s.fails, '', 's')} · ${esc(SHORT[c.course])}</small></div>` : ''; }).join('')}<button class="btn" id="redo">${ic('errors')} Revoir ces cartes</button>` : ''}</div>`;
  v.querySelector('#redo')?.addEventListener('click', () => startRun('Erreurs fréquentes', fails.map(s => s.id).filter(id => S.cardById.has(id)), 'free'));
}

/* ---------------- réglages ---------------- */
function download(name, text, type = 'application/json') {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}
async function importFiles(files) {
  if (!files || !files.length) return;
  const all = [], errors = [], packs = [];
  for (const f of files) {
    const text = await f.text();
    const r = parseJsonl(text);
    r.errors.forEach(e => errors.push(`${f.name}, ligne ${e.line} : ${e.msg}`));
    if (r.meta) packs.push(r.meta.pack);
    all.push(...r.records);
  }
  const plan = planMerge(S.items, all);
  S.pendingImport = { plan, errors, packs, names: [...files].map(f => f.name) };
  go('settings');
  setTimeout(() => document.getElementById('imp-preview')?.scrollIntoView({ block: 'center' }), 60);
}
async function confirmImport() {
  const P = S.pendingImport; if (!P) return;
  const ops = [...P.plan.add, ...P.plan.update].map(r => ({ store: 'items', put: r })).concat(P.plan.del.map(id => ({ store: 'items', del: id })));
  await DB.transact(ops);
  for (const r of [...P.plan.add, ...P.plan.update]) S.items.set(r.id, r);
  for (const id of P.plan.del) S.items.delete(id);
  S.settings.lastImport = Date.now(); S.settings.packs = [...new Set([...(S.settings.packs || []), ...P.packs])];
  await saveSettings();
  rebuild(); S.pendingImport = null;
  toast(`Base mise à jour : ${describePlan(P.plan)}. Progression conservée.`, 4000);
  render();
}
async function exportBackup(includeBase) {
  const doc = buildBackup({ states: [...S.states.values()], attempts: S.attempts, settings: S.settings, reports: S.reports, items: [...S.items.values()], includeBase });
  download(`manschaft-sauvegarde-${new Date().toISOString().slice(0, 10)}${includeBase ? '' : '-progression'}.json`, JSON.stringify(doc));
  S.lastBackup = Date.now(); await DB.kvSet('lastBackup', S.lastBackup); toast('Sauvegarde exportée.');
}
async function importBackup(file) {
  if (!file) return;
  let doc; try { doc = JSON.parse(await file.text()); } catch (e) { return toast('Fichier illisible.'); }
  const v = validateBackup(doc); if (!v.ok) return toast(v.errors[0]);
  if (!confirm(`Restaurer cette sauvegarde ?\n${describeBackup(doc)}\nLa progression actuelle sera remplacée.`)) return;
  const ops = [{ store: 'state', clear: true }, { store: 'attempts', clear: true }, ...doc.states.map(s => ({ store: 'state', put: s })), ...doc.attempts.map(a => ({ store: 'attempts', put: a }))];
  if (doc.items && doc.items.length) { ops.push({ store: 'items', clear: true }, ...doc.items.map(i => ({ store: 'items', put: i }))); }
  ops.push({ store: 'kv', put: { ...DEF_SETTINGS, ...(doc.settings || {}) }, key: 'settings' }, { store: 'kv', put: doc.reports || [], key: 'reports' });
  await DB.transact(ops); await load(); toast('Sauvegarde restaurée.'); render();
}
function viewSettings(v) {
  const P = S.pendingImport;
  const nItems = S.items.size;
  v.innerHTML = `<div class="page"><h1>Réglages</h1>
  <h2>Base de révision</h2><div class="grp">
    <div class="setrow"><div class="lb">Importer ou mettre à jour la base</div><p class="desc">${nItems ? `${nItems} éléments${S.settings.lastImport ? `, mise à jour le ${new Date(S.settings.lastImport).toLocaleDateString('fr-FR')}` : ''}. ` : 'Aucune base. '}Un nouveau paquet complète la base sans effacer votre progression. Plusieurs fichiers possibles.</p>
      <label class="btn pri">${ic('upload')} Choisir des fichiers<input type="file" accept=".jsonl,.json,.txt,application/json,text/plain" multiple hidden id="imp"></label></div>
    ${P ? `<div class="setrow" id="imp-preview"><div class="lb">Aperçu de l’import</div><p class="desc">${esc(P.names.join(', '))}</p><p><b>${esc(describePlan(P.plan))}</b></p>
      ${P.errors.length ? `<div class="alert"><b>${P.errors.length} ligne${plural(P.errors.length, '', 's')} ignorée${plural(P.errors.length, '', 's')} :</b><br>${P.errors.slice(0, 8).map(esc).join('<br>')}${P.errors.length > 8 ? '<br>…' : ''}</div>` : ''}
      <div class="row wrap"><button class="btn pri" id="imp-ok" ${P.plan.add.length + P.plan.update.length + P.plan.del.length ? '' : 'disabled'}>${ic('check')} Importer</button><button class="btn" id="imp-no">Annuler</button></div></div>` : ''}
  </div>
  <h2>Sauvegarde</h2><div class="grp">
    <div class="setrow"><div class="lb">Exporter</div><p class="desc">${S.lastBackup ? `Dernière sauvegarde le ${new Date(S.lastBackup).toLocaleDateString('fr-FR')}. ` : 'Jamais sauvegardé. '}L’iPad et le PC ne partagent rien sans export / import.</p>
      <div class="row wrap"><button class="btn" id="exp-all">${ic('download')} Tout (progression + base)</button><button class="btn" id="exp-prog">${ic('download')} Progression seule</button></div></div>
    <div class="setrow"><div class="lb">Restaurer une sauvegarde</div><label class="btn">${ic('upload')} Choisir la sauvegarde<input type="file" accept=".json,application/json" hidden id="bk"></label></div>
  </div>
  <h2>Signalements</h2><div class="grp"><div class="setrow"><p class="desc">${S.reports.length} signalement${plural(S.reports.length, '', 's')} d’erreur. Exportez-les et envoyez le fichier pour une mise à jour corrigée de la base.</p>
    <div class="row wrap"><button class="btn" id="rep-exp" ${S.reports.length ? '' : 'disabled'}>${ic('download')} Exporter</button><button class="btn" id="rep-clr" ${S.reports.length ? '' : 'disabled'}>Vider</button></div></div></div>
  <h2>Dates d’examen</h2><div class="grp"><div class="setrow"><p class="desc">Les révisions sont planifiées pour finir la veille de l’examen. Mettez les vraies dates dès qu’elles sont connues.</p>
    ${Object.keys(COURSES).filter(c => c !== 'TRANSV').map(c => `<div class="row between drow"><span>${esc(SHORT[c])}</span><input type="date" data-ex="${c}" value="${esc(S.settings.exams[c] || '')}"></div>`).join('')}</div>
    <div class="setrow"><div class="lb">Taille de la séance du jour</div><div class="chips">${[10, 20, 30, 40].map(n => `<button class="chipb ${S.settings.dailyN === n ? 'on' : ''}" data-dn="${n}">${n} cartes</button>`).join('')}</div></div></div>
  <h2>Apparence</h2><div class="grp">
    <div class="setrow"><div class="lb">Thème</div><div class="chips">${[['auto', 'Automatique'], ['dark', 'Sombre'], ['light', 'Clair']].map(([k, l]) => `<button class="chipb ${S.prefs.theme === k ? 'on' : ''}" data-th="${k}">${l}</button>`).join('')}</div></div>
    <div class="setrow"><div class="lb">Couleur</div><div class="chips">${ACCENTS.map(a => `<button class="chipb ${S.prefs.accent === a ? 'on' : ''}" data-ac="${a}">${a}</button>`).join('')}</div></div>
    <div class="setrow"><div class="lb">Navigation</div><div class="chips">${[['auto', 'Automatique'], ['side', 'Latérale'], ['bottom', 'En bas']].map(([k, l]) => `<button class="chipb ${S.prefs.nav === k ? 'on' : ''}" data-nav="${k}">${l}</button>`).join('')}</div></div>
    <div class="setrow"><div class="lb">Sons</div><div class="chips">${[['on', 'Activés'], ['off', 'Coupés']].map(([k, l]) => `<button class="chipb ${S.prefs.sound === k ? 'on' : ''}" data-snd="${k}">${l}</button>`).join('')}</div></div></div>
  <h2>Installer sur iPad</h2><div class="grp"><div class="setrow"><p class="desc">Safari → Partager → « Sur l’écran d’accueil » → Ajouter. Ouvrez ensuite l’app depuis l’icône, puis importez la base ici. Stockage : ${S.mode === 'indexeddb' ? 'IndexedDB (persistant)' : '<b>mémoire seulement</b> (navigation privée ?)'}.</p></div></div>
  <h2>Zone sensible</h2><div class="grp"><div class="setrow"><button class="btn ko" id="reset">Effacer la progression</button></div></div>
  <p class="mut" style="margin:22px 0">Manschaft · base hors du dépôt public · ${MOD} K : actions, ? : raccourcis</p></div>`;
  v.querySelector('#imp').addEventListener('change', e => importFiles(e.target.files));
  v.querySelector('#imp-ok')?.addEventListener('click', confirmImport);
  v.querySelector('#imp-no')?.addEventListener('click', () => { S.pendingImport = null; render(); });
  v.querySelector('#exp-all').addEventListener('click', () => exportBackup(true));
  v.querySelector('#exp-prog').addEventListener('click', () => exportBackup(false));
  v.querySelector('#bk').addEventListener('change', e => importBackup(e.target.files[0]));
  v.querySelector('#rep-exp')?.addEventListener('click', () => download(`manschaft-signalements-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(S.reports, null, 2)));
  v.querySelector('#rep-clr')?.addEventListener('click', async () => { if (!confirm('Vider les signalements ?')) return; S.reports = []; await DB.kvSet('reports', []); render(); });
  v.querySelectorAll('[data-ex]').forEach(i => i.addEventListener('change', async () => { S.settings.exams[i.dataset.ex] = i.value; S.settings.examsSet = true; await saveSettings(); toast('Date enregistrée.'); }));
  v.querySelectorAll('[data-dn]').forEach(b => b.addEventListener('click', async () => { S.settings.dailyN = +b.dataset.dn; await saveSettings(); render(); }));
  v.querySelectorAll('[data-th]').forEach(b => b.addEventListener('click', () => { S.prefs.theme = b.dataset.th; savePrefs(); render(); }));
  v.querySelectorAll('[data-ac]').forEach(b => b.addEventListener('click', () => { S.prefs.accent = b.dataset.ac; savePrefs(); render(); }));
  v.querySelectorAll('[data-nav]').forEach(b => b.addEventListener('click', () => { S.prefs.nav = b.dataset.nav; savePrefs(); render(); }));
  v.querySelectorAll('[data-snd]').forEach(b => b.addEventListener('click', () => { S.prefs.sound = b.dataset.snd; savePrefs(); render(); }));
  v.querySelector('#reset').addEventListener('click', async () => {
    if (!confirm('Effacer toute la progression (la base est gardée) ? Pensez à exporter une sauvegarde avant.')) return;
    await DB.transact([{ store: 'state', clear: true }, { store: 'attempts', clear: true }, { store: 'kv', del: 'run' }]);
    S.states = new Map(); S.attempts = []; S.run = null; rebuild(); toast('Progression effacée.'); render();
  });
}

/* ---------------- clavier, palette ---------------- */
let keyHandler = null;
const overlay = initOverlay({
  getCommands: () => [
    { label: 'Séance du jour', icon: 'bolt', run: () => { const p = daily(S.cards, S.states, { n: S.settings.dailyN, maxNew: Math.round(S.settings.dailyN * 0.75), exams: S.settings.exams }); if (p.length) startRun('Séance du jour', p.map(c => c.cid), 'daily'); } },
    ...NAV.map(([r, l, i]) => ({ label: l, icon: i, run: () => go(r) })),
    ...COURSE_ORDER.map(c => ({ label: `S’entraîner : ${SHORT[c]}`, icon: 'train', run: () => go('train/' + c) })),
    { label: 'Importer / mettre à jour la base', icon: 'upload', run: () => go('settings') },
    { label: 'Exporter une sauvegarde', icon: 'download', run: () => exportBackup(true) },
  ],
  getShortcuts: () => [
    { group: 'Navigation', rows: NAV.map(([, l], k) => ({ label: l, keys: [MOD, String(k + 1)] })).concat([{ label: 'Actions', keys: [MOD, 'K'] }]) },
    { group: 'Séance', rows: [{ label: 'Valider / suivant', keys: ['↵'] }, { label: 'Révéler la carte', keys: ['Espace'] }, { label: 'À revoir / Presque / Je savais', keys: ['1', '2', '3'] }, { label: 'Genre der / die / das', keys: ['1', '2', '3'] }, { label: 'Comparer (réponse rédigée)', keys: [MOD, '↵'] }] },
  ],
});
document.addEventListener('keydown', e => {
  if (overlay.isOpen()) return;
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); overlay.openPalette(); return; }
  if ((e.metaKey || e.ctrlKey) && /^[1-6]$/.test(e.key)) { e.preventDefault(); go(NAV[+e.key - 1][0]); return; }
  if (e.key === '?' && !e.target.matches('input,textarea')) { overlay.openHelp(); return; }
  if (route().r === 'run' && keyHandler && !e.metaKey && !e.ctrlKey) keyHandler(e);
});
window.addEventListener('hashchange', () => { keyHandler = null; clearInterval(viewSim.h); render(); window.scrollTo(0, 0); });
window.addEventListener('resize', setWide);

/* ---------------- démarrage ---------------- */
loadPrefs(); applyPrefs(); setWide();
load().then(render).catch(e => { console.error(e); $('#view').innerHTML = `<div class="page"><h1>Erreur au démarrage</h1><p class="sub">${esc(e.message)}</p></div>`; });
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
export { S }; // pour les tests du navigateur
