// « Mois par mois » (1.12, CV12), dans Douleurs et blessures : les douleurs, et dessous le temps d'entraînement des mêmes mois.
// L'athlète, ou son kiné, compare ; l'app ne conclut rien. La carte n'est pas là tant que deux mois n'ont pas une douleur.

import { date } from '../../noyau/dates.js';
import { douleursParMois } from '../../noyau/douleursmois.js';
import { T } from '../../textes.js';
import { majuscule } from '../commun/activite.js';
import { h } from '../commun/dom.js';
import { listeUn } from '../commun/filtres.js';
import { colonnes } from '../commun/graphes.js';
import { mesDouleurs, mesSeances } from '../commun/mesdonnees.js';

/** @typedef {import('../../noyau/douleursmois.js').Mois} Mois */

const X = T.douleursMois;

/** Hauteur des colonnes : deux graphiques tiennent l'un sous l'autre. */
const HAUT = 56;

/** Ce qu'on regarde, gardé tant que l'app tourne. */
const vue = { zone: '', mois: 0 };

const nomZone = (/** @type {string} */ z) => T.seance.zones[/** @type {'doigts'} */ (z)] ?? z;

/** @param {() => void} ici */
export function carteMoisParMois(ici) {
  const mois = douleursParMois(mesDouleurs(), mesSeances());
  if (!mois.length) return null;
  const zones = [...new Set(mois.flatMap(m => m.douleurs.map(d => d.zone)))];
  if (!zones.includes(vue.zone)) vue.zone = '';
  const siennes = (/** @type {Mois} */ m) => m.douleurs.filter(d => !vue.zone || d.zone === vue.zone),
    c = mois.find(m => m.de === vue.mois) ?? mois.filter(m => siennes(m).length).at(-1) ?? mois[mois.length - 1],
    nom = (/** @type {Mois} */ m) => date(m.de, { month: 'long', year: 'numeric' }),
    heures = (/** @type {Mois} */ m) => Math.round(m.temps / 3_600_000);
  /**
   * @param {string} classe
   * @param {(m: Mois) => number} combien
   * @param {(m: string, n: number) => string} dire
   */
  const graphe = (classe, combien, dire) =>
    colonnes(
      mois.map(m => {
        const n = combien(m);
        return {
          k: String(m.de),
          lib: date(m.de, { month: 'long' }).slice(0, 1).toUpperCase(),
          total: n ? String(n) : '',
          parts: /** @type {Array<[string, number]>} */ (n ? [[classe, n]] : []),
          aria: dire(nom(m), n)
        };
      }),
      String(c.de),
      k => {
        vue.mois = Number(k);
        ici();
      },
      HAUT
    );
  return h(
    'section.carte',
    { 'data-nom': 'douleurs-mois', style: 'gap:10px' },
    h('h2', X.titre),
    zones.length > 1 &&
      listeUn({
        nom: 'zone-mois',
        aria: X.zone,
        choix: [{ k: '', lib: X.toutes }, ...zones.map(z => ({ k: z, lib: nomZone(z) }))],
        choisi: vue.zone,
        choisir: k => {
          vue.zone = k;
          ici();
        }
      }),
    h('span.etiquette', X.douleurs),
    graphe('col-douleur', m => siennes(m).length, X.nDouleurs),
    h('span.etiquette', X.heures),
    graphe('col-temps', heures, X.nHeures),
    h(
      'div.detail-periode',
      h('b', majuscule(nom(c))),
      ...(siennes(c).length
        ? siennes(c).map(d =>
            h(
              'span',
              X.une(
                nomZone(d.zone) + (X.cotes[/** @type {'gauche'} */ (d.cote)] ?? ''),
                d.max,
                date(d.jour, { day: 'numeric', month: 'long' })
              )
            )
          )
        : [h('span', X.aucune)]),
      h('span.petit', X.resume(c.seances, heures(c)))
    )
  );
}
