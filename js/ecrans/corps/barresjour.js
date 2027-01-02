// Forme et nuit en barres (Gᴿ 1.16, R82, N36) : un calendrier de quatre semaines, ou une barre par semaine ou par mois. Le nombre est
// au-dessus de la barre ; la forme a sa couleur, la nuit la sienne.

import * as B from '../../noyau/barres.js';
import { date, jourMois, jourSemaine } from '../../noyau/dates.js';
import { FORME } from '../../noyau/forme.js';
import { T } from '../../textes.js';
import { h } from '../commun/dom.js';

/** @typedef {'forme'|'nuit'|'heures'} Sorte */

const E = T.etat;

const virgule = (/** @type {number} */ v) => String(Math.round(v * 10) / 10).replace('.', ',');

/** « 7 h 15 ». @param {number} v */
export const enHeures = v => {
  const m = Math.round(v * 60);
  return `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, '0')}` : ''}`;
};

/** La part de la hauteur : de 1 à 5, ou de 4 à 9 heures. @param {Sorte} s @param {number} v */
const part = (s, v) => Math.max(0.12, Math.min(1, s === 'heures' ? (v - 4) / 5 : v / 5));

/** @param {Sorte} s @param {number} v @param {number} haut en pixels */
const barre = (s, v, haut) =>
  h('u', {
    class: s === 'forme' ? '' : 'nuit',
    style: `height:${Math.round(part(s, v) * haut)}px${s === 'forme' ? `;background:${FORME[Math.max(0, Math.min(4, Math.round(v) - 1))].fond}` : ''}`
  });

/**
 * Quatre semaines, une ligne chacune, du lundi au dimanche.
 * @param {Sorte} s
 * @param {B.Point[]} pts
 * @param {string} nom
 */
export const calendrierBarres = (s, pts, nom) =>
  h(
    'span.cal-barres',
    { role: 'img', 'aria-label': `${nom} : ${E.notes(pts.length)}` },
    h('span'),
    ...T.etat.lettres.map(l => h('b', l)),
    ...B.semaines(pts).flatMap(w => [
      h('span', jourMois(w.lundi)),
      ...w.jours.map((v, i) =>
        h(
          'i',
          { 'data-jour': String(i), class: w.lundi === B.semaines([], 1)[0].lundi && i === jourSemaine(Date.now()) ? 'auj' : '' },
          ...(v ? [virgule(v), barre(s, v, 28)] : [])
        )
      )
    ])
  );

/**
 * Une barre par semaine (3 mois) ou par mois (1 an), à sa moyenne.
 * @param {Sorte} s
 * @param {B.Point[]} pts
 * @param {'semaine'|'mois'} pas
 * @param {string} nom
 */
export function barresMoyennes(s, pts, pas, nom) {
  const l = pas === 'semaine' ? B.parSemaine(pts) : B.parMois(pts);
  return h(
    'span.bloc-barres',
    {
      role: 'img',
      'aria-label': `${nom} : ${l
        .filter(b => b.v)
        .map(b => `${jourMois(b.t)}, ${virgule(b.v)}`)
        .join(' ; ')}`
    },
    h('span.barres-moyennes', { class: pas }, ...l.map(b => h('span', ...(b.v ? [virgule(b.v), barre(s, b.v, 74)] : [])))),
    pas === 'mois'
      ? h('span.barres-moyennes.mois.noms', ...l.map(b => h('span', date(b.t, { month: 'long' }).slice(0, 1).toUpperCase())))
      : h('span.bouts', h('span', jourMois(l[0].t)), h('span', jourMois(l[l.length - 1].t))),
    h('span.petit', pas === 'mois' ? E.parMois : E.parSemaine)
  );
}

/** La moyenne, en mots. @param {Sorte} s @param {B.Point[]} pts */
export const moyenneDite = (s, pts) =>
  !pts.length ? E.rien : s === 'heures' ? E.moyenneHeures(enHeures(B.moyenne(pts))) : E.moyenneSur(virgule(B.moyenne(pts)));
