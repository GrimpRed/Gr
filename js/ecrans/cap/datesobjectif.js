// Le début et l'échéance d'un objectif.

import { date, minuit } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import { changer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { champDate } from '../commun/champdate.js';
import { h, message, panneau } from '../commun/dom.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */

const K_ = T.cap;

/**
 * « Du … Au … » côte à côte (1.5.3, R34) : « Réinitialiser » remet aujourd'hui dans « Du » et vide « Au » (sans échéance).
 * @param {{debut: number, echeance: number}} v @param {() => void} apres
 */
export function deuxDates(v, apres) {
  const futur = h('div.rappel.meme-temps', { role: 'status', 'data-nom': 'debut-futur' }),
    faux = h('p.erreur', { role: 'status', 'data-nom': 'dates-fausses' });
  const dire = () => {
    futur.hidden = !(v.debut > minuit(Date.now()));
    futur.textContent = futur.hidden ? '' : K_.debutFutur(date(v.debut, { day: 'numeric', month: 'long', year: 'numeric' }));
    faux.hidden = !(v.echeance > 0 && v.echeance < v.debut);
    faux.textContent = faux.hidden ? '' : K_.datesFausses;
  };
  const du = champDate({
    valeur: v.debut,
    aria: K_.commence,
    nom: 'debut-objectif',
    repos: () => minuit(Date.now()),
    change: t => {
      v.debut = t;
      dire();
      apres();
    }
  });
  const au = champDate({
    valeur: v.echeance,
    aria: K_.echeance,
    nom: 'echeance',
    change: t => {
      v.echeance = t;
      dire();
      apres();
    }
  });
  dire();
  return h(
    'div',
    { style: 'display:flex;flex-direction:column;gap:8px' },
    h('div.rangee.deux-dates', h('label.champ', K_.du, du), h('label.champ', K_.au, au)),
    futur,
    faux,
    h('p.petit', { style: 'margin:0' }, K_.datesAide)
  );
}

/**
 * Corriger les dates d'un objectif sans ouvrir tout l'éditeur (1.5.3, R34).
 * @param {Element} o
 * @param {() => void} apres
 */
export function corrigerDates(o, apres) {
  const v = { debut: Number(lire(o, 'debut', 0)) || minuit(Date.now()), echeance: Number(lire(o, 'echeance', 0)) };
  panneau(K_.corrigerDates, fermer => [
    deuxDates(v, () => {}),
    h(
      'button.btn.principal',
      {
        'data-nom': 'enregistrer-dates',
        on: {
          click: async () => {
            if (v.echeance && v.echeance < v.debut) return;
            await changer(coffre.trouver(o.id) ?? o, { debut: v.debut, echeance: v.echeance });
            fermer();
            message(K_.enregistre);
            apres();
          }
        }
      },
      T.enregistrer
    )
  ]);
}
