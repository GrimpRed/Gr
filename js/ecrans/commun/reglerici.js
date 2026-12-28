// Régler un nombre là où il se lit (Gᴿ 1.9, règle générale, 27/12/2026) : des roues, la valeur de départ de l'app, et
// « Revenir à la valeur de l'app ». Les nombres, leurs bornes et leur départ sont dans noyau/reglages.js.

import { avecReglages, reglage, REGLAGES, reglagesDe } from '../../noyau/reglages.js';
import { ajouter, changer } from '../../session.js';
import { T } from '../../textes.js';
import { h, message, panneau } from './dom.js';
import { monProfil } from './mesdonnees.js';
import { nombres, roueEnLigne } from './roue.js';

/** @typedef {import('../../noyau/reglages.js').CleReglage} CleReglage */

const R = T.reglerIci;

/** Un réglage de l'athlète. @param {CleReglage} k */
export const monReglage = k => reglage(monProfil(), k);

/** Tous. */
export const mesReglages = () => reglagesDe(monProfil());

/** @param {Partial<Record<CleReglage, number>>} v */
export async function garderReglages(v) {
  const p = monProfil(),
    reglages = avecReglages(p, v);
  if (p) await changer(p, { reglages });
  else await ajouter('profil', { reglages });
}

/**
 * @param {string} titre
 * @param {string} aide
 * @param {CleReglage[]} cles
 * @param {() => void} apres
 */
export function panneauReglages(titre, aide, cles, apres) {
  /** @type {Partial<Record<CleReglage, number>>} */
  const v = Object.fromEntries(cles.map(k => [k, monReglage(k)]));
  panneau(titre, fermer => {
    const zone = h('div.zone-regle');
    const dessiner = () =>
      zone.replaceChildren(
        ...cles.flatMap(k => {
          const b = /** @type {import('../../noyau/reglages.js').Borne} */ (REGLAGES[k]),
            [nom, unite] = R.noms[k];
          return [
            h('span.etiquette', nom),
            roueEnLigne(
              nom,
              [{ valeurs: nombres(b.min, b.max, b.pas ?? 1, n => unite(n)), choix: v[k] }],
              ([n]) => {
                v[k] = Number(n);
              },
              { nom: `regler-${k}` }
            ),
            h('span.petit', R.depart(unite(b.d)))
          ];
        })
      );
    dessiner();
    return [
      h('p.petit', { style: 'margin:0;line-height:1.45' }, aide),
      zone,
      h(
        'button.btn',
        {
          'data-nom': 'valeurs-app',
          on: {
            click: () => {
              for (const k of cles) v[k] = REGLAGES[k].d;
              dessiner();
            }
          }
        },
        R.revenir
      ),
      h(
        'button.btn.principal',
        {
          'data-nom': 'garder-reglages',
          on: {
            click: async () => {
              await garderReglages(v);
              fermer();
              apres();
              message(R.garde);
            }
          }
        },
        T.enregistrer
      )
    ];
  });
}
