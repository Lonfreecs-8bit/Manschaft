// Effets de récompense : éclats, petit son, vibration, « +XP » qui s'envole. Rien ne bloque un clic ; « animations réduites » respecté.
import { reduced } from './motion.js';

let sound = true, ac = null;
export const setSound = on => { sound = !!on; };

/* ---------- éclats (canvas éphémère, ~0,8 s) ---------- */
export function burst(x, y, { n = 34, colors = null } = {}) {
  if (reduced() || typeof document === 'undefined') return;
  const cs = getComputedStyle(document.documentElement);
  const pal = colors || [cs.getPropertyValue('--ok'), cs.getPropertyValue('--acc'), '#FFD23F', '#FFFFFF'].map(c => c.trim()).filter(Boolean);
  const cv = document.createElement('canvas'), dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.className = 'fx-canvas'; cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
  document.body.appendChild(cv);
  const g = cv.getContext('2d'); if (!g) { cv.remove(); return; }
  g.scale(dpr, dpr);
  const ps = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.4, v = 3.2 + Math.random() * 4.2;
    return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2.2, r: 2.5 + Math.random() * 3, c: pal[i % pal.length], rot: Math.random() * 6, sq: i % 3 === 0 };
  });
  const t0 = performance.now(), LIFE = 820;
  const step = now => {
    const t = (now - t0) / LIFE;
    g.clearRect(0, 0, innerWidth, innerHeight);
    if (t >= 1) { cv.remove(); return; }
    g.globalAlpha = 1 - t * t;
    for (const p of ps) {
      p.vy += 0.22; p.vx *= 0.985; p.x += p.vx; p.y += p.vy; p.rot += 0.2;
      g.fillStyle = p.c;
      if (p.sq) { g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); g.restore(); }
      else { g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.fill(); }
    }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
export function burstFrom(el, opts) {
  if (!el) return;
  const r = el.getBoundingClientRect();
  burst(r.left + r.width / 2, r.top + r.height / 2, opts);
}

/* ---------- son (WebAudio, aucun fichier) ---------- */
const NOTES = { perfect: [880, 1318.5], partial: [659.3], level: [523.3, 659.3, 784, 1046.5], badge: [784, 1046.5, 1318.5] };
export function chime(kind = 'perfect') {
  if (!sound) return;
  try {
    ac ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
    const t = ac.currentTime, seq = NOTES[kind] || NOTES.perfect, gap = kind === 'level' ? 0.09 : 0.07;
    seq.forEach((f, i) => {
      const o = ac.createOscillator(), v = ac.createGain(), s = t + i * gap;
      o.type = 'sine'; o.frequency.value = f;
      v.gain.setValueAtTime(0.0001, s); v.gain.exponentialRampToValueAtTime(kind === 'partial' ? 0.05 : 0.09, s + 0.012); v.gain.exponentialRampToValueAtTime(0.0001, s + 0.32);
      o.connect(v).connect(ac.destination); o.start(s); o.stop(s + 0.34);
    });
  } catch (e) { /* audio indisponible : sans son */ }
}
export const buzz = ms => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* ignoré */ } };

/* ---------- « +15 XP » qui s'envole depuis un élément ---------- */
export function floatText(el, text, cls = '') {
  if (!el || typeof document === 'undefined') return;
  const r = el.getBoundingClientRect(), s = document.createElement('span');
  s.className = 'fx-float ' + cls; s.textContent = text; s.setAttribute('aria-hidden', 'true');
  s.style.left = (r.left + r.width / 2) + 'px'; s.style.top = r.top + 'px';
  document.body.appendChild(s);
  setTimeout(() => s.remove(), reduced() ? 900 : 1300);
}
