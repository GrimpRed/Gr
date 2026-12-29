// Un cycle commencé et pas enregistré : une carte pour le reprendre ou le jeter, dans Ma journée et dans Plan › Cycles.

import { lire } from '../../noyau/modele.js';
import * as coffre from '../../stockage/coffre.js';
import { C, nomCycle, P } from '../commun/activite.js';
import { h, message } from '../commun/dom.js';
import { ecrans } from '../registre.js';

/**
 * 1.5.3 (R37) : un cycle commencé et pas enregistré ne se perd plus.
 * @param {HTMLElement} racine
 * @param {{revenir: () => void}} nav
 */
export function carteBrouillon(racine, nav) {
  const [id, x] = Object.entries(coffre.lesBrouillons()).sort((a, b) => b[1].date - a[1].date)[0] ?? [];
  if (id === undefined) return null;
  const cycle = id ? coffre.trouver(id) : undefined;
  if (id && (!cycle || lire(cycle, 'supprime', false))) {
    void coffre.garderBrouillon(id, null);
    return null;
  }
  return h(
    'section.carte.carte-brouillon',
    { 'data-nom': 'brouillon' },
    h('h2', cycle ? P.brouillonModifie : P.brouillon),
    h('span.petit', P.brouillonAide(String(x.b.nom || (cycle ? nomCycle(cycle) : C.sansNom)), x.etape + 1, C.etapes[x.etape])),
    h(
      'div.rangee',
      h(
        'button.btn',
        {
          'data-nom': 'jeter',
          on: {
            click: async () => {
              await coffre.garderBrouillon(id, null);
              nav.revenir();
              message(P.brouillonJete, {
                annuler: async () => {
                  await coffre.garderBrouillon(id, x);
                  nav.revenir();
                }
              });
            }
          }
        },
        P.jeter
      ),
      h(
        'button.btn.principal',
        {
          'data-nom': 'reprendre-brouillon',
          on: { click: () => ecrans.assistant(racine, nav.revenir, { ...(cycle ? { cycle } : {}), reprendre: true }) }
        },
        C.reprendre
      )
    )
  );
}
