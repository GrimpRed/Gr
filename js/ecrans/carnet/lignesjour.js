// Ce qui est écrit dans le Carnet entre deux dates, jour par jour, et comment chaque chose se montre. Le Journal et Ma journée s'en servent.

import { detailsSeance } from '../../mots/activites.js';
import { duree, hm, resume } from '../../noyau/calculs.js';
import { ecrire } from '../../noyau/capacites.js';
import { plusJours } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import { monCarnet } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { lettreAct } from '../commun/activite.js';
import { h, picto } from '../commun/dom.js';
import { activiteDe, mesEntrees, mesEpisodes, nomAct } from '../commun/mesdonnees.js';
import { ICO } from '../commun/tuiles.js';
import { detailCompetition, nomCompetition } from '../competition/compcommun.js';
import { zoneCote } from '../corps/jourcommun.js';
import { mesuresDe } from '../data/resultatstests.js';
import { ecrans } from '../registre.js';
import { passagesDe } from '../seance/passages.js';
import { ligneEntree } from './entrees.js';
import { estRetire, ligneMoment, memoire } from './moments.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('./etatcarnet.js').Filtre} Filtre */
/** Une étape d'un épisode de blessure. @typedef {{t: number, titre: string, quoi: string, id: string}} Etape */
/** @typedef {{revenir: () => void, ouvrirSeance: (id: string) => void}} Nav */
/**
 * Ce qu'il y a un jour : séances, douleurs hors séance, mesures, étapes d'épisode, journal de vie, moments forts.
 * @typedef {{ss: Element[], ds: Element[], ms: Element[], es: Etape[], vs: Element[], fs: import('../../noyau/memoire.js').Moment[]}} Jour
 */

const C = T.carnet;

/** Y a-t-il autre chose qu'une douleur ? @param {Jour} j */
export const aDesEntrees = j => Boolean(j.ss.length || j.ms.length || j.es.length || j.vs.length || j.fs.length);

/** Combien de lignes ; les valeurs de tests d'un jour font une ligne. @param {Jour} j */
export const nLignes = j => j.ss.length + j.ds.length + (j.ms.length ? 1 : 0) + j.es.length + j.vs.length + j.fs.length;

/** Une compétition finie est un moment fort, sauf si on l'a retirée ; une séance, si elle est marquée ★. @param {Element} s */
export const estForte = s =>
  String(lire(s, 'activite', '')) === 'competition'
    ? Boolean(lire(s, 'fin', 0)) && !estRetire(`competition:${s.id}`)
    : Boolean(lire(s, 'etoile', false));

/** « Planche 1:06 ». @param {Element} m */
const valeur = m => `${lire(m, 'test', '')} ${ecrire(Number(lire(m, 'valeur', 0)), String(lire(m, 'unite', '')))}`;
/** Une seule valeur se dit en entier ; plusieurs se comptent (1.15, RS62). @param {Element[]} ms */
const valeurs = ms => (ms.length === 1 ? valeur(ms[0]) : T.carnet.nValeurs(ms.length));

/**
 * Tout ce qui est écrit de `debut` à `fin` (exclue), lu une fois.
 * @param {number} debut
 * @param {number} fin
 */
export function ecritEntre(debut, fin) {
  const dans = (/** @type {number} */ t) => t >= debut && t < fin,
    miens = (/** @type {string} */ type, /** @type {string} */ quand) =>
      coffre.liste(type).filter(e => e.carnet === monCarnet() && dans(Number(lire(e, quand, 0))));
  // les moments repérés par l'app regardent toute la carrière : ils arrivent dès que toutes les années sont ouvertes
  const mem = coffre.estToutOuvert() ? memoire() : null,
    moments = (mem?.moments ?? []).filter(m => m.app && m.sorte !== 'competition' && dans(m.t)),
    seances = miens('seance', 'debut'),
    douleurs = miens('douleur', 'heure'),
    // 1.1 : valeurs de tests notées hors d'une journée de tests, et étapes des épisodes de blessure
    mesures = miens('mesure', 'date').filter(m => !lire(m, 'seance', '')),
    vie = mesEntrees().filter(e => dans(Number(lire(e, 'date', 0))));
  /** @type {Etape[]} */
  const etapes = mesEpisodes()
    .flatMap(e => {
      const de = (/** @type {number} */ t, /** @type {string} */ quoi) => ({ t, titre: String(lire(e, 'titre', '')), quoi, id: e.id });
      return [
        de(Number(lire(e, 'debut', 0)), T.sante.debut),
        .../** @type {Array<{date: number, sorte: 'avis'}>} */ (lire(e, 'lignes', [])).map(l => de(l.date, T.sante.sortes[l.sorte] ?? '')),
        de(Number(lire(e, 'fin', 0)), T.sante.fin)
      ];
    })
    .filter(e => dans(e.t));
  /** Un jour, et ce qu'un filtre en garde. @param {number} d0 minuit */
  const jour = d0 => {
    const d1 = plusJours(d0, 1), // 1.7.1 (AC4) : un jour peut durer 23 ou 25 h
      ici = (/** @type {number} */ t) => t >= d0 && t < d1,
      duJour = (/** @type {Element[]} */ l, /** @type {string} */ quand) => l.filter(e => ici(Number(lire(e, quand, 0))));
    const ss = duJour(seances, 'debut').sort((a, b) => Number(lire(b, 'debut', 0)) - Number(lire(a, 'debut', 0))),
      toutesDouleurs = duJour(douleurs, 'heure'),
      ds = toutesDouleurs.filter(d => !lire(d, 'seance', '')),
      ms = duJour(mesures, 'date'),
      es = etapes.filter(e => ici(e.t)),
      vs = duJour(vie, 'date'),
      fs = moments.filter(m => ici(m.t));
    const rien = { ss: [], ds: [], ms: [], es: [], vs: [], fs: [] };
    /** @type {Record<Filtre, () => Jour>} */
    const filtres = {
      tout: () => ({ ss, ds, ms, es, vs, fs }),
      etoile: () => ({ ...rien, ss: ss.filter(estForte), vs: vs.filter(e => lire(e, 'etoile', false)), fs }),
      seances: () => ({ ...rien, ss }),
      corps: () => ({ ...rien, ds, es }),
      tests: () => ({ ...rien, ss: ss.filter(s => String(lire(s, 'activite', '')) === 'tests'), ms }),
      vie: () => ({ ...rien, vs })
    };
    return { douleurs: toutesDouleurs, garder: (/** @type {Filtre} */ f) => filtres[f]() };
  };
  return { jour, retires: mem?.otes.length ?? 0 };
}

/**
 * Les entrées d'un jour, toutes en entier.
 * @param {HTMLElement} racine
 * @param {Nav} nav
 */
export function lignesDuJour(racine, nav) {
  const ouvrir = (/** @type {Element} */ s) => () => ecrans.seancePassee(racine, s.id, nav.revenir);

  /** @param {Element} s */
  const entreeSeance = s => {
    const act = String(lire(s, 'activite', 'bloc'));
    const comp = act === 'competition';
    const salle = coffre.trouver(String(lire(s, 'salle', '')));
    const r = resume(s, passagesDe(s.id), coffre.trouver);
    const titre = comp
      ? `${T.competition.titre} · ${nomCompetition(s)}`
      : [nomAct(act), salle ? String(lire(salle, 'nom', '')) : '', lire(s, 'fin', 0) ? hm(duree(s)) : C.enCours]
          .filter(Boolean)
          .join(' · ');
    const details = [
      comp ? detailCompetition(s) : '',
      lire(s, 'falaise', false) ? T.falaise.falaise.toLowerCase() : '',
      (act === 'bloc' || act === 'voie') && r.passages ? C.essais(r.passages, r.ok) : '',
      r.meilleure ? C.meilleure(r.meilleure.eq) : '',
      act === 'tests' ? valeurs(mesuresDe(s.id)) : '',
      ...detailsSeance(s, activiteDe(act)),
      lire(s, 'effort', 0) ? C.effort(Number(lire(s, 'effort', 0))) : ''
    ]
      .filter(Boolean)
      .join(' · ');
    const etoile = estForte(s);
    return h(
      'button.entree-fil',
      { class: etoile ? 'forte' : '', on: { click: ouvrir(s) } },
      lettreAct(act),
      h(
        'span.corps-fil',
        h('b', titre),
        details && h('span.petit', details),
        lire(s, 'fin', 0) && !lire(s, 'bilanFait', false) && h('span.petit.a-completer', C.bilanACompleter),
        lire(s, 'appris', '') && h('span.citation', `« ${String(lire(s, 'appris', ''))} »`)
      ),
      etoile && h('span.etoile', { 'aria-label': C.momentFort }, '★'),
      h('span.fleche', { 'aria-hidden': 'true' }, '›')
    );
  };
  /** @param {Element} d */
  const entreeDouleur = d =>
    h(
      'div.entree-fil.douleur',
      h('span.lettre-act.douleur', picto(ICO.eclair, { taille: 15, plein: true, trait: 1.2 })),
      h(
        'span.corps-fil',
        h('b', C.douleur(zoneCote(d), Number(lire(d, 'intensite', 0)))),
        h('span.petit', lire(d, 'suiviDe', '') ? C.encoreMal : lire(d, 'passee', false) ? C.passee : C.horsSeance)
      )
    );

  /** @param {Etape} e */
  const entreeEpisode = e =>
    h(
      'button.entree-fil',
      { on: { click: () => ecrans.ficheEpisode(racine, e.id, nav.revenir) } },
      h('span.lettre-act.douleur', '+'),
      h('span.corps-fil', h('b', C.episode(T.sante.episode, e.titre)), h('span.petit', e.quoi)),
      h('span.fleche', { 'aria-hidden': 'true' }, '›')
    );
  /** @param {Element[]} ms */
  const entreeMesures = ms =>
    h(
      'button.entree-fil',
      { on: { click: () => ecrans.ecranCapacites(racine, nav.revenir, nav.ouvrirSeance) } },
      h('span.lettre-act.tests', 'T'),
      h(
        'span.corps-fil',
        h('b', valeurs(ms)),
        ms.length > 1 && h('span.petit', ms.map(valeur).join(' · '))
      ),
      h('span.fleche', { 'aria-hidden': 'true' }, '›')
    );
  return {
    ouvrir,
    seances: (/** @type {Jour} */ j) => j.ss.map(entreeSeance),
    /** tout, sauf les séances */
    autres: (/** @type {Jour} */ j) => [
      ...j.fs.map(m => ligneMoment(racine, m, nav.revenir, nav.ouvrirSeance)),
      ...j.vs.map(e => ligneEntree(racine, e, nav.revenir)),
      ...j.ds.map(entreeDouleur),
      ...j.es.map(entreeEpisode),
      ...(j.ms.length ? [entreeMesures(j.ms)] : [])
    ]
  };
}
