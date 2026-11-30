// Palette de commandes (⌘K / Ctrl K) et aide des raccourcis (?). Le focus est piégé dans la fenêtre puis rendu à l'élément d'origine.
import { ic } from './icons.js';
import { reduced } from './motion.js';

export const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const kbds = keys => (keys || []).map(k => `<kbd>${esc(k)}</kbd>`).join('');

export function match(cmds, query) {
  const toks = norm(query).split(/\s+/).filter(Boolean);
  return cmds.filter(c => { const h = norm(c.label + ' ' + (c.words || '')); return toks.every(t => h.includes(t)); });
}

export function initOverlay({ getCommands, getShortcuts }) {
  const root = document.getElementById('overlay');
  let state = null;

  function show(panel, kind) {
    state = { kind, prev: document.activeElement };
    root.innerHTML = '<div class="ov-bg"></div>';
    root.appendChild(panel);
    root.classList.add('show');
    root.querySelector('.ov-bg').addEventListener('click', close);
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('open')));
  }
  function close() {
    if (!state) return;
    const st = state; state = null;
    root.classList.remove('open');
    const done = () => { if (state) return; root.classList.remove('show'); root.innerHTML = ''; };
    if (reduced()) done(); else setTimeout(done, 110);
    if (st.prev && st.prev.focus && document.contains(st.prev)) st.prev.focus({ preventScroll: true });
  }

  function openPalette() {
    if (state) close();
    const panel = document.createElement('div');
    panel.className = 'ov-panel'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true'); panel.setAttribute('aria-label', 'Palette de commandes');
    panel.innerHTML = `<div class="pal-in">${ic('search', { size: 22 })}<input type="text" role="combobox" aria-expanded="true" aria-controls="pal-list" aria-autocomplete="list" placeholder="Chercher une action" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Chercher une action"></div><div class="pal-list" id="pal-list" role="listbox" aria-label="Actions"></div>`;
    show(panel, 'palette');
    const input = panel.querySelector('input'), list = panel.querySelector('.pal-list');
    const all = getCommands();
    let shown = [], act = 0;
    const draw = () => {
      shown = match(all, input.value);
      act = Math.min(act, Math.max(0, shown.length - 1));
      list.innerHTML = shown.length
        ? `<div class="pal-hl"></div>` + shown.map((c, i) => `<div class="pal-it" role="option" id="pal-i${i}" data-i="${i}" aria-selected="false">${c.icon ? ic(c.icon, { size: 20 }) : ''}<span>${esc(c.label)}</span>${kbds(c.keys)}</div>`).join('')
        : `<div class="pal-empty">Aucune action ne correspond.</div>`;
      sel(act, true);
    };
    const sel = (i, noScroll) => {
      act = i;
      list.querySelectorAll('.pal-it').forEach((el, k) => { el.classList.toggle('act', k === i); el.setAttribute('aria-selected', k === i ? 'true' : 'false'); });
      const hl = list.querySelector('.pal-hl'); if (hl) hl.style.setProperty('--y', i * 50 + 'px');
      if (shown.length) input.setAttribute('aria-activedescendant', 'pal-i' + i); else input.removeAttribute('aria-activedescendant');
      const el = list.querySelector(`#pal-i${i}`); if (el && !noScroll && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
    };
    const run = i => { const c = shown[i]; if (!c) return; close(); setTimeout(() => c.run(), 0); };
    input.addEventListener('input', () => { act = 0; draw(); });
    input.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown') { e.preventDefault(); if (shown.length) sel((act + 1) % shown.length); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); if (shown.length) sel((act - 1 + shown.length) % shown.length); }
      else if (e.key === 'Enter') { e.preventDefault(); run(act); }
      else if (e.key === 'Escape') { e.preventDefault(); close(); }
      else if (e.key === 'Tab') e.preventDefault();
    });
    list.addEventListener('pointermove', e => { const it = e.target.closest('.pal-it'); if (it && +it.dataset.i !== act) sel(+it.dataset.i, true); });
    list.addEventListener('click', e => { const it = e.target.closest('.pal-it'); if (it) run(+it.dataset.i); });
    draw(); input.focus();
  }

  function openHelp() {
    if (state) close();
    const panel = document.createElement('div');
    panel.className = 'ov-panel'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true'); panel.setAttribute('aria-label', 'Raccourcis clavier'); panel.tabIndex = -1;
    panel.innerHTML = `<div class="ov-head"><span>Raccourcis clavier</span><kbd>Échap</kbd></div><div class="help">${getShortcuts().map(g => `<h2>${esc(g.group)}</h2>${g.rows.map(r => `<div class="hrow"><span>${esc(r.label)}</span><span class="ks">${kbds(r.keys)}</span></div>`).join('')}`).join('')}</div>`;
    show(panel, 'help');
    panel.addEventListener('keydown', e => { if (e.key === 'Escape' || e.key === '?') { e.preventDefault(); close(); } else if (e.key === 'Tab') e.preventDefault(); });
    panel.focus();
  }

  return { openPalette, openHelp, close, isOpen: () => !!state, kind: () => (state ? state.kind : null) };
}
