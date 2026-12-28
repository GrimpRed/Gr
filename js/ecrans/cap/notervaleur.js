// Noter la valeur d'un test depuis Cap.

import { memeNom } from '../../noyau/capacites.js';
import { depuisIso, iso, minuit } from '../../noyau/dates.js';
import { ajouter } from '../../session.js';
import { T } from '../../textes.js';
import { h, message, panneau } from '../commun/dom.js';
import { mesTests } from '../commun/mesdonnees.js';
import { noterUneValeur } from '../data/saisirtest.js';

const K_ = T.cap;

/**
 * Noter une valeur d'un test (une mesure, donnée de santé, D3 modifiée).
 * @param {string} test
 * @param {string} unite
 * @param {() => void} apres
 */
export function noterValeur(test, unite, apres) {
  const connu = mesTests().find(x => memeNom(x.nom, test));
  if (connu) {
    noterUneValeur(connu, connu.nom, () => {
      message(K_.mesureNotee);
      apres();
    });
    return;
  }
  panneau(`${test}`, fermer => {
    const v = /** @type {HTMLInputElement} */ (
      h('input.texte', {
        type: 'text',
        inputmode: 'decimal',
        'aria-label': `${K_.valeur}${unite ? ` (${unite})` : ''}`,
        placeholder: unite
      })
    );
    const d = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'date', value: iso(Date.now()), 'aria-label': T.cap.quand }));
    const err = h('p.erreur', { role: 'alert' });
    return [
      h('label.champ', `${K_.valeur}${unite ? ` (${unite})` : ''}`, v),
      h('label.champ', K_.quand, d),
      err,
      h(
        'button.btn.principal',
        {
          on: {
            click: async () => {
              const n = Number(v.value.replace(',', '.'));
              if (!v.value.trim() || !Number.isFinite(n)) {
                err.textContent = K_.valeur;
                return;
              }
              await ajouter('mesure', { date: d.value ? depuisIso(d.value) : minuit(Date.now()), test, valeur: n, unite });
              fermer();
              message(K_.mesureNotee);
              apres();
            }
          }
        },
        T.enregistrer
      )
    ];
  });
}
