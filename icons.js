// Icônes SVG en trait (aucun fichier à charger). ic('home') → chaîne SVG ; ic('check', { draw: true }) → coche dessinable.
const P = {
  home: '<path d="M3.5 11 12 4l8.5 7v8.5H15v-5.5H9v5.5H3.5z"/>',
  train: '<path d="M4 20l4-1L19 8l-3-3L5 16z"/>',
  exam: '<circle cx="12" cy="13" r="7.5"/><path d="M12 13V9M9.5 2.5h5"/>',
  errors: '<path d="M6 21V3.5M6 4.5h11l-2.5 4 2.5 4H6"/>',
  settings: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  chev: '<path d="M9 6l6 6-6 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  back: '<path d="M15 6l-6 6 6 6"/>',
  keyboard: '<rect x="3" y="6" width="18" height="12" rx="2.5"/><path d="M7 10h.01M11 10h.01M15 10h.01M7 14h10"/>',
  download: '<path d="M12 4v11M7.5 11 12 15.5 16.5 11M5 20h14"/>',
  upload: '<path d="M12 16V5M7.5 9 12 4.5 16.5 9M5 20h14"/>',
  stats: '<path d="M5 20V11M12 20V5M19 20v-6"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5zM4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/>',
  star: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/>',
  bolt: '<path d="M13 3 5 13.5h6L10 21l8-10.5h-6z"/>',
  lock: '<rect x="5" y="10.5" width="14" height="9.5" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H4.5c0 3 1.5 4.5 3.7 4.6M16 6h3.5c0 3-1.5 4.5-3.7 4.6M12 13v4M8.5 20h7"/>',
  group: '<circle cx="9" cy="8.5" r="3.2"/><path d="M3 19c.5-3.4 3-5.2 6-5.2s5.5 1.8 6 5.2"/><circle cx="17.2" cy="9.5" r="2.4"/><path d="M17.5 14.2c2.2.2 3.8 1.8 4.2 4.3"/>',
};
export function ic(name, o = {}) {
  const size = o.size || 22;
  const body = o.draw ? (P[name] || '').replace('<path ', '<path pathLength="1" ') : (P[name] || '');
  return `<svg class="ic ic-${name}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${o.w || 1.9}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
}
export const flame = (size = 20) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 2c.8 3.6 5.5 5.6 5.5 10.8a5.5 5.5 0 0 1-11 0c0-2.2 1-3.6 2.3-4.8.2 2 1 3 2.2 3.2-.6-4 .4-6.4 1-9.2z" fill="#FF8A1F"/><path d="M12 11.5c.4 1.6 2.3 2.4 2.3 4.4a2.3 2.3 0 0 1-4.6 0c0-1 .5-1.7 1.1-2.3.3.8.7 1.2 1.2 1.3-.2-1.6 0-2.4 0-3.4z" fill="#FFD23F"/></svg>`;
// Médaille de maîtrise (Bronze, Argent, Or)
const TIER_LABEL = { bronze: 'Bronze', argent: 'Argent', or: 'Or' };
export const medal = (tier, size = 20) => (tier ? `<span class="medal ${tier}" title="Maîtrise : ${TIER_LABEL[tier]}" role="img" aria-label="Maîtrise ${TIER_LABEL[tier]}"><svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8 2.5h3l1 5-3 .5zM16 2.5h-3l-1 5 3 .5z" fill="currentColor" opacity=".55"/><circle cx="12" cy="14.5" r="6.5" fill="currentColor"/><path d="M12 10.8l1.1 2.3 2.5.3-1.8 1.7.5 2.5-2.3-1.2-2.3 1.2.5-2.5-1.8-1.7 2.5-.3z" fill="rgba(0,0,0,.28)"/></svg></span>` : '');
