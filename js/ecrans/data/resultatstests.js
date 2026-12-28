// Les résultats d'une journée tests.

import { ecrire } from '../../noyau/capacites.js';
import { lire } from '../../noyau/modele.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { h } from '../commun/dom.js';

const X = T.tests;

/** Les valeurs notées pendant une journée tests. @param {string} idSeance */
export const mesuresDe = idSeance => coffre.liste('mesure').filter(m => lire(m, 'seance', '') === idSeance);

/** Les résultats d'une journée tests (séance passée, bilan). @param {string} idSeance */
export function carteResultats(idSeance) {
  const l = mesuresDe(idSeance);
  return h(
    'section.carte',
    { 'data-nom': 'resultats', style: 'gap:6px' },
    h('h2', X.resultats),
    ...(l.length
      ? l.map(m =>
          h(
            'div.ligne-resultat',
            h(
              'span',
              [
                String(lire(m, 'test', '')),
                lire(m, 'cote', '') ? T.seance.cotes[String(lire(m, 'cote', '')) === 'g' ? 'gauche' : 'droite'].toLowerCase() : ''
              ]
                .filter(Boolean)
                .join(' · ')
            ),
            h('b', ecrire(Number(lire(m, 'valeur', 0)), String(lire(m, 'unite', ''))))
          )
        )
      : [h('span.petit', X.sansResultat)])
  );
}
