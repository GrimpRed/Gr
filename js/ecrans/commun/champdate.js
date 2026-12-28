// Un champ de date (Gᴿ 1.5.3, R33, R34). Sur iPhone, chaque mois ou année qui change prévient déjà : redessiner la page à
// ce moment ferme le calendrier avant qu'on ait choisi le jour. Ici, la valeur se garde sans rien redessiner.
// « Réinitialiser » vide le champ : il reprend sa date de repos (aujourd'hui) si on en donne une.

import { depuisIso, iso } from '../../noyau/dates.js';
import { h } from './dom.js';

/**
 * @param {{valeur: number, aria: string, change: (t: number) => void, repos?: () => number, fini?: (el: HTMLInputElement) => void, nom?:
 * string}} o
 * change : à chaque changement (0 = pas de date), ne doit pas redessiner le champ ; repos : la date remise par « Réinitialiser » ; fini :
 * calendrier fermé
 */
export function champDate(o) {
  const el = /** @type {HTMLInputElement} */ (
    h('input.texte', {
      type: 'date',
      value: o.valeur ? iso(o.valeur) : '',
      'aria-label': o.aria,
      'data-nom': o.nom,
      on: {
        change: () => {
          if (!el.value && o.repos) el.value = iso(o.repos());
          o.change(el.value ? depuisIso(el.value) : 0);
        },
        blur: () => o.fini?.(el)
      }
    })
  );
  return el;
}
