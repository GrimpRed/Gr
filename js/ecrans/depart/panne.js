// Quand le carnet ne s'ouvre pas ou ne se lit plus en entier (1.7.2, AC9, AC10) : le dire, et dire quoi faire.

import { T } from '../../textes.js';
import { afficher, h, panneau } from '../commun/dom.js';

/**
 * Le téléphone n'arrive pas à ouvrir la base : un écran qui explique, au lieu d'un écran vide.
 * @param {HTMLElement} racine
 * @param {unknown} e
 */
export function ecranPanne(racine, e) {
  window.dispatchEvent(new ErrorEvent('error', { error: e })); // notée dans l'Aide, comme les autres
  afficher(
    racine,
    h(
      'section.ecran.nuit',
      { 'data-ecran': 'panne' },
      h(
        'div.accueil-nuit',
        h('div.nom', T.app),
        h('h1', T.panne.titre),
        h('p.texte-panne', { role: 'status' }, T.panne.texte),
        h('p.texte-panne', T.panne.quoiFaire),
        h('span', { style: 'flex:1' }),
        h('button.btn.principal.large', { 'data-nom': 'reessayer', on: { click: () => location.reload() } }, T.panne.reessayer)
      )
    )
  );
}

/**
 * Des éléments mis de côté : ce que ça veut dire.
 * @param {number} n combien
 * @param {() => void} ouvrir choisir une sauvegarde
 */
export const panneauAbimes = (n, ouvrir) =>
  panneau(T.abimes.titre(n), fermer => [
    h('p', { style: 'margin:0;line-height:1.45' }, T.abimes.texte),
    h('p', { style: 'margin:0;line-height:1.45' }, T.abimes.quoiFaire),
    h(
      'button.btn.principal',
      {
        'data-nom': 'ouvrir-sauvegarde',
        on: {
          click: () => {
            fermer();
            ouvrir();
          }
        }
      },
      T.abimes.ouvrir
    )
  ]);
