// Les moments forts : ce que l'app a repéré, ce que l'athlète a marqué ou retiré.

import { momentsForts } from '../../mots/souvenirs.js';
import { date } from '../../noyau/dates.js';
import * as M from '../../noyau/memoire.js';
import { lire } from '../../noyau/modele.js';
import { ajouter, changer, monCarnet } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { h, message, panneau } from '../commun/dom.js';
import { mesEntrees, mesMesures, mesObjectifs, mesSeances, mesTests } from '../commun/mesdonnees.js';
import { ecrans } from '../registre.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('../../noyau/memoire.js').Moment} Moment */

const X = T.memoire;

// ---- Ce que la mémoire regarde, calculé une fois tant que rien ne change ----
/** @returns {import('../../noyau/memoire.js').Donnees} */
export function donnees() {
  const c = monCarnet();
  const miens = (/** @type {string} */ t) => coffre.liste(t).filter(e => e.carnet === c);
  return {
    seances: mesSeances(),
    passages: miens('passage'),
    mesures: mesMesures(),
    objectifs: mesObjectifs(),
    entrees: mesEntrees(),
    tests: mesTests(),
    moments: miens('moment'),
    trouver: coffre.trouver
  };
}

/** @type {{rev: number, carnet: string, v: any}} */
let garde = { rev: -1, carnet: '', v: null };

/** Moments forts et réussites de toute la carrière. À lire seulement quand toutes les années sont ouvertes. */
export function memoire() {
  if (garde.rev !== coffre.revision() || garde.carnet !== monCarnet()) {
    const d = donnees(),
      r = M.reussites(d);
    garde = {
      rev: coffre.revision(),
      carnet: monCarnet(),
      v: { ...momentsForts(d, r), reussites: r, seances: d.seances, entrees: d.entrees }
    };
  }
  return /** @type {{moments: Moment[], otes: Moment[], reussites: import('../../noyau/memoire.js').Reussite[], seances: Element[], entrees: Element[]}} */ (
    garde.v
  );
}

/** @param {string} cle */
const elMoment = cle => coffre.liste('moment').find(m => m.carnet === monCarnet() && lire(m, 'cle', '') === cle);

/** Un moment fort repéré par l'app, que l'athlète a retiré. @param {string} cle */
export const estRetire = cle => {
  const m = elMoment(cle);
  return Boolean(m && lire(m, 'ote', false));
};

/** Retirer un moment repéré par l'app, ou le remettre. @param {string} cle */
export async function basculerMoment(cle) {
  const m = elMoment(cle);
  if (m) await changer(m, { ote: !lire(m, 'ote', false) });
  else await ajouter('moment', { cle, ote: true });
}

/**
 * Une ligne de moment fort repéré par l'app : toucher ouvre ce qui l'explique, ★ le retire (Q381).
 * @param {HTMLElement} racine @param {Moment} m @param {() => void} apres @param {(id: string) => void} ouvrirSeance
 */
export function ligneMoment(racine, m, apres, ouvrirSeance) {
  const src = coffre.trouver(m.source);
  const ouvrir =
    m.sorte === 'objectif'
      ? () => ecrans.ficheObjectif(racine, m.source, apres)
      : m.sorte === 'test'
        ? () => ecrans.ecranCapacites(racine, apres, ouvrirSeance)
        : src?.type === 'seance'
          ? () => ecrans.seancePassee(racine, m.source, apres)
          : m.sorte === 'entree'
            ? () => ecrans.ficheEntree(racine, m.source, apres)
            : null;
  return h(
    'div.entree-fil.forte.moment',
    { 'data-moment': m.sorte },
    h(
      ouvrir ? 'button.zone-moment' : 'span.zone-moment',
      { on: ouvrir ? { click: ouvrir } : undefined },
      h('span.lettre-act.moment', { 'aria-hidden': 'true' }, '★'),
      h('span.corps-fil', h('b', m.titre), h('span.petit', X.parApp))
    ),
    h(
      'button.oter-moment',
      {
        'aria-label': X.retirer(m.titre),
        on: {
          click: async () => {
            await basculerMoment(m.cle);
            apres();
            message(X.retire, {
              annuler: async () => {
                await basculerMoment(m.cle);
                apres();
              }
            });
          }
        }
      },
      '★'
    )
  );
}

/** Les moments retirés, pour les remettre. @param {() => void} apres */
export function panneauRetires(apres) {
  panneau(X.retires(memoire().otes.length), fermer => [
    h('span.petit', X.retiresAide),
    h(
      'div.lignes',
      ...memoire().otes.map(m =>
        h(
          'button.ligne',
          {
            on: {
              click: async () => {
                fermer();
                await basculerMoment(m.cle);
                apres();
                message(X.remis);
              }
            }
          },
          h('span.lib', m.titre, h('span.petit', date(m.t, { day: 'numeric', month: 'long', year: 'numeric' }))),
          h('span.val', X.remettre)
        )
      )
    )
  ]);
}
