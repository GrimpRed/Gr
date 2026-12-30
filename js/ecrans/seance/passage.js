// « + Passage » hors séance (Q149, G3) : grimpe libre, extérieur, passage oublié. Un passage
// existe seul (D3) ; il rejoint la séance de ce jour-là s'il y en a une, sinon il reste seul.

import { joursEntre } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import { ajouter, monCarnet } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { h, message, panneau } from '../commun/dom.js';
import { nomDuBloc } from '../commun/tuile.js';
import { assurageDe, choixAssurage } from './assurage.js';
import { puceNouveau } from './nouveau.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */

const P = T.passage;

const jourIso = (/** @type {number} */ t) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/**
 * Les résultats qu'on peut noter (R23, Red, 24/12) : « sec » (repos sur la corde) n'existe qu'en voie.
 * @param {string} discipline @returns {Array<['ok'|'sec'|'echec', string, string]>}
 */
export const resultatsPour = discipline => [
  ['ok', '✓', T.seance.reussi],
  ...(discipline === 'voie' ? [/** @type {['sec', string, string]} */ (['sec', 'sec', T.seance.sec])] : []),
  ['echec', '✗', T.seance.echoue]
];

/**
 * La séance de ce jour-là (même salle d'abord), s'il y en a une.
 * @param {number} heure @param {string} salle @param {string} discipline
 */
export function seanceDuJour(heure, salle, discipline) {
  const ss = coffre.liste('seance').filter(s => s.carnet === monCarnet() && joursEntre(heure, Number(lire(s, 'debut', 0))) === 0);
  return ss.find(s => lire(s, 'salle', '') === salle && salle) ?? ss.find(s => lire(s, 'activite', '') === discipline) ?? null;
}

/**
 * Résultat et date d'un passage, puis enregistrement.
 * @param {{bloc?: Element, salle?: Element, discipline: string, cote?: string}} q @param {() => void} apres
 */
export function panneauResultat(q, apres) {
  let jour = jourIso(Date.now());
  const champ = /** @type {HTMLInputElement} */ (
    h('input.texte', {
      type: 'date',
      value: jour,
      max: jour,
      on: {
        change: (/** @type {Event} */ e) => {
          jour = /** @type {HTMLInputElement} */ (e.target).value || jourIso(Date.now());
        }
      }
    })
  );
  // 1.7.2 (AC20) : une voie de salle garde son assurage ; celui de la séance du jour, sinon le dernier dans ce lieu
  const voie = q.discipline === 'voie',
    zone = h('div');
  let choisi = '',
    neuf = false;
  const zoneNeuf = h('div');
  const dessinerNeuf = () =>
    zoneNeuf.replaceChildren(
      puceNouveau(neuf, q.discipline, () => {
        neuf = !neuf;
        dessinerNeuf();
      })
    );
  dessinerNeuf();
  const quand = () => {
    const [a, m, j] = jour.split('-').map(Number);
    return new Date(a, m - 1, j, 12).getTime();
  };
  const assurage = () =>
    choisi ||
    String(lire(/** @type {any} */ (seanceDuJour(quand(), q.salle?.id ?? '', 'voie') ?? { champs: {} }), 'assurage', '')) ||
    assurageDe(q.salle?.id ?? '', false, '');
  const dessiner = () => {
    if (voie)
      zone.replaceChildren(
        choixAssurage(assurage(), k => {
          choisi = k;
          dessiner();
        })
      );
  };
  dessiner();
  champ.addEventListener('change', dessiner);
  panneau(q.bloc ? nomDuBloc(q.bloc) : `${P.sansBloc} · ${q.cote ?? ''}`, fermer => [
    h('label.champ', P.quand, champ),
    voie && zone,
    // 1.14 (Q543)
    !q.bloc && zoneNeuf,
    h(
      'div.rangee',
      { style: 'flex-wrap:nowrap' },
      ...resultatsPour(q.discipline).map(([k, sym, lib]) =>
        h(
          'button.btn.resultat',
          {
            class: k === 'ok' ? 'ok' : k === 'echec' ? 'echec' : '',
            'aria-label': lib,
            on: {
              click: async () => {
                const auj = jourIso(Date.now()) === jour;
                const heure = auj ? Date.now() : quand();
                const salleId = q.salle?.id ?? '';
                const s = seanceDuJour(heure, salleId, q.discipline);
                /** @type {Record<string, unknown>} */
                const v = {
                  resultat: k,
                  heure,
                  discipline: q.discipline,
                  salle: salleId,
                  seance: s?.id ?? '',
                  ...(voie ? { assurage: assurage() } : {})
                };
                if (q.bloc) v.bloc = q.bloc.id;
                else {
                  v.cote = q.cote ?? '';
                  if (neuf && k === 'ok') v.nouveau = true;
                }
                await ajouter('passage', v);
                fermer();
                message(s ? P.ajouteSeance : P.ajouteSeul);
                apres();
              }
            }
          },
          sym
        )
      )
    ),
    h('p.petit', P.aide)
  ]);
}
