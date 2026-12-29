// Profil › Corps (1.12) : douleurs et blessures d'abord, puis ce qui est à surveiller et l'état. Les tests sont dans Progrès.

import { date, JOUR } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import { suitesEnCours } from '../../noyau/surveiller.js';
import { T } from '../../textes.js';
import { h } from '../commun/dom.js';
import { courbe } from '../commun/graphes.js';
import { affiche, mesDouleurs, mesEpisodes } from '../commun/mesdonnees.js';
import { resumeDoigts } from '../corps/doigtscommun.js';
import { carteDoigtsDurs } from '../corps/doigtsdurs.js';
import { pointsJour } from '../corps/etat.js';
import { zoneCote } from '../corps/jourcommun.js';
import { carteSurveiller } from '../plan/recos.js';
import { ecrans } from '../registre.js';
import { un } from './analyse.js';

const D = T.data;
const M = T.moi;
const S = T.stats;
const E_ = T.etat;

/** @param {HTMLElement} racine @param {{revenir: () => void}} nav @returns {Array<Node|false|null>} */
export function pageCorps(racine, nav) {
  const sante = () => ecrans.ecranSante(racine, nav.revenir),
    etatEcran = () => ecrans.ecranEtat(racine, nav.revenir);
  const forme = pointsJour('forme', 28),
    nuit = pointsJour('nuit', 28),
    heures = pointsJour('heures', 28),
    de = Date.now() - 28 * JOUR;
  const moy = (/** @type {Array<{v: number}>} */ p) => (p.length ? p.reduce((n, y) => n + y.v, 0) / p.length : 0);
  /** la seconde moitié contre la première */
  const sens = (/** @type {Array<{t: number, v: number}>} */ p) => {
    const m = de + 14 * JOUR,
      a = p.filter(y => y.t < m),
      b = p.filter(y => y.t >= m);
    return a.length < 3 || b.length < 3 ? '' : moy(b) - moy(a) > 0.3 ? D.unPeuPlus : moy(b) - moy(a) < -0.3 ? D.unPeuMoins : D.commeAvant;
  };
  const tuile = (
    /** @type {string} */ titre,
    /** @type {Array<{t: number, v: number}>} */ p,
    /** @type {string} */ classe,
    /** @type {string} */ mot
  ) =>
    h(
      'span.tuile-etat',
      h('b', titre),
      p.length > 1 ? courbe(p, { min: 1, max: 5, de, a: Date.now(), classe, haut: 60, aria: titre }) : h('span.sans-courbe'),
      h('span', mot)
    );
  const cours = suitesEnCours(mesDouleurs()),
    eps = mesEpisodes(),
    doigts = affiche('doigts') ? resumeDoigts() : null;
  const jm = (/** @type {number} */ t) => date(t, { day: 'numeric', month: 'long' }),
    hm = (/** @type {number} */ v) =>
      `${Math.floor(v)} h${Math.round((v % 1) * 60) ? ` ${String(Math.round((v % 1) * 60)).padStart(2, '0')}` : ''}`;
  return [
    h(
      'section.carte',
      { 'data-nom': 'carte-sante' },
      h('h2', D.maSante),
      ...cours.map(s => {
        const d = s.notes[s.notes.length - 1];
        return h(
          'button.ligne-signe',
          { on: { click: sante } },
          h('span.lib', h('b', zoneCote(d)), h('span.petit', D.depuisLe(jm(Number(lire(s.notes[0], 'heure', 0)))))),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        );
      }),
      ...eps.slice(0, 3).map(e => {
        const deb = Number(lire(e, 'debut', 0)),
          fin = Number(lire(e, 'fin', 0));
        return h(
          'button.ligne-signe',
          { on: { click: () => ecrans.ficheEpisode(racine, e.id, nav.revenir) } },
          h(
            'span.lib',
            h('b', String(lire(e, 'titre', ''))),
            h(
              'span.petit',
              fin ? D.finie(date(deb, { month: 'long' }), date(fin, { month: 'long', year: 'numeric' })) : D.depuisLe(jm(deb))
            )
          ),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        );
      }),
      h(
        'button.ligne-signe',
        { 'data-nom': 'toute-sante', on: { click: sante } },
        h(
          'span.lib',
          h('b', cours.length || eps.length ? D.touteMaSante : M.santeVide.replace('.', '')),
          h('span.petit', D.touteMaSanteAide)
        ),
        h('span.fleche', { 'aria-hidden': 'true' }, '›')
      ),
      doigts &&
        h(
          'button.ligne-signe',
          { 'data-nom': 'carte-doigts', on: { click: () => ecrans.ecranDoigts(racine, nav.revenir) } },
          h('span.lib', h('b', T.doigts.titre), h('span.petit', doigts.phrase)),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        )
    ),
    carteSurveiller(racine, nav.revenir, s => (s.sujet === 'douleur' ? sante() : etatEcran())),
    h(
      'button.carte.carte-sujet',
      { 'data-nom': 'carte-etat', on: { click: etatEcran } },
      h('span.ligne-titre-carte', h('b', D.monEtat), h('span.petit-lien', S.semaines(4), h('span.fleche', { 'aria-hidden': 'true' }, '›'))),
      forme.length || nuit.length
        ? h(
            'span.deux-tuiles',
            tuile(
              E_.forme,
              forme,
              'forme',
              forme.length ? T.jour.formes[/** @type {'3'} */ (String(Math.round(moy(forme))))].toLowerCase() : D.pasNote
            ),
            tuile(
              E_.nuit,
              nuit,
              'nuit',
              [heures.length ? hm(Math.round(moy(heures) * 6) / 6) : nuit.length ? D.surCinq(un(moy(nuit))) : D.pasNote, sens(nuit)]
                .filter(Boolean)
                .join(', ')
            )
          )
        : h('span', M.etatVide)
    ),
    carteDoigtsDurs(nav.revenir)
  ];
}
