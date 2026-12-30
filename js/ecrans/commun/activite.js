// Montrer une activité, une phase, une source ou un cycle de la même façon partout : couleur, initiale, pastille, bande des
// phases.

import { seul } from '../../noyau/memejour.js';
import * as AC from '../../noyau/activites.js';
import { date, jourMois } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { h, picto, PICTOS } from './dom.js';
import { activiteDe, activitesProposees, groupeDe, nomAct } from './mesdonnees.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */

export const P = T.plan;

export const C = T.cycle;

/** @param {string} t */
export const majuscule = t => t.slice(0, 1).toUpperCase() + t.slice(1);

/** La classe de couleur : celle de base, ou « perso » et sa couleur. @param {string} cle */
export function classeAct(cle) {
  cle = seul(cle);
  if (cle in T.seance.activites) return cle;
  const e = coffre.trouver(cle);
  return `perso c-${AC.couleurValide(e ? lire(e, 'couleur', '') : '')}`;
}

/** Sa couleur, pour un fond. @param {string} cle */
export const couleurAct = cle =>
  !cle
    ? ''
    : cle in T.seance.activites
      ? `var(--${cle})`
      : `var(--a-${AC.couleurValide(lire(coffre.trouver(cle) ?? /** @type {any} */ ({ champs: {} }), 'couleur', ''))})`;

/** Une ou deux lettres (deux quand la première est déjà prise). @param {string} cle */
export const initialeAct = cle => (cle === 'competition' ? '◆' : (activiteDe(cle)?.initiale ?? nomAct(cle).slice(0, 1)));

/** Le signe d'une activité dans un bouton : son pictogramme, ou son initiale si elle est à soi. @param {string} cle */
const signeAct = cle =>
  PICTOS[/** @type {'bloc'} */ (cle)]
    ? picto(PICTOS[/** @type {'bloc'} */ (cle)], { taille: 22 })
    : h('b.initiale-act', { 'aria-hidden': 'true' }, initialeAct(cle));

/**
 * Choisir une activité (Ac3) : même ordre partout, sur toute la largeur.
 * @param {string} choisie
 * @param {(cle: string) => void} choisir
 * @param {string} aria
 */
export function choixActivite(choisie, choisir, aria) {
  const l = activitesProposees([choisie]);
  // 1.5.1 (AU31)
  return h(
    'div.boites',
    {
      role: 'group',
      'aria-label': aria,
      'data-nom': 'activites',
      class: l.length > 6 ? 'compactes' : '',
      style: `grid-template-columns:repeat(${l.length <= 4 ? l.length : l.length > 6 ? 4 : 3},minmax(0,1fr))`
    },

    ...l.map(a =>
      h(
        'button.boite.activite',
        { class: classeAct(a.cle), 'aria-pressed': String(choisie === a.cle), on: { click: () => choisir(a.cle) } },
        signeAct(a.cle),
        h('span.nom-act', a.nom),
        choisie === a.cle && h('span.coche-act', { 'aria-hidden': 'true' }, '✓')
      )
    )
  );
}

/** Nom d'une phase. @param {string} p */
export const nomPhase = p => C.phases[/** @type {'base'} */ (p)] ?? '';

/** Le mot d'un chiffre (D13) : pastille « stable », « à surveiller »… @param {string} mot */
export const pastilleMot = mot => (mot ? h('span.mot', { class: mot }, T.mots[/** @type {'stable'} */ (mot)] ?? mot) : null);

/** « saison · 31 août 2027 », « un jour · sans date ». @param {Element} o */
export function sousObjectif(o) {
  const e = Number(lire(o, 'echeance', 0));
  return `${T.cap.horizonsCourt[groupeDe(o)]} · ${e ? date(e, { day: 'numeric', month: 'short', year: 'numeric' }) : T.cap.sansDate}`;
}

/**
 * La source d'un plan (cycle ou séance prévue) : « moi » ou un coach.
 * @param {Element} x
 * @returns {{coach: boolean, lettre: string, nom: string, court: string, long: string}}
 */
export function sourceDe(x) {
  if (String(lire(x, 'source', 'moi')) === 'coach') {
    const c = coffre.trouver(String(lire(x, 'coach', '')));
    const nom = c ? String(lire(c, 'nom', '')) : '';
    const n = nom || P.sansNomCoach;
    return { coach: true, lettre: (nom.trim()[0] ?? 'C').toUpperCase(), nom: n, court: P.source.coach(n), long: P.source.coachLong(n) };
  }
  return { coach: false, lettre: 'M', nom: '', court: P.source.moi, long: P.source.moi };
}

/** L'initiale ronde d'une source (Q254.2). @param {Element} x @param {boolean} [grand] */
export function rondSource(x, grand) {
  const s = sourceDe(x);
  return h(
    'span.rond-source',
    { class: [s.coach ? 'coach' : 'moi', grand ? 'grand' : ''].filter(Boolean).join(' '), title: s.long, 'aria-label': s.long },
    s.lettre
  );
}

/** Lettre ronde d'une activité. @param {string} act */
export const lettreAct = act => {
  const i = initialeAct(act);
  return h('span.lettre-act', { class: `${classeAct(act)}${i.length > 1 ? ' deux' : ''}`, 'aria-hidden': 'true' }, i);
};

/**
 * Les points d'un jour dans un calendrier (1.8) : trois au plus, « +n » à côté ; une compétition, plus large, vient d'abord.
 * @param {string[]} pts les classes : l'activité, puis « fait », « prevu » ou « saute »
 */
export function pointsJour(pts) {
  const comp = pts.filter(c => c.startsWith('competition')),
    l = [...comp, ...pts.filter(c => !c.startsWith('competition'))],
    place = comp.length ? 2 : 3;
  const vus = l.length > place ? place - 1 : place;
  return h(
    'span.points-jour',
    ...l.slice(0, vus).map(c => h('span', { class: c })),
    l.length > vus && h('b.points-plus', `+${l.length - vus}`)
  );
}

/** Un titre qui ne dit que la semaine et la phase. */
const REPETE = new RegExp(`^S\\d+\\s+(${Object.values(T.cycle.phases ?? {}).join('|')})$`);

/** Titre d'une séance prévue : son titre, sinon l'activité. @param {Element} p */
export const titrePrevue = p => {
  const titre = String(lire(p, 'titre', ''));
  // 1.11 (RS13) : « S7 Réalisation » répète la semaine et sa phase, déjà écrites à côté ; l'activité en dit plus
  // 1.14 (Q542) : « Séance créée », écrit par Grimpe, ne dit rien non plus
  return !titre || REPETE.test(titre) || titre.trim() === 'Séance créée' ? nomAct(String(lire(p, 'activite', 'bloc'))) : titre;
};

/**
 * Bande des phases d'un cycle (ardoise, 1.8) ; la semaine en cours encadrée.
 * @param {string[]} phases
 * @param {number} [actuelle]
 */
export function bandePhases(phases, actuelle = -1) {
  return h(
    'span.phases-bloc',
    { 'aria-hidden': 'true' },
    ...phases.map((p, i) =>
      h('span', { class: `${p} ${i === actuelle ? 'actuelle' : ''} ${actuelle >= 0 && i > actuelle ? 'avenir' : ''}` })
    )
  );
}

/** Nom d'un cycle (ou « Cycle du 4 janv. »). @param {Element} c */
export const nomCycle = c => String(lire(c, 'nom', '')).trim() || `${C.sansNom} · ${jourMois(Number(lire(c, 'debut', 0)))}`;
