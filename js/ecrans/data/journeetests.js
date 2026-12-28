// Prévoir ou commencer une journée tests.

import { preparerSon } from '../../adaptateurs/son.js';
import { autoActive, CLE_AUTO, memeNom } from '../../noyau/capacites.js';
import { depuisIso, iso, minuit } from '../../noyau/dates.js';
import { etapesDe } from '../../noyau/plan.js';
import { ajouter, seanceEnCours } from '../../session.js';
import { T } from '../../textes.js';
import { h, message, panneau } from '../commun/dom.js';
import { elementsTests, mesTests } from '../commun/mesdonnees.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */

const X = T.tests;

/** Les tests cochés de la batterie (noms), l'auto-évaluation à la fin. */
export const testsDuJour = () => [
  ...mesTests()
    .filter(t => t.actif)
    .map(t => t.nom),
  ...(autoActive(elementsTests()) ? [CLE_AUTO] : [])
];

/** Nom d'une ligne de la batterie du jour. @param {string} n */
export const nomLigne = n => (n === CLE_AUTO ? X.auto : n);

/**
 * Commence une journée tests ; d'une séance prévue, elle reprend ses tests (ses étapes).
 * @param {Element} [prevue]
 */
export async function nouvelleJourneeTests(prevue) {
  // 1.7.1 (AC27, trouvé par le robot) : une seule séance ouverte à la fois ; on revient à celle qui court
  const ouverte = seanceEnCours();
  if (ouverte) {
    message(T.dejaEnCours);
    return ouverte;
  }
  const connus = mesTests();
  const prevus = prevue
    ? etapesDe(prevue)
        .map(e => (memeNom(e, X.auto) ? CLE_AUTO : (connus.find(t => memeNom(t.nom, e))?.nom ?? '')))
        .filter(Boolean)
    : [];
  preparerSon();
  return ajouter('seance', {
    activite: 'tests',
    salle: '',
    debut: Date.now(),
    pauses: [],
    bilanFait: false,
    tests: prevus.length ? prevus : testsDuJour(),
    essais: {},
    ...(prevue ? { prevue: prevue.id } : {})
  });
}

/** Prévoir une journée tests (P4) : un jour, et les tests de la batterie en étapes. @param {() => void} apres */
export function prevoirTests(apres) {
  panneau(X.titre, fermer => {
    const d = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'date', value: iso(minuit(Date.now())), 'aria-label': X.quand }));
    return [
      h('span.petit', X.prevueAide),
      h('label.champ', X.quand, d),
      h(
        'button.btn.principal',
        {
          on: {
            click: async () => {
              if (!d.value) return;
              await ajouter('prevue', {
                jour: depuisIso(d.value),
                activite: 'tests',
                source: 'moi',
                titre: X.titre,
                consigne: '',
                etapes: testsDuJour().map(nomLigne),
                planB: '',
                duree: 0,
                salle: ''
              });
              fermer();
              message(X.prevue);
              apres();
            }
          }
        },
        X.ajouter
      )
    ];
  });
}
