// Prévoir ou commencer une journée tests.

import { preparerSon } from '../../adaptateurs/son.js';
import { autoActive, CLE_AUTO, memeNom } from '../../noyau/capacites.js';
import { depuisIso, iso, minuit } from '../../noyau/dates.js';
import { etapesDe } from '../../noyau/plan.js';
import { ajouter, seanceEnCours } from '../../session.js';
import { T } from '../../textes.js';
import { h, message, panneau, picto, PICTOS } from '../commun/dom.js';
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

/**
 * Avant de commencer (1.12) : ce qui va se passer, puis maintenant ou un autre jour.
 * @param {() => void} apres
 * @param {(id: string) => void} ouvrirSeance
 */
export function avantTests(apres, ouvrirSeance) {
  const cles = testsDuJour(),
    l = cles.map(nomLigne),
    n = cles.filter(k => k !== CLE_AUTO).length;
  panneau(X.titre, fermer => [
    h('p', { style: 'margin:0;line-height:1.5' }, h('b', X.nTests(n)), X.guides(l.slice(0, n).join(', '), l.length > n)),
    h('p.petit', { style: 'margin:0' }, X.avantAide),
    h(
      'button.btn',
      {
        'data-nom': 'tests-plus-tard',
        on: {
          click: () => {
            fermer();
            prevoirTests(apres);
          }
        }
      },
      X.autreJour
    ),
    h(
      'button.btn.principal',
      {
        'data-nom': 'tests-maintenant',
        on: {
          click: async () => {
            fermer();
            const s = await nouvelleJourneeTests();
            ouvrirSeance(s.id);
          }
        }
      },
      picto(PICTOS.lancer, { taille: 17, plein: true, trait: 1.5 }),
      X.maintenant
    )
  ]);
}
