// Noter la valeur d'un test (Gᴿ 1.9, PR3) : une valeur, ou un côté après l'autre, et le poids du jour si le test le demande.
// La même saisie sert dans Capacités, dans Cap et pendant une journée tests.

import { ecrire, lireValeur } from '../../noyau/capacites.js';
import { depuisIso, iso, minuit } from '../../noyau/dates.js';
import { poidsValable } from '../../noyau/mesures.js';
import { lire } from '../../noyau/modele.js';
import { ajouter, ensemble } from '../../session.js';
import { T } from '../../textes.js';
import { h, panneau } from '../commun/dom.js';
import { mesJours } from '../commun/mesdonnees.js';

/** @typedef {import('../../noyau/capacites.js').Test} Test */

const X = T.tests;

/**
 * Un champ de valeur ; en kg, « kilos en moins » se touche (le clavier de l'iPhone n'a pas de signe moins).
 * @param {string} lib
 * @param {string} unite
 */
export function champValeur(lib, unite) {
  let moins = false;
  const v = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'text', inputmode: 'decimal', maxlength: 8, 'aria-label': lib }));
  const sens =
    unite === 'kg'
      ? h(
          'div.segments',
          { role: 'group', 'aria-label': X.sensKilos },
          ...[false, true].map(m =>
            h(
              'button',
              {
                type: 'button',
                'aria-pressed': String(moins === m),
                on: {
                  click: (/** @type {Event} */ e) => {
                    moins = m;
                    for (const b of /** @type {HTMLElement} */ (sens).children)
                      b.setAttribute('aria-pressed', String(b === e.currentTarget));
                  }
                }
              },
              m ? X.enMoins : X.enPlus
            )
          )
        )
      : null;
  return {
    el: h('div.groupe.simple', h('label.champ', lib, v), sens),
    vide: () => !v.value.trim(),
    lire: () => {
      const n = lireValeur(v.value, unite);
      return n === null ? null : moins ? -Math.abs(n) : n;
    }
  };
}

/** Le poids noté aujourd'hui dans Mon jour, s'il y est : proposé, jamais repris d'un autre jour. */
export const poidsDuJour = () =>
  poidsValable(
    lire(mesJours().find(j => String(lire(j, 'date', '')) === iso(Date.now())) ?? /** @type {any} */ ({ champs: {} }), 'poids', 0)
  );

/** @param {number} depart */
export const champPoids = depart =>
  /** @type {HTMLInputElement} */ (
    h('input.texte', {
      type: 'text',
      inputmode: 'decimal',
      maxlength: 6,
      value: depart ? String(depart).replace('.', ',') : '',
      'aria-label': X.poids,
      'data-nom': 'poids-test'
    })
  );

/** @param {HTMLInputElement} el */
export const lirePoids = el => poidsValable(el.value.trim().replace(',', '.'));

/** @param {Test} t @param {string} titre @param {(n: string) => void} apres */
export function noterUneValeur(t, titre, apres) {
  panneau(titre, fermer => {
    const u = t.uniteSaisie,
      champs = t.cotes
        ? [
            { c: 'g', ...champValeur(`${T.seance.cotes.gauche}${u ? ` (${u})` : ''}`, u) },
            { c: 'd', ...champValeur(`${T.seance.cotes.droite}${u ? ` (${u})` : ''}`, u) }
          ]
        : [{ c: '', ...champValeur(X.valeur(u), u) }];
    const poids = t.relatif ? champPoids(poidsDuJour()) : null,
      d = /** @type {HTMLInputElement} */ (
        h('input.texte', { type: 'date', value: iso(Date.now()), max: iso(Date.now()), 'aria-label': T.cap.quand })
      ),
      err = h('p.erreur', { role: 'alert' });
    return [
      ...champs.map(x => x.el),
      poids && h('label.champ', X.poids, poids),
      poids && h('p.petit', { style: 'margin:0' }, X.poidsAide),
      h('label.champ', T.cap.quand, d),
      err,
      h(
        'button.btn.principal',
        {
          'data-nom': 'garder-valeur',
          on: {
            click: async () => {
              const l = champs.filter(x => !x.vide()).map(x => ({ c: x.c, n: x.lire() }));
              if (!l.length || l.some(x => x.n === null)) {
                err.textContent = X.valeurFausse;
                return;
              }
              const j = d.value ? depuisIso(d.value) : minuit(Date.now()),
                quand = j === minuit(Date.now()) ? Date.now() : j,
                corps = poids ? lirePoids(poids) : 0;
              if (poids && poids.value.trim() && !corps) {
                err.textContent = X.poidsFaux;
                return;
              }
              await ensemble(async () => {
                for (const x of l)
                  await ajouter('mesure', {
                    date: quand,
                    test: t.nom,
                    valeur: x.n,
                    unite: u,
                    ...(x.c ? { cote: x.c } : {}),
                    ...(corps ? { corps } : {})
                  });
              });
              fermer();
              apres(l.map(x => ecrire(Number(x.n), u)).join(' · '));
            }
          }
        },
        T.enregistrer
      )
    ];
  });
}
