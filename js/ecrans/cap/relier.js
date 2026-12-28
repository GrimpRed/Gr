// Dire quels objectifs plus lointains un objectif sert.

import * as K from '../../noyau/cap.js';
import { lire } from '../../noyau/modele.js';
import { changer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { sousObjectif } from '../commun/activite.js';
import { h, message, panneau } from '../commun/dom.js';
import { mesObjectifs } from '../commun/mesdonnees.js';
import { titreDe } from './capcommun.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */

const K_ = T.cap;

// ---- Relier (Q236b : une carte, pas un arbre ; Q267.1 : appui long) ----
/** @param {Element} o @param {() => void} apres */
export function panneauRelier(o, apres) {
  const tous = mesObjectifs().filter(x => x.id !== o.id);
  panneau(K_.relier, fermer => {
    const zone = h('div.lignes');
    const dessiner = () => {
      const cur = coffre.trouver(o.id) ?? o;
      /** @type {string[]} */
      const sert = lire(cur, 'sert', []);
      zone.replaceChildren(
        ...tous.map(x => {
          const lie = sert.includes(x.id);
          const boucle = !lie && K.feraitBoucle(o.id, x.id, mesObjectifs());
          return h(
            'button.ligne',
            {
              role: 'switch',
              'aria-checked': String(lie),
              disabled: boucle,
              on: {
                click: async () => {
                  await changer(cur, { sert: lie ? sert.filter(i => i !== x.id) : [...sert, x.id] });
                  message(lie ? K_.delie : K_.relie);
                  dessiner();
                }
              }
            },
            h('span.lib', titreDe(x), h('span.petit', boucle ? K_.relierBoucle : sousObjectif(x))),
            h('span.interrupteur', { 'aria-hidden': 'true' })
          );
        })
      );
    };
    dessiner();
    return [
      h('p.petit', { style: 'margin:0' }, K_.relierAide(titreDe(o))),
      tous.length ? zone : h('p.aide', K_.rien),
      h(
        'button.btn',
        {
          on: {
            click: () => {
              fermer();
              apres();
            }
          }
        },
        T.fermer
      )
    ];
  });
}
