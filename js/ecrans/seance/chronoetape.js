// ⏲ à côté d'une étape comptée en temps (1.12, CV6) : le minuteur s'ouvre déjà réglé ; il ne part pas seul et ne coche rien.

import { preparerSon } from '../../adaptateurs/son.js';
import { chronoDe } from '../../noyau/etapechrono.js';
import { T } from '../../textes.js';
import { h, picto, PICTOS } from '../commun/dom.js';
import { ecrans } from '../registre.js';
import { garder, S } from './intervalles.js';

/**
 * Le bouton d'une étape, ou null si sa durée n'est pas claire.
 * @param {string} etape
 * @param {string} act
 * @param {string} seance
 * @param {() => void} retour
 */
export function boutonChrono(etape, act, seance, retour) {
  const r = chronoDe(etape);
  if (!r) return null;
  const ouvrir = () => {
    preparerSon();
    // un minuteur en route n'est pas coupé
    if (!S.actif) {
      if (r.series > 1) Object.assign(S, { mode: 'intervalles', inter: { ...r, son: S.inter.son, nom: '' } });
      else Object.assign(S, { mode: 'minuteur', min: r.travail, nomMin: '' });
      garder();
    }
    ecrans.ecranMinuteur(/** @type {HTMLElement} */ (document.getElementById('app')), retour, { activite: act, seance });
  };
  return h(
    'button.btn.petit-btn.chrono-etape',
    { 'data-nom': 'chrono-etape', 'aria-label': T.seance.minuteurPour(etape), on: { click: ouvrir } },
    picto(PICTOS.minuteur, { taille: 18 })
  );
}
