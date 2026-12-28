// Le suivi des suspensions en une phrase, et le bouton qui l'allume.

import * as N from '../../noyau/doigts.js';
import { ajouter, changer } from '../../session.js';
import { T } from '../../textes.js';
import { h, panneau } from '../commun/dom.js';
import { ceQueJaffiche, mesSuspensions, monProfil } from '../commun/mesdonnees.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */

const D = T.doigts;

/** « 20 mm · 5 × 10 s · −5 kg ». @param {Element} e */
export const phraseSuspension = e => {
  const r = N.reglageDe(e);
  return D.ligne(D.mm(r.prise), r.series, r.duree, r.poids ? D.kg(r.poids) : '');
};

/** Change ce qui est affiché, sans rien effacer. @param {Partial<Record<import('../../noyau/affichage.js').Partie, boolean>>} v */
export async function changerAffiche(v) {
  const profil = monProfil(),
    affiche = { ...ceQueJaffiche(), ...v };
  if (profil) await changer(profil, { affiche });
  else await ajouter('profil', { affiche });
}

/** L'avertissement, avant d'allumer. @param {() => void} apres */
export const allumerDoigts = apres =>
  panneau(D.avertTitre, fermer => [
    ...D.avert.map(t => h('p', { style: 'margin:0;line-height:1.5' }, t)),
    h(
      'div.rangee.deux',
      h('button.btn', { on: { click: fermer } }, D.laisser),
      h(
        'button.btn.principal',
        {
          'data-nom': 'allumer-doigts',
          on: {
            click: async () => {
              await changerAffiche({ doigts: true });
              fermer();
              apres();
            }
          }
        },
        D.allumer
      )
    )
  ]);

/** Ce que dit la carte de Moi. */
export function resumeDoigts() {
  const e = N.etatDoigts(mesSuspensions());
  return { mot: e.mot === 'surveiller' ? e.mot : '', phrase: D.carte(e.s, e.jours) };
}
