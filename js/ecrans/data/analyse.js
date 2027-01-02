// Les notes, les séances et les niveaux dans le temps, calculés une fois tant que le carnet ne change pas. Tous les écrans de
// chiffres partent d'ici.

import { COMMUNE } from '../../noyau/echelles.js';
import { lire } from '../../noyau/modele.js';
import { regleDe, surLesMurs } from '../../noyau/regleniveau.js';
import * as N from '../../noyau/stats.js';
import { chargeur } from '../../noyau/surveiller.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { h, panneau } from '../commun/dom.js';
import { horsCharge, mesReussites, mesSeances, minutesParEssai, monProfil } from '../commun/mesdonnees.js';

/** @typedef {import('../../noyau/stats.js').Chrono} Chrono */

/** Une décimale, à la française. @param {number} v */
export const un = v => String(Math.round(v * 10) / 10).replace('.', ',');

/**
 * Ma règle pour une discipline et un lieu (Q402 ; 1.9 : la falaise a la sienne).
 * @param {'bloc'|'voie'} d
 * @param {'salle'|'falaise'} [lieu]
 */
export const maRegle = (d, lieu) => regleDe(monProfil(), d, lieu);

/** Tout ce qui se calcule une fois pour toutes, tant que le coffre ne change pas. @type {{rev: number, x: any}} */
let garde = { rev: -1, x: null };

/**
 * Les notes, les séances et les niveaux dans le temps de tout ce qui est déchiffré.
 * @returns {{notes: import('../../noyau/stats.js').Note[], faits: import('../../noyau/stats.js').Fait[], chrono: (d: 'bloc'|'voie', lieu:
 * 'salle'|'falaise') => Chrono, murs: import('../../noyau/regleniveau.js').EnPlace[]}}
 */
export function analyse() {
  if (garde.rev === coffre.revision() && garde.x) return garde.x;
  const notes = N.noter(mesReussites(), coffre.trouver);
  const seances = mesSeances().filter(s => lire(s, 'fin', 0));
  const faits = N.faits(seances, chargeur(seances, mesReussites(), horsCharge(), minutesParEssai()));
  const murs = surLesMurs(coffre.liste('bloc'), coffre.trouver);
  /** @type {Map<string, Chrono>} */
  const m = new Map();
  const chrono = (/** @type {'bloc'|'voie'} */ d, /** @type {'salle'|'falaise'} */ lieu) => {
    const k = d + lieu;
    let c = m.get(k);
    if (!c) {
      c = N.chronologie(notes, d, lieu, maRegle(d, lieu), murs);
      m.set(k, c);
    }
    return c;
  };
  garde = { rev: coffre.revision(), x: { notes, faits, chrono, murs } };
  return garde.x;
}

/**
 * La cote que l'athlète tient en ce moment, ou null : de quoi ouvrir une séance, un compteur ou un cycle autour de son niveau.
 * @param {'bloc'|'voie'} d @param {'salle'|'falaise'} [lieu]
 */
export const maCote = (d, lieu = 'salle') => COMMUNE[d][N.rangTenu(analyse().chrono(d, lieu), Date.now())] ?? null;

/** Le bouton ⓘ d'une carte. @param {string} titre @param {Array<string|false|null>} texte */
export const info = (titre, texte) =>
  h(
    'button.info',
    {
      'aria-label': `${T.aide.commentCalcule} : ${titre}`,
      on: { click: () => panneau(titre, () => texte.filter(Boolean).map(x => h('p', { style: 'margin:0;line-height:1.5' }, String(x)))) }
    },
    'ⓘ'
  );
