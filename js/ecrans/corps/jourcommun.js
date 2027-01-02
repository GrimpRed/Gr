// Forme et nuit d'un jour : les lire, les noter, les montrer.

import { FORME } from '../../noyau/forme.js';
import { lire } from '../../noyau/modele.js';
import { ajouter, changer, monCarnet } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { h, panneau, picto, PICTOS } from '../commun/dom.js';
import { ICO } from '../commun/tuiles.js';
import { nomPrecis } from './zones.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */

const J = T.jour;

const SVG = 'http://www.w3.org/2000/svg';

/** Dessin de batterie (forme du jour). @param {number} remplissage */
export function batterie(remplissage) {
  const s = document.createElementNS(SVG, 'svg');
  s.setAttribute('width', '26');
  s.setAttribute('height', '14');
  s.setAttribute('viewBox', '0 0 26 14');
  s.setAttribute('aria-hidden', 'true');
  s.setAttribute('fill', 'none');
  s.innerHTML = `<rect x="1" y="1" width="21" height="12" rx="3" stroke="currentColor" stroke-width="1.8"/><rect x="23" y="4.5" width="2" height="5" rx="1" fill="currentColor"/><rect x="3.5" y="3.5" width="${Math.max(0, Math.min(17, Number(remplissage) || 0))}" height="7" rx="1.5" fill="currentColor"/>`;
  return s;
}

const deux = (/** @type {number} */ n) => String(n).padStart(2, '0');

/** La clé d'un jour, heure locale : AAAA-MM-JJ. @param {number} [t] */
export function cleDuJour(t = Date.now()) {
  const d = new Date(t);
  return `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`;
}

/** L'élément « jour » d'une date, s'il existe. @param {string} cle */
export function jourDe(cle) {
  return coffre
    .liste('jour')
    .filter(j => j.carnet === monCarnet() && lire(j, 'date', '') === cle)
    .sort((a, b) => a.id.localeCompare(b.id))[0];
}

/**
 * Note des valeurs de Mon jour (crée l'élément du jour au besoin).
 * @param {string} cle
 * @param {Record<string, unknown>} valeurs
 */
export async function noterJour(cle, valeurs) {
  const j = jourDe(cle);
  if (j) await changer(j, valeurs);
  else await ajouter('jour', { date: cle, ...valeurs });
}

/** Forme du jour (1 à 5), ou 0. @param {string} [cle] */
export function formeDu(cle = cleDuJour()) {
  const j = jourDe(cle);
  return j ? Number(lire(j, 'forme', 0)) : 0;
}

/** Rond de forme (batterie sur la couleur du niveau). @param {number} n */
export const rondForme = n => h('span.pastille-forme', { style: `background:${FORME[n - 1].fond}` }, batterie(FORME[n - 1].w));

/** Les 5 boutons de forme. @param {number} choisie @param {(n: number) => void} choisir */
export function boutonsForme(choisie, choisir) {
  return h(
    'div.boites.formes5',
    { role: 'radiogroup', 'aria-label': J.forme },
    ...FORME.map((f, i) =>
      h(
        'button.boite.forme',
        {
          role: 'radio',
          'aria-checked': String(choisie === i + 1),
          class: choisie === i + 1 ? 'choisi' : '',
          style: `background:${f.fond};border-color:${f.fond};color:#fff`,
          on: { click: () => choisir(choisie === i + 1 ? 0 : i + 1) }
        },
        batterie(f.w),
        h('span', J.formes[/** @type {'1'} */ (String(i + 1))])
      )
    )
  );
}

/** Panneau « Forme » d'un jour. @param {string} cle @param {() => void} apres */
export function panneauForme(cle, apres) {
  panneau(J.forme, fermer => [
    h('p.aide', J.formeAide),
    boutonsForme(formeDu(cle), async n => {
      await noterJour(cle, { forme: n || 0 });
      fermer();
      apres();
    })
  ]);
}

/** Premier jour des dernières règles notées → jour du cycle aujourd'hui (0 : rien de noté depuis 60 jours). */
export function debutDeCycle() {
  const l = coffre
    .liste('jour')
    .filter(j => j.carnet === monCarnet() && lire(j, 'regles', false))
    .map(j => String(lire(j, 'date', '')))
    .filter(d => d <= cleDuJour())
    .sort();
  if (!l.length) return 0;
  const t = (/** @type {string} */ d) => new Date(`${d}T12:00`).getTime();
  let i = l.length - 1;
  while (i > 0 && Math.round((t(l[i]) - t(l[i - 1])) / 86_400_000) <= 2) i--;
  const n = Math.round((t(cleDuJour()) - t(l[i])) / 86_400_000) + 1;
  return n <= 60 ? n : 0;
}

/**
 * Le signe de Mon jour dans le fil du Carnet (Q260) : nuit, forme, douleur en petits signes.
 * @param {string} cle
 * @param {Element[]} douleursDuJour
 */
export function signesDuJour(cle, douleursDuJour) {
  const j = jourDe(cle);
  const nuit = j ? Number(lire(j, 'nuit', 0)) : 0;
  const forme = j ? Number(lire(j, 'forme', 0)) : 0;
  const heures = j ? Number(lire(j, 'heures', 0)) : 0;
  const dmax = Math.max(0, ...douleursDuJour.map(d => Number(lire(d, 'intensite', 0))));
  if (!nuit && !heures && !forme && !douleursDuJour.length) return null;
  return h(
    'span.signes-jour',
    { 'aria-label': J.signes(nuit, forme, douleursDuJour.length) },
    heures || nuit
      ? h('span.signe', picto(PICTOS.lune, { taille: 15, trait: 2.2 }), heures ? `${String(heures).replace('.', ',')} h` : `${nuit}/5`)
      : null,
    forme ? h('span.signe', rondForme(forme), J.formes[/** @type {'1'} */ (String(forme))]) : null,
    douleursDuJour.length ? h('span.signe.douleur', picto(ICO.eclair, { taille: 13, plein: true, trait: 1.2 }), String(dmax)) : null
  );
}

/**
 * « Genou gauche », ou la zone seule : une douleur reprise de Grimpe n'a pas de côté (B24, 1.0.3),
 * et « les deux » ne se dit pas dans une liste.
 * @param {Element} d une douleur
 */
export const zoneCote = d => zoneDite(String(lire(d, 'zone', 'autre')), String(lire(d, 'cote', '')), String(lire(d, 'detail', '')));

/**
 * « droit », « droite », « droits » d'après la zone (1.15, RS62 ; les doigts, 1.16) ; vide sans côté, ou pour les deux.
 * @param {string} zone @param {string} c @param {string} [detail] un doigt précis
 */
export const coteDit = (zone, c, detail = '') => {
  const X = T.seance;
  if (c !== 'gauche' && c !== 'droite') return '';
  if (zone === 'doigts' && !detail) return X.doigtsCotes[c];
  return c === 'droite' && ['doigts', 'poignet', 'avantbras', 'coude', 'genou'].includes(zone) ? X.droit : X.cotes[c].toLowerCase();
};

/** @param {string} zone @param {string} cote @param {string} [detail] */
export const zoneDite = (zone, cote, detail = '') => [nomPrecis(zone, detail), coteDit(zone, cote, detail)].filter(Boolean).join(' ');
