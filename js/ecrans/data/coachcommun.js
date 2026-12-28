// Les périodes de coach en mots, en couleur et sur une courbe.

import * as K from '../../noyau/coachs.js';
import { date, JOUR } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import { monCarnet } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { h } from '../commun/dom.js';
import { analyse } from './analyse.js';

/** @typedef {import('../../noyau/coachs.js').Periode} Periode */

const C = T.coachs;

/** Les périodes comparées et le test choisi, gardés tant que l'app tourne. */
export const etat = { choisies: /** @type {string[]|null} */ (null), test: '', tous: false };

export const mesPeriodes = () => coffre.liste('periode').filter(p => p.carnet === monCarnet());

/** Nom d'un coach, même retiré. @param {string} id */
export const nomDe = id => {
  const c = coffre.trouver(id);
  return c ? String(lire(c, 'nom', '')) || T.plan.sansNomCoach : T.plan.sansNomCoach;
};

export const nomPeriode = (/** @type {Periode} */ p) => (p.coach ? nomDe(p.coach) : C.SansCoach);

export const moisAn = (/** @type {number} */ t) => date(t, { month: 'short', year: 'numeric' });

/** « sept. 2022 à juin 2024 », « depuis janv. 2026 », « août 2026 ». @param {Periode} p */
export const duAu = p => {
  const f = p.a - JOUR / 2;
  return p.enCours ? C.depuis(moisAn(p.de)) : moisAn(p.de) === moisAn(f) ? moisAn(p.de) : `${moisAn(p.de)} à ${moisAn(f)}`;
};

/**
 * 1.8 (STYLE-FINAL §5) : la couleur dit « maintenant » ou « avant », jamais qui ; deux beiges en alternance, pour séparer les voisins.
 * @param {string} id
 */
export const teinteDe = id => {
  if (!id) return 'sans';
  const l = lesPeriodes().filter(p => p.coach);
  if (l.some(p => p.coach === id && p.enCours && p.de <= Date.now())) return 'maintenant';
  return [...new Set(l.map(p => p.coach))].indexOf(id) % 2 ? 'avant pair' : 'avant';
};

export const rond = (/** @type {string} */ id) =>
  h('span.rond-coach', { class: teinteDe(id), 'aria-hidden': 'true' }, nomDe(id).trim().slice(0, 1).toUpperCase());

/** Les périodes, trous compris. */
export function lesPeriodes() {
  return K.toutes(mesPeriodes(), analyse().faits[0]?.t ?? 0);
}

/** « s'entraîne avec Léa · avant : Marc », pour la carte de l'athlète ; rien s'il n'a jamais eu de coach. */
export function phraseCoachs() {
  const l = lesPeriodes().filter(p => p.coach && p.de <= Date.now()),
    en = l.filter(p => p.enCours),
    avant = l.filter(p => !p.enCours).at(-1);
  if (!l.length) return '';
  const noms = [...new Set(en.map(p => nomDe(p.coach)))].join(', ');
  return [
    noms ? C.sentraineAvec(noms) : C.sentraineSeul,
    avant && !en.some(p => p.coach === avant.coach) ? C.avant(nomDe(avant.coach)) : ''
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Le coach d'un jour, ou ''. @param {number} t */
export const coachLe = t => {
  const p = lesPeriodes().find(q => q.coach && q.de <= t && q.a > t);
  return p ? nomDe(p.coach) : '';
};

/** Les périodes avec un coach, pour la courbe du niveau. */
export const zonesCoachs = () =>
  lesPeriodes()
    .filter(p => p.coach)
    .map(p => ({ de: p.de, a: Math.min(p.a, Date.now()), lib: C.avecQui(nomDe(p.coach)) }));
