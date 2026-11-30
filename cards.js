// Transforme les éléments de la base en cartes d'exercice. Module pur.
// Modes : 'choice' (boutons), 'type' (une ou plusieurs saisies), 'flash' (révéler puis s'auto-noter),
// 'write' (rédiger, comparer au modèle, cocher les mots-clés, s'auto-noter).

const ARTS = ['der', 'die', 'das'];

export function cardsFor(it) {
  const base = { iid: it.id, course: it.course, unit: it.unit, pri: it.pri || 2, review: it.review, t: it.t };
  const c = (suffix, o) => ({ ...base, cid: `${it.id}#${suffix}`, ...o });
  switch (it.t) {
    case 'vocab':
      if (it.kind === 'noun') {
        const art = String(it.art).split(/[/ ]/)[0];
        return [
          c('genre', { mode: 'choice', label: 'Genre', prompt: `Article de « ${it.de} » ?`, options: ARTS, answer: art, expl: `${art} ${it.de}, Plural: die ${it.pl}` }),
          c('pluriel', { mode: 'type', label: 'Pluriel', prompt: `Pluriel de « ${art} ${it.de} » ?`, answers: [`die ${it.pl}`], noun: true, expl: `Marque : ${it.pl_src}`, kb: true }),
        ];
      }
      if (it.kind === 'verb') {
        return [
          c('pret', { mode: 'type', label: 'Prétérit', prompt: `Prétérit (3e pers. sg.) de « ${it.de} » ?`, answers: [it.pret], expl: `${it.de} – ${it.pres3 || ''} – ${it.pret} – ${it.perf}`, kb: true }),
          c('perf', { mode: 'type', label: 'Parfait', prompt: `Parfait (3e pers. sg.) de « ${it.de} » ?`, answers: [it.perf], expl: `${it.de} – ${it.pres3 || ''} – ${it.pret} – ${it.perf}`, kb: true }),
        ];
      }
      // fr-de / de-fr : listes avec formulations multiples → carte à révéler, dans les deux sens
      return [
        c('fr-de', { mode: 'flash', label: 'Français → allemand', prompt: it.fr, back: it.de_raw, lang: 'de' }),
        c('de-fr', { mode: 'flash', label: 'Allemand → français', prompt: it.de_raw, back: it.fr, lang: 'fr' }),
      ];
    case 'term':
      return [
        c('def', { mode: 'flash', label: 'Fachbegriff', prompt: `Was ist / was bedeutet : ${it.term} ?`, back: it.defn + (it.ex ? `\nBeispiel : ${it.ex}` : '') }),
        c('terme', { mode: 'flash', label: 'Quel terme ?', prompt: it.defn, back: it.term + (it.ex ? `\nBeispiel : ${it.ex}` : '') }),
      ];
    case 'cloze':
      return [c('saisie', { mode: 'type', label: it.unit, prompt: it.q, answers: it.a, expl: it.expl || '', kb: true })];
    case 'qa':
      return [c('ecrit', { mode: 'write', label: it.lang === 'de' ? 'Frage' : 'Question', prompt: it.q, model: it.a, kws: it.kw || [], note: it.note || '', kb: it.lang === 'de' })];
    case 'translation':
      return [c('trad', { mode: 'write', label: it.dir === 'fr-de' ? 'Thème (FR → DE)' : 'Version (DE → FR)', prompt: it.text, model: it.model, alts: it.alt || [], pts: it.pts || [], kws: [], kb: it.dir === 'fr-de' })];
    default:
      return []; // poem, exam_sim : écrans dédiés
  }
}

export const allCards = items => items.flatMap(cardsFor);

// Types d'exercice proposés au filtre de l'écran « S'entraîner ».
export const KINDS = {
  vocab: 'Vocabulaire', grammaire: 'Formes (genre, pluriel, verbes)', cloze: 'Exercices à compléter',
  qa: 'Questions de cours', translation: 'Traductions', term: 'Termes d’analyse',
};
export function kindOf(card) {
  if (card.t === 'vocab') return card.mode === 'flash' ? 'vocab' : 'grammaire';
  return card.t;
}
