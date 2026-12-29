// Une entrée du journal de vie, dans une liste ou reliée à autre chose.

import { titreEntree } from '../../mots/souvenirs.js';
import { date } from '../../noyau/dates.js';
import * as M from '../../noyau/memoire.js';
import { lire } from '../../noyau/modele.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { h } from '../commun/dom.js';
import { mesEntrees, mesExercices } from '../commun/mesdonnees.js';
import { ecrans } from '../registre.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('../../noyau/memoire.js').SorteEntree} SorteEntree */

const X = T.memoire;

// ---- Une entrée du journal ----
/** @param {Element} e @returns {SorteEntree} */
export const sorteDe = e => {
  const s = /** @type {SorteEntree} */ (lire(e, 'sorte', 'reflexion'));
  return M.SORTES_ENTREE.includes(s) ? s : 'reflexion';
};

export const lettreEntree = (/** @type {SorteEntree} */ s) =>
  h('span.lettre-act.vie', { class: s, 'aria-hidden': 'true' }, X.sortesLettre[s]);

/**
 * @param {M.Lien} l
 * @returns {{nom: string, ouvrir: ((racine: HTMLElement, retour: () => void) => void)|null}|null}
 */
export function lienNomme(l) {
  if (l.type === 'qualite') {
    const n = T.capacites.qualites[/** @type {'doigts'} */ (l.id)];
    return n ? { nom: n, ouvrir: null } : null;
  }
  if (l.type === 'exercice') {
    const f = mesExercices().find(x => x.id === l.id);
    return f ? { nom: f.nom, ouvrir: (r, retour) => ecrans.ecranFiche(r, f.id, retour) } : null;
  }
  const o = coffre.trouver(l.id);
  return o && !lire(o, 'supprime', false)
    ? { nom: String(lire(o, 'titre', '')), ouvrir: (r, retour) => ecrans.ficheObjectif(r, o.id, retour) }
    : null;
}

/**
 * « 12 – 14 août » pour un stage de plusieurs jours, sinon le jour.
 * @param {Element} e
 * @param {Intl.DateTimeFormatOptions} o
 */
export function quand(e, o) {
  const d = Number(lire(e, 'date', 0)),
    f = Number(lire(e, 'fin', 0));
  return f > d ? `${date(d, o)} – ${date(f, o)}` : date(d, o);
}

/**
 * Une entrée dans le fil.
 * @param {HTMLElement} racine
 * @param {Element} e
 * @param {() => void} retour
 */
export function ligneEntree(racine, e, retour) {
  const s = sorteDe(e),
    g = String(lire(e, 'garde', '')),
    et = Boolean(lire(e, 'etoile', false));
  const liens = M.liensDe(e)
    .map(lienNomme)
    .filter(Boolean)
    .map(l => /** @type {{nom: string}} */ (l).nom);
  return h(
    'button.entree-fil',
    { class: et ? 'forte' : '', 'data-entree': s, on: { click: () => ecrans.ficheEntree(racine, e.id, retour) } },
    lettreEntree(s),
    h(
      'span.corps-fil',
      h('b', titreEntree(e)),
      [
        String(lire(e, 'livreDe', '')),
        String(lire(e, 'avec', '')),
        String(lire(e, 'lieu', '')),
        Number(lire(e, 'fin', 0)) > Number(lire(e, 'date', 0)) ? quand(e, { day: 'numeric', month: 'short' }) : ''
      ].some(Boolean) &&
        h(
          'span.petit',
          [
            lire(e, 'livreDe', ''),
            lire(e, 'avec', ''),
            lire(e, 'lieu', ''),
            Number(lire(e, 'fin', 0)) > Number(lire(e, 'date', 0)) ? quand(e, { day: 'numeric', month: 'short' }) : ''
          ]
            .filter(Boolean)
            .join(' · ')
        ),
      g
        ? h('span.citation', `« ${g} »`)
        : !lire(e, 'titre', '') && lire(e, 'texte', '') && h('span.petit', debutTexte(String(lire(e, 'texte', '')))),
      liens.length > 0 && h('span.petit', `${X.liens.toLowerCase()} : ${liens.join(', ')}`)
    ),
    et && h('span.etoile', { 'aria-label': T.carnet.momentFort }, '★'),
    h('span.fleche', { 'aria-hidden': 'true' }, '›')
  );
}

/** Le début d'un texte, coupé entre deux mots. @param {string} t */
function debutTexte(t) {
  const u = t.replace(/\s+/g, ' ').trim();
  return u.length <= 90 ? u : `${u.slice(0, 90).replace(/\s\S*$/, '')}…`;
}

/**
 * Les entrées reliées à un objectif (sa fiche les montre).
 * @param {HTMLElement} racine
 * @param {string} id
 * @param {() => void} retour
 */
export const entreesReliees = (racine, id, retour) =>
  mesEntrees()
    .filter(e => M.liensDe(e).some(l => l.type === 'objectif' && l.id === id))
    .sort((a, b) => Number(lire(b, 'date', 0)) - Number(lire(a, 'date', 0)))
    .map(e => ligneEntree(racine, e, retour));
