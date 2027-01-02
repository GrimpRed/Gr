// Carnet › Journal : tout ce qui est fait et vécu. Sans jour choisi, une liste continue, mois par mois, une ligne par chose (1.12) ;
// un jour touché se lit en entier. Le calendrier, le filtre et la période au-dessus ; seulement le passé.

import { duree, hm, resume } from '../../noyau/calculs.js';
import { date, lundi, moisAnnee, plusJours } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import { monCarnet } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { lettreAct, majuscule } from '../commun/activite.js';
import { h, picto, PICTOS } from '../commun/dom.js';
import { barreFiltres, rienQue } from '../commun/filtres.js';
import { affiche, nomAct, touteLaCarriere } from '../commun/mesdonnees.js';
import { nomCompetition } from '../competition/compcommun.js';
import { cleDuJour, jourDe, signesDuJour } from '../corps/jourcommun.js';
import { ecrans } from '../registre.js';
import { passagesDe } from '../seance/passages.js';
import { EFFORT, encreEffort } from '../seance/piecesbilan.js';
import { calendrier, panneauJour } from './calendriercarnet.js';
import { vue } from './etatcarnet.js';
import { aDesEntrees, ecritEntre, estForte, lignesDuJour, nLignes } from './lignesjour.js';
import { panneauRetires } from './moments.js';
import { bornes, cartePeriode, decalageDe, listePeriode } from './periode.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('./etatcarnet.js').Filtre} Filtre */
/** @typedef {import('./lignesjour.js').Jour} Jour */
/** @typedef {import('./lignesjour.js').Nav} Nav */
/** Un jour montré : ce que le filtre en garde, et de quoi écrire sa nuit et sa forme. @typedef {{d0: number, j: Jour, douleurs: Element[]}} JourMontre */
/** Une ligne de la liste. @typedef {{d0: number, el: HTMLElement, seance?: Element}} Ligne */

const C = T.carnet;

/** @type {Filtre[]} */
const FILTRES = ['tout', 'etoile', 'seances', 'corps', 'tests', 'vie'];

/** Nuit, forme ou douleur notées ce jour-là. @param {JourMontre} x */
const aDesSignes = x => {
  const j = jourDe(cleDuJour(x.d0));
  return Boolean(x.douleurs.length || (j && (Number(lire(j, 'nuit', 0)) > 0 || Number(lire(j, 'forme', 0)) > 0)));
};

/** L'effort en couleur, du froid au chaud (1.17, N39) ; le chiffre le dit aussi sans la couleur. @param {number} n */
const caseEffort = n =>
  h(
    'b.case-effort',
    { 'aria-label': T.bilan.effortN(n), role: 'img', style: `background:${EFFORT[n - 1]};color:${encreEffort(n)}` },
    String(n)
  );

/** La légende, une fois, au-dessus de la liste. */
const legendeEffort = () =>
  h(
    'div.legende-effort',
    { 'data-nom': 'legende-effort' },
    h('b', C.effortCourt),
    ...[1, 3, 5, 7, 9].map(caseEffort),
    h('span', C.effortLegende)
  );

/** Le temps des séances finies. @param {Element[]} l */
const temps = l => T.dureeTexte(Math.round(l.reduce((n, s) => n + (lire(s, 'fin', 0) ? duree(s) : 0), 0) / 60_000));

/**
 * Un jour touché, en entier.
 * @param {HTMLElement} racine
 * @param {Nav} nav
 * @param {JourMontre} x
 */
function jourEntier(racine, nav, { d0, j, douleurs }) {
  const cle = cleDuJour(d0),
    lignes = lignesDuJour(racine, nav);
  return h(
    'section.jour-fil',
    { 'data-jour': cle },
    h(
      'button.tete-jour',
      { 'aria-label': C.monJourDe(date(d0, { weekday: 'long', day: 'numeric' })), on: { click: () => panneauJour(cle, nav.revenir) } },
      h(
        'b',
        date(d0, { weekday: 'long', day: 'numeric', ...(vue.ouvert || vue.decalage ? { month: 'long' } : {}) }),
        cleDuJour() === cle ? ` · ${C.aujourdhui}` : ''
      ),
      signesDuJour(cle, douleurs) ?? h('span.petit', C.noter)
    ),
    nLignes(j) ? null : h('span.petit.rien-fil', C.rien),
    ...lignes.seances(j),
    ...lignes.autres(j)
  );
}

/**
 * Les lignes brèves d'un jour : une par chose. Une séance dit son lieu, son plus dur et sa durée ; le reste, son titre.
 * @param {HTMLElement} racine
 * @param {Nav} nav
 * @param {JourMontre} x
 * @returns {Ligne[]}
 */
function lignesBreves(racine, nav, { d0, j, douleurs }) {
  const lignes = lignesDuJour(racine, nav);
  const voirLeJour = () => {
    Object.assign(vue, { jour: d0, decalage: decalageDe(d0) });
    nav.revenir();
  };
  /**
   * @param {Node} signe
   * @param {Node|string} titre
   * @param {() => void} ouvrir
   * @param {Node|null} [droite]
   * @param {string} [plus]
   */
  const ligne = (signe, titre, ouvrir, droite = null, plus = '') =>
    h(
      'button.ligne-breve',
      { 'data-jour': cleDuJour(d0), on: { click: ouvrir } },
      signe,
      h('span.quand-bref', date(d0, { weekday: 'short', day: 'numeric' })),
      h('span.lib', titre, plus && h('span', { 'aria-hidden': 'true' }, ` ${plus}`)),
      droite
    );
  const point = () => h('span.lettre-act.vie', '·');
  if (!nLignes(j)) return [{ d0, el: ligne(point(), signesDuJour(cleDuJour(d0), douleurs) ?? C.rien, voirLeJour) }];
  /** @type {Ligne[]} */
  const seances = j.ss.map(s => {
    const act = String(lire(s, 'activite', 'bloc')),
      salle = coffre.trouver(String(lire(s, 'salle', ''))),
      dur = resume(s, passagesDe(s.id), coffre.trouver).meilleure?.eq,
      titre = act === 'competition' ? nomCompetition(s) : salle ? String(lire(salle, 'nom', '')) : nomAct(act),
      fin = lire(s, 'fin', 0) ? hm(duree(s)) : C.enCours,
      effort = Number(lire(s, 'effort', 0));
    return {
      d0,
      seance: s,
      el: ligne(
        lettreAct(act),
        titre,
        lignes.ouvrir(s),
        h('span.droite-bref', dur && h('b', dur), dur ? ` · ${fin}` : fin, h('span.place-effort', effort > 0 && caseEffort(effort))),
        estForte(s) ? '★' : ''
      )
    };
  });
  return [
    ...seances,
    // toucher une ligne ouvre sa fiche ; sans fiche, son jour (« Retirer » ne se touche que là)
    ...lignes.autres(j).map(el => {
      const ouvre = /** @type {HTMLElement|null} */ (el.matches('button') ? el : el.querySelector('button:not(.oter-moment)')),
        breve = ligne(el.querySelector('.lettre-act, .signe-fil, .rond-moment') ?? point(), el.querySelector('b')?.textContent ?? '', () =>
          ouvre ? ouvre.click() : voirLeJour()
        );
      Object.assign(breve.dataset, el.dataset);
      return { d0, el: breve };
    })
  ];
}

/**
 * Une carte : son titre, le nombre de séances et le temps, puis ses lignes ; un trait plus épais sépare les semaines.
 * @param {string} titre
 * @param {Ligne[]} l
 */
function carteBreve(titre, l) {
  const seances = l.flatMap(x => x.seance ?? []);
  l.forEach((x, i) => {
    if (i && lundi(x.d0) !== lundi(l[i - 1].d0)) x.el.classList.add('autre-semaine');
  });
  return h(
    'section.carte.mois-bref',
    { 'data-nom': 'mois-bref' },
    h('h2', titre, seances.length > 0 && h('span.petit', C.resume(seances.length, temps(seances)))),
    ...l.map(x => x.el)
  );
}

/** « 21 au 27 décembre », « 28 décembre au 3 janvier ». @param {number} l lundi */
function titreSemaine(l) {
  const f = plusJours(l, 6),
    meme = new Date(l).getMonth() === new Date(f).getMonth();
  return T.plan.duAu(date(l, meme ? { day: 'numeric' } : { day: 'numeric', month: 'long' }), date(f, { day: 'numeric', month: 'long' }));
}

/**
 * La liste continue : une carte par mois, ou une seule pour une semaine.
 * @param {HTMLElement} racine
 * @param {Nav} nav
 * @param {JourMontre[]} jours
 * @param {number} debut
 */
function listeContinue(racine, nav, jours, debut) {
  const lignes = jours.flatMap(x => lignesBreves(racine, nav, x));
  if (vue.periode === 'semaine') return lignes.length ? [carteBreve(titreSemaine(vue.sem), lignes)] : [];
  /** @type {Map<string, Ligne[]>} */
  const parMois = new Map();
  for (const x of lignes) {
    const k = moisAnnee(x.d0);
    parMois.set(k, [...(parMois.get(k) ?? []), x]);
  }
  const avant = coffre.liste('seance').some(s => s.carnet === monCarnet() && Number(lire(s, 'debut', 0)) < debut);
  return [
    ...(lignes.some(x => x.seance && Number(lire(x.seance, 'effort', 0)) > 0) ? [legendeEffort()] : []),
    ...[...parMois].map(([k, l]) => carteBreve(majuscule(k), l)),
    ...(vue.periode === 'recent' && avant
      ? [
          h(
            'button.btn',
            {
              'data-nom': 'plus-ancien',
              on: {
                click: () => {
                  vue.nMois += 2;
                  nav.revenir();
                }
              }
            },
            C.voirAvant(date(debut, { month: 'long' }))
          )
        ]
      : [])
  ];
}

/** Rien à montrer. @returns {HTMLElement} */
const vide = () =>
  vue.jour
    ? h(
        'section.carte.jour-vide-carnet',
        { 'data-nom': 'jour-vide' },
        h('b', majuscule(date(vue.jour, { weekday: 'long', day: 'numeric', month: 'long' }))),
        h('span', C.rienCeJour)
      )
    : h(
        'div.vide',
        picto(PICTOS.carnet, { taille: 28 }),
        h('strong', C.videPeriode),
        h('span', vue.filtre === 'etoile' ? C.videEtoiles : C.vide)
      );

/**
 * La page, sous le bandeau.
 * @param {HTMLElement} racine
 * @param {Nav} nav
 * @param {() => void} ajouter le « + » du bandeau
 */
export function pageJournal(racine, nav, ajouter) {
  const maintenant = Date.now(),
    { cal0, cal1, semaines, debut, fin } = bornes(maintenant);
  // Q246 : une année qui n'est pas encore ouverte se déchiffre à la demande
  const annees = [...new Set([debut, cal0, cal1 - 1].map(t => new Date(t).getFullYear()))];
  if (annees.some(a => !coffre.anneeOuverte(a))) {
    const attente = h('p.aide', { role: 'status' }, T.attente);
    // 1.7.2 (AC23)
    Promise.all(annees.map(a => coffre.ouvrirAnnee(a)))
      .then(() => {
        if (attente.isConnected) nav.revenir();
      })
      .catch(() => {});
    return [attente];
  }
  touteLaCarriere('.ecran[data-onglet="carnet"]', nav.revenir);
  if (vue.filtre === 'vie' && !affiche('journal')) vue.filtre = 'tout';
  const ecrit = ecritEntre(debut, fin);
  /** @type {Record<Filtre, number>} combien de lignes chaque filtre montre (1.5.3) */
  const combien = { tout: 0, etoile: 0, seances: 0, corps: 0, tests: 0, vie: 0 };
  /** @type {JourMontre[]} */
  const jours = [];
  for (let d0 = plusJours(fin, -1); d0 >= debut; d0 = plusJours(d0, -1)) {
    if (d0 > maintenant) continue;
    const { douleurs, garder } = ecrit.jour(d0);
    for (const f of FILTRES) {
      const j = garder(f);
      if (f !== 'tout' || aDesEntrees(j)) combien[f] += nLignes(j);
    }
    const x = { d0, j: garder(vue.filtre), douleurs };
    // 1.5.1 (Red) : un jour sans séance ni entrée n'apparaît pas ; sa nuit, sa forme et ses douleurs se lisent avec « Corps »
    if (vue.filtre === 'tout' ? aDesEntrees(x.j) : nLignes(x.j) || (vue.filtre === 'corps' && aDesSignes(x))) jours.push(x);
  }
  const blocs = vue.jour ? jours.map(x => jourEntier(racine, nav, x)) : listeContinue(racine, nav, jours, debut);
  const noms = { tout: C.tout, etoile: `★ ${C.fortsCourt}`, seances: C.seances, corps: C.corps, tests: C.tests, vie: C.vie };
  const filtrer = (/** @type {string} */ k) => {
    vue.filtre = /** @type {Filtre} */ (k);
    nav.revenir();
  };
  return [
    ['annee', 'dates'].includes(vue.periode) ? cartePeriode(nav.revenir) : calendrier(cal0, cal1, semaines, nav.revenir),
    barreFiltres({
      aria: C.filtrer,
      choix: FILTRES.filter(k => k !== 'vie' || affiche('journal')).map(k => ({ k, lib: noms[k], n: combien[k] })),
      choisi: vue.filtre,
      choisir: filtrer,
      ranger: listePeriode(nav.revenir)
    }),
    vue.filtre !== 'tout' && rienQue(noms[vue.filtre], combien.tout - combien[vue.filtre], () => filtrer('tout')),
    ...(blocs.length ? blocs : [vide()]),
    vue.filtre === 'etoile' &&
      ecrit.retires > 0 &&
      h(
        'button.btn.petit-btn',
        { 'data-nom': 'retires', style: 'align-self:center', on: { click: () => panneauRetires(nav.revenir) } },
        T.memoire.retires(ecrit.retires)
      ),
    h(
      'button.btn',
      { 'data-nom': 'plus-passee', on: { click: () => (vue.jour ? ajouter() : ecrans.nouvelleSeancePassee(racine, nav.revenir)) } },
      vue.jour ? C.ajouterCeJour : C.ajouterPassee
    )
  ];
}
