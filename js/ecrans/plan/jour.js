// Un autre jour que celui d'aujourd'hui.

import { duree, hm, resume } from '../../noyau/calculs.js';
import { date, minuit, plusJours } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import * as PL from '../../noyau/plan.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { lettreAct, majuscule, P, rondSource, sourceDe, titrePrevue } from '../commun/activite.js';
import { h } from '../commun/dom.js';
import { mesPrevues, mesSeances, nomAct } from '../commun/mesdonnees.js';
import { detailCompetition, nomCompetition } from '../competition/compcommun.js';
import { ecrans } from '../registre.js';
import { passagesDe } from '../seance/passages.js';
import { etat } from './etatplan.js';
import { lignePrevue } from './ligneprevue.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('./etatplan.js').Nav} Nav */

/**
 * Les séances faites (ou en cours) et les prévues pas encore faites d'une période, dans l'ordre.
 * @param {number} de
 * @param {number} a
 */
export function entreesEntre(de, a) {
  const seances = mesSeances();
  const faites = seances
    .filter(s => {
      const t = Number(lire(s, 'debut', 0));
      return t >= de && t < a;
    })
    .map(s => ({ t: Number(lire(s, 'debut', 0)), seance: s, prevue: /** @type {Element|undefined} */ (undefined) }));
  const prevues = PL.prevuesEntre(mesPrevues(), de, a)
    .filter(p => !['faite', 'en-cours'].includes(PL.statut(p, seances)))
    .map(p => ({ t: Number(lire(p, 'jour', 0)) + 1, seance: /** @type {Element|undefined} */ (undefined), prevue: p }));
  return [...faites, ...prevues].sort((x, y) => minuit(x.t) - minuit(y.t) || (x.seance ? 0 : 1) - (y.seance ? 0 : 1) || x.t - y.t);
}

/**
 * Une ligne de séance faite ou en cours.
 * @param {HTMLElement} racine
 * @param {Nav} nav
 * @param {Element} s
 */
function ligneSeance(racine, nav, s) {
  const act = String(lire(s, 'activite', 'bloc'));
  const salle = coffre.trouver(String(lire(s, 'salle', '')));
  const r = resume(s, passagesDe(s.id), coffre.trouver);
  const fin = Number(lire(s, 'fin', 0));
  const prevue = coffre.trouver(String(lire(s, 'prevue', '')));
  const comp = act === 'competition'; // 1.3
  const titre = comp ? nomCompetition(s) : prevue ? titrePrevue(prevue) : '';
  const infos = [
    date(Number(lire(s, 'debut', 0)), { weekday: 'short', day: 'numeric' }),
    salle ? String(lire(salle, 'nom', '')) : '',
    comp ? detailCompetition(s) : hm(duree(s)),
    (act === 'bloc' || act === 'voie') && r.passages ? T.journal.nbPassages(r.passages, r.ok) : '',
    lire(s, 'effort', 0) ? P.effort(Number(lire(s, 'effort', 0))) : ''
  ].filter(Boolean);
  return h(
    'button.ligne-fil',
    { on: { click: () => (fin ? ecrans.seancePassee(racine, s.id, nav.revenir) : nav.ouvrirSeance(s.id)) } },
    lettreAct(act),
    h('span.corps-fil', h('b', titre || nomAct(act)), h('span.petit', infos.join(' · '))),
    prevue && sourceDe(prevue).coach && rondSource(prevue),
    h('span.etat-fil', { class: fin ? 'fait' : 'en-cours' }, fin ? (lire(s, 'bilanFait', false) ? P.fait : P.aCompleter) : P.enCours),
    h('span.fleche', { 'aria-hidden': 'true' }, '›')
  );
}

/** Un autre jour qu'aujourd'hui (W15). @param {HTMLElement} racine @param {Nav} nav */
export function pageJour(racine, nav) {
  const seances = mesSeances(),
    l = entreesEntre(etat.jour, plusJours(etat.jour, 1)),
    passe = etat.jour < minuit(Date.now());
  return [
    h(
      'section.carte',
      { 'data-nom': 'jour' },
      h('h2', { 'data-nom': 'jour-choisi' }, majuscule(date(etat.jour, { weekday: 'long', day: 'numeric', month: 'long' }))),
      l.length
        ? h(
            'div.lignes-semaine',
            ...l.map(e =>
              e.seance
                ? ligneSeance(racine, nav, e.seance)
                : lignePrevue(/** @type {Element} */ (e.prevue), seances, () =>
                    ecrans.fichePrevue(racine, /** @type {Element} */ (e.prevue).id, nav.revenir, nav.ouvrirSeance)
                  )
            )
          )
        : h('p.petit', { style: 'margin:0' }, P.jourVide),
      h(
        'button.btn.ajout',
        {
          'data-nom': 'prevoir-jour',
          on: {
            click: () =>
              passe ? ecrans.nouvelleSeancePassee(racine, nav.revenir, { jour: etat.jour }) : ecrans.editeurPrevue(racine, nav.revenir, { jour: etat.jour })
          }
        },
        passe ? P.ajouterPasse : P.prevoirJour
      )
    )
  ];
}
