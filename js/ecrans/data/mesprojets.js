// Progrès › « Mes projets » (1.12, CV8) : ceux que l'athlète a marqués, en salle et dehors ; en cours d'abord, les plus récents en
// tête. Trois, puis « Tous mes projets ».

import { date } from '../../noyau/dates.js';
import { priseConfondue } from '../../noyau/echelles.js';
import { lire } from '../../noyau/modele.js';
import { monCarnet } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { h, panneau } from '../commun/dom.js';
import { court, couleurDe, nomDuBloc } from '../commun/tuile.js';
import { nomLigne } from '../lieux/falaisecommun.js';
import { ecrans } from '../registre.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** Un projet : son bloc ou sa voie, ses essais, le dernier jour. @typedef {{b: Element, essais: number, quand: number, reussi: boolean}} Projet */

const D = T.data;

/** @returns {Projet[]} */
function mesProjets() {
  const miens = (/** @type {string} */ type) => coffre.liste(type).filter(e => e.carnet === monCarnet()),
    passages = miens('passage');
  return miens('projet')
    .filter(p => lire(p, 'actif', false))
    .flatMap(p => {
      const id = String(lire(p, 'bloc', '')),
        b = coffre.trouver(id),
        l = passages.filter(x => lire(x, 'bloc', '') === id);
      return b
        ? [
            {
              b,
              essais: l.length,
              quand: Math.max(0, ...l.map(x => Number(lire(x, 'heure', 0)))),
              reussi: l.some(x => lire(x, 'resultat') === 'ok')
            }
          ]
        : [];
    })
    .sort((x, y) => Number(x.reussi) - Number(y.reussi) || y.quand - x.quand);
}

/**
 * @param {HTMLElement} racine
 * @param {() => void} revenir
 * @param {Projet} p
 * @param {() => void} [avant]
 */
function ligneProjet(racine, revenir, p, avant = () => {}) {
  const dehors = p.b.type === 'ligne',
    c = couleurDe(p.b),
    lieu = coffre.trouver(String(lire(p.b, dehors ? 'site' : 'salle', ''))),
    cote = court(String(lire(p.b, 'niveau', '')));
  return h(
    'button.ligne',
    {
      'data-nom': 'un-projet',
      on: {
        click: () => {
          avant();
          (dehors ? ecrans.ficheLigne : ecrans.ficheBloc)(racine, p.b.id, revenir);
        }
      }
    },
    dehors
      ? h('span.mini.falaise', cote || '?')
      : h('span.mini', { class: priseConfondue(c.fond), style: `background:${c.fond};color:${c.encre}` }, cote),
    h(
      'span.lib',
      h('b', dehors ? nomLigne(p.b) : nomDuBloc(p.b)),
      h(
        'span.petit',
        [lieu ? String(lire(lieu, 'nom', '')) : '', p.quand ? date(p.quand, { day: 'numeric', month: 'short' }) : D.projetNeuf]
          .filter(Boolean)
          .join(' · ')
      )
    ),
    h('span.val', p.reussi ? D.projetReussi : T.projet.nEssais(p.essais, 0)),
    h('span.fleche', { 'aria-hidden': 'true' }, '›')
  );
}

/** @param {HTMLElement} racine @param {() => void} revenir */
export function carteMesProjets(racine, revenir) {
  const l = mesProjets();
  if (!l.length) return null;
  return h(
    'section.carte',
    { 'data-nom': 'mes-projets' },
    h('h2', D.projets),
    h('div.lignes.lignes-plates', ...l.slice(0, 3).map(p => ligneProjet(racine, revenir, p))),
    l.length > 3 &&
      h(
        'button.btn',
        {
          'data-nom': 'tous-projets',
          on: { click: () => panneau(D.tousProjets, fermer => [h('div.lignes', ...l.map(p => ligneProjet(racine, revenir, p, fermer)))]) }
        },
        D.tousProjetsN(l.length)
      )
  );
}
