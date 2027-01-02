// Les feux verts, mis en avant (Gᴿ 1.17, R94) : un rond par feu dans la carte violette du cycle, leur liste juste dessous, une ligne
// dans la séance du jour, une petite carte les jours sans séance, et au bilan ceux que la séance a fait avancer.

import { jourMois } from '../../noyau/dates.js';
import * as FX from '../../noyau/feux.js';
import { lire } from '../../noyau/modele.js';
import { genreCycle } from '../../noyau/plan.js';
import { changer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { h } from '../commun/dom.js';
import { mesCycles, mesReussites } from '../commun/mesdonnees.js';
import { etat } from '../plan/etatplan.js';
import { ecrans } from '../registre.js';
import { duCycle, etatsFeux, texteFeu } from './feux.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('../../noyau/plan.js').Feu} Feu */
/** @typedef {ReturnType<typeof etatsFeux>} Feux */

const X = T.programme;

/** Au-delà, un nombre : les ronds ne tiendraient plus sur une ligne. */
const RONDS = 6;

/** Un rond par feu, les verts d'abord. @param {Feux} x @param {string} [classe] nuit, moyens ou petits */
const ronds = (x, classe = '') =>
  x.feux.length > RONDS
    ? h('b.nombre-feux', `${x.verts} / ${x.feux.length}`)
    : h(
        'span.ronds-feux',
        { class: classe, role: 'img', 'aria-label': X.feuxDits(x.verts, x.feux.length) },
        ...x.feux.map((_, i) => h('span.feu', { class: i < x.verts ? 'vert' : '' }, i < x.verts ? '✓' : ''))
      );

/** Ce qu'il reste, en une phrase. @param {Feux} x @param {boolean} avenir */
function phrase(x, avenir) {
  if (x.tenue) return x.verts === x.feux.length ? X.tousVertsPhrase : X.regleTenuePhrase;
  if (avenir) return X.aAllumer(x.feux.length);
  return X.encoreFeux(
    FX.manquePourRegle(
      x.feux,
      x.etats.map(e => e.atteint),
      x.regle
    ),
    Boolean(x.regle)
  );
}

/** La ligne de la carte violette du cycle ; elle descend à la liste. @param {Feux} x @param {boolean} avenir */
export const resumeFeux = (x, avenir) =>
  h(
    'button.resume-feux',
    {
      'data-nom': 'resume-feux',
      on: { click: () => document.querySelector('[data-nom="feux"]')?.scrollIntoView({ block: 'center' }) }
    },
    h('span.haut-feux', h('b', T.cycle.etapes[5]), ronds(x, 'nuit')),
    h('span', phrase(x, avenir))
  );

/** Un feu et son avancement. @param {Feu} f @param {Feux['etats'][number]} e @param {string} sous @param {(() => void)|null} [f2] s'il se coche */
function ligneFeu(f, e, sous, f2 = null) {
  const requis = e.requis ?? 0,
    fait = Math.min(e.fait ?? 0, requis);
  const dedans = [
    h('span.feu', { class: e.atteint ? 'vert' : '', 'aria-hidden': 'true' }, e.atteint ? '✓' : ''),
    h(
      'span.lib',
      h('span', texteFeu(f)),
      requis > 0 &&
        h(
          'span.barre-obj.epaisse',
          { class: e.atteint ? 'atteint' : '', 'aria-hidden': 'true' },
          h('span', { style: `width:${Math.round((fait / requis) * 100)}%` })
        ),
      sous && h('span.petit', sous)
    ),
    requis > 0 && h('b.compte-feu', `${fait} / ${requis}`)
  ];
  return f2
    ? h('button.ligne-feu', { role: 'switch', 'aria-checked': String(e.atteint), on: { click: f2 } }, ...dedans)
    : h('div.ligne-feu', { role: 'group' }, ...dedans);
}

/**
 * La liste, juste sous le cycle : ce qui manque d'abord, puis ce qui est déjà vert. La règle tenue propose de choisir la suite ;
 * l'athlète décide.
 * @param {HTMLElement} racine @param {Element} c @param {Feux} x @param {() => void} ici
 */
export function carteFeux(racine, c, x, ici) {
  const cy = duCycle(c),
    ps = mesReussites(),
    avecRegle = x.feux.length > 1 && Boolean(x.regle);
  const sous = (/** @type {Feu} */ f, /** @type {Feux['etats'][number]} */ e) => {
    const quand = e.atteint ? FX.allumeLe(f, ps, coffre.trouver, Date.now(), cy) : 0,
      reste = (e.requis ?? 0) - (e.fait ?? 0);
    return [
      f.type === 'texte' && (e.atteint ? X.coche : X.aCocher),
      quand > 0 && X.allumeLe(jourMois(quand)),
      !e.atteint && reste > 0 && X.encoreN(reste),
      !e.atteint && f.type === 'cote' && Boolean(f.taux) && reste <= 0 && X.encoreTaux(e.pct ?? 0, f.taux ?? 0),
      // douleur, test, objectif : où on en est
      !e.requis && f.type !== 'texte' && f.type !== 'objectif' && e.compte,
      avecRegle && f.obligatoire && X.obligatoire
    ]
      .filter(Boolean)
      .join(' · ');
  };
  const lignes = x.feux.map((f, i) => ({
    vert: x.etats[i].atteint,
    el: ligneFeu(
      f,
      x.etats[i],
      sous(f, x.etats[i]),
      f.type === 'texte'
        ? async () => {
            const n = x.feux.map((g, j) => (j === i && g.type === 'texte' ? { ...g, fait: !g.fait } : g));
            await changer(coffre.trouver(c.id) ?? c, { feux: n });
            ici();
          }
        : null
    )
  }));
  const reste = lignes.filter(l => !l.vert),
    verts = lignes.filter(l => l.vert);
  return h(
    'section.carte.deuxieme.carte-feux',
    { 'data-nom': 'feux' },
    h('div.ligne-titre-carte', h('b', T.cycle.etapes[5]), h('span.petit', T.plan.surN(x.verts, x.feux.length))),
    x.tenue &&
      genreCycle(c) === 'encours' &&
      h(
        'button.btn.principal',
        { 'data-nom': 'choisir-suite', on: { click: () => ecrans.ecranFinCycle(racine, c.id, ici) } },
        X.choisirSuite
      ),
    ...reste.map(l => l.el),
    verts.length > 0 && reste.length > 0 && h('span.petit.deja-verts', X.dejaVerts),
    ...verts.map(l => l.el)
  );
}

/** Le feu le plus proche, en quelques mots ; jamais un feu de douleur. @param {Feux} x */
function prochain(x) {
  if (x.tenue) return X.regleTenuePhrase;
  const i = FX.plusProche(x.feux, x.etats);
  if (i < 0) return X.feuxDits(x.verts, x.feux.length);
  const f = x.feux[i],
    e = x.etats[i],
    n = (e.requis ?? 0) - (e.fait ?? 0);
  return f.type === 'cote' && n > 0
    ? X.encoreGrimpes(n, f.discipline, f.cote)
    : f.type === 'seances' && n > 0
      ? X.encoreSeances(n)
      : texteFeu(f);
}

/** Ouvrir Plan sur ce cycle, à ses feux. @param {Element} c @param {() => void} programme */
const versFeux = (c, programme) => () => {
  Object.assign(etat, { page: 'cycles', cycle: c.id });
  programme();
  requestAnimationFrame(() => document.querySelector('[data-nom="feux"]')?.scrollIntoView({ block: 'center' }));
};

/** Dans la séance du jour : une ligne, à la place de « Sert à ». @param {Element|undefined} c @param {() => void} programme */
export function ligneFeuxDuJour(c, programme) {
  const x = c && etatsFeux(c);
  return c && x?.feux.length
    ? h(
        'button.feux-du-jour',
        { 'data-nom': 'feux-du-jour', on: { click: versFeux(c, programme) } },
        h('span.lib', h('b', X.feuxMot), ` · ${prochain(x)}`),
        ronds(x, 'nuit petits'),
        h('span.fleche', { 'aria-hidden': 'true' }, '›')
      )
    : null;
}

/** Les jours sans séance : une petite carte. @param {() => void} programme */
export function petiteCarteFeux(programme) {
  const c = FX.cycleDuJour(mesCycles(), Date.now());
  if (!c) return null;
  const x = etatsFeux(c);
  return h(
    'button.carte.carte-feux-jour',
    { 'data-nom': 'feux-jour', on: { click: versFeux(c, programme) } },
    h('span.haut-feux', h('b', T.cycle.etapes[5]), ronds(x, 'moyens'), h('span.fleche', { 'aria-hidden': 'true' }, '›')),
    h('span', x.tenue ? '' : X.plusProche, prochain(x))
  );
}

/** Au bilan : seulement les feux que la séance a fait avancer. @param {Element} seance */
export function feuxDeLaSeance(seance) {
  const prevue = coffre.trouver(String(lire(seance, 'prevue', ''))),
    c = (prevue && coffre.trouver(String(lire(prevue, 'cycle', '')))) ?? FX.cycleDuJour(mesCycles(), Number(lire(seance, 'debut', 0)));
  if (!c || lire(c, 'supprime', false)) return null;
  const x = etatsFeux(c),
    l = FX.avances(seance, x.feux, mesReussites(), coffre.trouver, duCycle(c));
  return (
    l.length > 0 &&
    h(
      'section.carte.carte-feux',
      { 'data-nom': 'feux-seance' },
      h('div.ligne-titre-carte', h('b', T.cycle.etapes[5]), ronds(x, 'moyens')),
      ...l.map(({ i, avant, apres }) => {
        const n = (apres.fait ?? 0) - (avant.fait ?? 0),
          reste = (apres.requis ?? 0) - (apres.fait ?? 0);
        return ligneFeu(
          x.feux[i],
          apres,
          [n > 0 && X.dePlus(n), apres.atteint && !avant.atteint ? X.vientDeSAllumer : reste > 0 && X.encoreN(reste)]
            .filter(Boolean)
            .join(' · ')
        );
      })
    )
  );
}
