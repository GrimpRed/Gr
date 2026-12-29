// Profil › Mes coachs (Gᴿ 1.4, Q242, Q270, Q406 à Q409, toile page 27, Co1 à Co3) : les périodes, trois côte à côte, ce qui
// fausse la comparaison, et la fiche de chaque coach. Des faits, jamais un verdict. Le ressenti et « Ma note » restent
// dans l'app : ils n'entrent ni dans un fichier partagé, ni dans le bilan PDF.

import * as K from '../../noyau/coachs.js';
import { JOUR } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import { T } from '../../textes.js';
import { afficher, h } from '../commun/dom.js';
import { mesCoachs, mesCycles, touteLaCarriere } from '../commun/mesdonnees.js';
import { ecrans } from '../registre.js';
import { duAu, etat, lesPeriodes, moisAn, nomDe, nomPeriode, rond, teinteDe } from './coachcommun.js';
import { cartesComparaison } from './comparercoachs.js';
import { panneauPeriode } from './periodecoach.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('../../noyau/coachs.js').Periode} Periode */

const C = T.coachs;

/** Combien de coachs se voient d'abord. */
const DERNIERS = 3;

/** @param {HTMLElement} racine @param {() => void} retour */
export function ecranCoachs(racine, retour) {
  const ici = () => ecranCoachs(racine, retour);
  touteLaCarriere('[data-nom="coachs"]', ici);
  const l = lesPeriodes(),
    coachs = mesCoachs();
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-nom': 'coachs', 'data-ecran': 'coachs' },
      h(
        'header.entete',
        h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'),
        h('h1', C.titre),
        h('button.icone', { 'aria-label': C.nouvelle, 'data-nom': 'nouvelle-periode', on: { click: () => panneauPeriode({}, ici) } }, '+')
      ),
      h(
        'div.contenu',
        !l.length &&
          h(
            'section.vide',
            h('b', C.vide),
            h('span', C.videAide),
            h('button.btn.principal', { on: { click: () => panneauPeriode({}, ici) } }, C.ajouterPeriode)
          ),
        l.length > 0 && frise(l),
        listeCoachs(racine, coachs, l, ici),
        ...(l.length ? cartesComparaison(l, ici) : [])
      )
    )
  );
}

/**
 * « Mes coachs », sous la frise : les trois derniers, puis « Voir les autres ».
 * @param {HTMLElement} racine
 * @param {Element[]} coachs
 * @param {Periode[]} l
 * @param {() => void} ici
 */
function listeCoachs(racine, coachs, l, ici) {
  if (!coachs.length) return null;
  const tries = [...coachs].sort((a, b) => dernier(b.id, l) - dernier(a.id, l)),
    vus = etat.tous ? tries : tries.slice(0, DERNIERS);
  return h(
    'section.carte',
    { 'data-nom': 'mes-coachs' },
    h('h2', C.mesCoachs, coachs.length > DERNIERS && h('span.petit', String(coachs.length))),
    h(
      'div.lignes.lignes-plates',
      ...vus.map(c => {
        const ps = l.filter(p => p.coach === c.id),
          p = ps.at(-1),
          n = K.programmesDe(mesCycles(), c.id).length;
        return h(
          'button.ligne',
          { 'data-coach': String(lire(c, 'nom', '')), on: { click: () => ecrans.ficheCoach(racine, c.id, ici) } },
          rond(c.id),
          h(
            'span.lib',
            nomDe(c.id),
            h(
              'span.petit',
              [p ? (C.cadres[/** @type {'club'} */ (p.cadre)] ?? '') : '', p ? duAu(p) : C.aPreciser, n ? C.nProgrammes(n) : '']
                .filter(Boolean)
                .join(' · ')
            )
          ),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        );
      })
    ),
    tries.length > vus.length &&
      h(
        'button.btn',
        {
          'data-nom': 'autres-coachs',
          on: {
            click: () => {
              etat.tous = true;
              ici();
            }
          }
        },
        C.voirAutres(tries.length - vus.length)
      )
  );
}

/** @param {string} id @param {Periode[]} l */
const dernier = (id, l) => Math.max(0, ...l.filter(p => p.coach === id).map(p => p.a));

/** « Mes périodes » : à l'échelle du temps, une rangée de plus quand elles se chevauchent. @param {Periode[]} l */
function frise(l) {
  const de = Math.min(...l.map(p => p.de)),
    a = Math.max(...l.map(p => p.a)),
    large = a - de;
  const x = (/** @type {number} */ t) => ((t - de) / large) * 100;
  const rs = K.rangees(l).map(r =>
    h(
      'div.rangee-frise',
      ...r.map(p => {
        const w = Math.max(p.coach ? 4 : 1, x(p.a) - x(p.de)),
          nom = p.coach ? nomDe(p.coach) : C.sansCoach,
          tient = w > nom.length * 2.1 + 3;
        return h(
          'span',
          { class: teinteDe(p.coach), title: nom, style: `left:${Math.min(x(p.de), 96).toFixed(2)}%;width:calc(${w.toFixed(2)}% - 2px)` },
          tient && p.coach ? nom : ''
        );
      })
    )
  );
  const sortes = new Set(l.map(p => teinteDe(p.coach).split(' ')[0]));
  return h(
    'section.carte',
    { 'data-nom': 'frise' },
    h('h2', C.mesPeriodes),
    h('div.frise-coachs', { role: 'img', 'aria-label': l.map(p => `${nomPeriode(p)}, ${duAu(p)}`).join(' ; ') }, ...rs),
    h('div.axe-stat', { 'aria-hidden': 'true' }, h('span', moisAn(de)), h('span', a > Date.now() ? C.aujourdhui : moisAn(a - JOUR))),
    h(
      'div.legende-stat',
      .../** @type {const} */ (['maintenant', 'avant', 'sans'])
        .filter(k => sortes.has(k))
        .map(k => h('span', h('span.carre', { class: k }), C.quand[k]))
    )
  );
}
