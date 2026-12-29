// Progrès › Toutes mes stats (Gᴿ 1.4, Q401 à Q405, toile page 26, St1 à St4) : ce qui explique la grimpe, du général au détail.
// Chaque chiffre dit sa tendance, ou qu'il n'y a pas assez de données (D13). L'objectif reste dans Cap, le corps
// dans Santé et Capacités, l'historique dans le Carnet (D16).

import * as N from '../../noyau/stats.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { afficher, h } from '../commun/dom.js';
import { listeVoir } from '../commun/filtres.js';
import { affiche, touteLaCarriere } from '../commun/mesdonnees.js';
import { ecrans } from '../registre.js';
import { analyse } from './analyse.js';
import { cartePlan, cartesChiffres, carteSemaines, cartesGrimpe, dates, etat } from './cartesstats.js';
import { choisirPeriode, periode } from './periodestats.js';

/** @typedef {'bloc'|'voie'|'falaise'} Quoi */

const S = T.stats;

/** @param {HTMLElement} racine @param {() => void} retour */
export function ecranStats(racine, retour) {
  const ici = () => ecranStats(racine, retour);
  touteLaCarriere('[data-nom="stats"]', ici);
  const ouvre = !coffre.estToutOuvert();
  const x = analyse();
  const { de, a, nom } = periode();
  const choisir = (/** @type {string} */ k) => {
    if (k === 'choisir') {
      choisirPeriode(ici);
      return;
    }
    etat.sorte = /** @type {typeof etat.sorte} */ (k);
    etat.barre = -1;
    ici();
  };
  const cadre = (/** @type {Array<Node|false|null>} */ ...corps) =>
    afficher(
      racine,
      h(
        'section.ecran',
        { 'data-nom': 'stats', 'data-ecran': 'stats' },
        h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('h1', S.titre)),
        h(
          'div.contenu',
          listeVoir(
            'periode',
            /** @type {const} */ (['4s', '3m', '1a', 'tout', 'choisir']).map(k => ({ k, lib: T.data.voirPeriodes[k] })),
            etat.sorte,
            choisir,
            etat.sorte === 'choisir' ? nom || dates(de, a) : undefined
          ),
          ouvre && h('p.petit', { role: 'status', style: 'margin:0' }, S.ouverture),
          ...corps
        )
      )
    );
  if (!x.faits.length && !x.notes.length) {
    cadre(h('section.vide', h('span', S.vide)));
    return;
  }

  const pratique = quoiPratique(x);
  const quoi = /** @type {Quoi} */ (pratique.includes(/** @type {Quoi} */ (etat.quoi)) ? etat.quoi : principale(x, de, a, pratique));
  cadre(
    // Q417 (Red) : la réussite suit ce qu'on regarde plus bas
    ...cartesChiffres(x, de, a, quoi),
    carteSemaines(x, de, a, ici),
    cartePlan(x, de, a),
    pratique.length > 1 &&
      h(
        'div.segments.grands',
        { role: 'group', 'aria-label': S.discipline, 'data-nom': 'quoi' },
        ...pratique.map(k =>
          h(
            'button',
            {
              class: k,
              'aria-pressed': String(k === quoi),
              on: {
                click: () => {
                  etat.quoi = k;
                  ici();
                }
              }
            },
            S[k]
          )
        )
      ),
    pratique.length === 1 && h('h2.titre-quoi', S[pratique[0]]),
    ...(pratique.length ? cartesGrimpe(x, quoi, de, a, ici) : []),
    x.notes.length > 0 &&
      h(
        'section.carte',
        { 'data-nom': 'vers-niveau' },
        h(
          'button.ligne-signe',
          { on: { click: () => ecrans.ecranNiveau(racine, ici) } },
          h('span.lib', h('b', S.monNiveau), h('span.petit', T.data.versNiveauAide)),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        )
      )
  );
}

/**
 * Ce que l'athlète pratique, d'après tous ses essais.
 * @param {ReturnType<typeof analyse>} x
 * @returns {Quoi[]}
 */
const quoiPratique = x =>
  /** @type {Quoi[]} */ (['bloc', 'voie', 'falaise']).filter(k =>
    k === 'falaise' ? affiche('falaise') && x.notes.some(n => n.falaise) : x.notes.some(n => !n.falaise && n.d === k)
  );

/**
 * Ce qu'il a le plus essayé pendant la période.
 * @param {ReturnType<typeof analyse>} x
 * @param {number} de
 * @param {number} a
 * @param {Quoi[]} l
 * @returns {Quoi}
 */
function principale(x, de, a, l) {
  const n = (/** @type {Quoi} */ k) =>
    N.entre(x.notes, de, a).filter(y => !y.comp && (k === 'falaise' ? y.falaise : !y.falaise && y.d === k)).length;
  return [...l].sort((p, q) => n(q) - n(p))[0] ?? 'bloc';
}

// ---- La carte de Moi ----
