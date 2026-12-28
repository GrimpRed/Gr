// Choisir une ligne dans le topo.

import { lire } from '../../noyau/modele.js';
import { T } from '../../textes.js';
import { h, panneau } from '../commun/dom.js';
import { panneauLigne } from './editeurligne.js';
import { boutonLigne, lignesDuSite, nomDe, passagesParLigne, secteursDuSite, sorteDe } from './falaisecommun.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('./falaisecommun.js').Sorte} Sorte */

const F = T.falaise;

/**
 * Choisir une ligne du site (passage oublié d'une séance passée), ou l'ajouter.
 * @param {string} site
 * @param {Sorte} d
 * @param {(l: Element) => void} fini
 */
export function choisirLigne(site, d, fini) {
  const parLigne = passagesParLigne();
  const lignes = lignesDuSite(site).filter(l => sorteDe(l) === d);
  const sect = secteursDuSite(site);
  panneau(F.titreLigne[d], fermer => [
    ...[...sect, null]
      .map(s => ({ s, l: lignes.filter(l => (s ? lire(l, 'secteur', '') === s.id : !sect.some(x => x.id === lire(l, 'secteur', '')))) }))
      .filter(x => x.l.length)
      .flatMap(({ s, l }) => [
        (s || sect.length > 0) && h('span.etiquette', s ? nomDe(s) : F.sansSecteur),
        h(
          'div.lignes',
          ...l.map(x =>
            boutonLigne(x, parLigne.get(x.id) ?? [], () => {
              fermer();
              fini(x);
            })
          )
        )
      ]),
    h(
      'button.btn.ajout',
      {
        on: {
          click: () => {
            fermer();
            panneauLigne({ site, sorte: d, surPlace: true }, fini);
          }
        }
      },
      F.plusLigne[d]
    )
  ]);
}
