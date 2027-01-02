// Aujourd'hui, dans Ma journée : la carte qui le réunit aux semaines (1.12), la séance du jour en grand, ce qui est à régler.

import { duree, hm } from '../../noyau/calculs.js';
import { date, heureCourte, lundi, minuit, plusJours } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import { titreLigne } from '../../noyau/parties.js';
import * as PL from '../../noyau/plan.js';
import { pauseJusqua } from '../../noyau/recos.js';
import { ajouter, seanceEnCours } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { lettreAct, nomPhase, P, rondSource, sourceDe, titrePrevue } from '../commun/activite.js';
import { h, panneau, picto, PICTOS } from '../commun/dom.js';
import { mesCycles, mesPrevues, mesSeances, nomAct, prevuesDu } from '../commun/mesdonnees.js';
import { heureCentree } from '../commun/heure.js';
import { nomSurUneLigne } from '../commun/moments.js';
import { carteMonJour } from '../corps/monjour.js';
import { carteNiveauReprise } from '../data/regleniveau.js';
import { ligneFeuxDuJour, petiteCarteFeux } from '../cycle/cartefeux.js';
import { ecrans } from '../registre.js';
import { deplacer, sauter } from './bougerprevue.js';
import { carteLundi } from './cartelundi.js';
import { lignesConseils } from './conseils.js';
import { lignePrevue } from './ligneprevue.js';
import { ligneSurveiller } from './lignesurveiller.js';
import { carteReprise } from './reprise.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('./etatplan.js').Nav} Nav */

/**
 * Sous la carte d'aujourd'hui : la séance du jour, les conseils, puis la suite de la semaine.
 * @param {HTMLElement} racine
 * @param {Nav} nav
 * @returns {Array<HTMLElement|false|null>}
 */
export function pageAujourdhui(racine, nav) {
  const maintenant = Date.now(),
    auj = minuit(maintenant),
    l0 = lundi(maintenant),
    seances = mesSeances();
  const prevuesSem = PL.prevuesEntre(mesPrevues(), l0, plusJours(l0, 7)),
    faites = prevuesSem.filter(p => PL.statut(p, seances) === 'faite').length;
  const salles = coffre.liste('salle'),
    pause = pauseJusqua(mesCycles());
  // Q331 : ce que la carte du jour montre déjà ne revient pas dans la suite
  const aVenir = PL.prevuesEntre(mesPrevues(), auj, plusJours(l0, 7)).filter(
    p => ['aujourdhui', 'avenir'].includes(PL.statut(p, seances)) && (minuit(Number(lire(p, 'jour', 0))) > auj || Boolean(seanceEnCours()))
  );
  const point = carteLundi(racine, nav.revenir);
  return [
    carteReprise(racine, nav.revenir), // avant la séance du jour : elle peut l'alléger
    carteDuJour(racine, nav),
    !seanceEnCours() && !seancesDuJour().length && petiteCarteFeux(nav.programme),
    carteNiveauReprise(nav.revenir),
    !dansLaCarte(point) && point,
    pause > 0 &&
      h(
        'section.carte',
        { 'data-nom': 'pause', style: 'gap:2px' },
        h('b', T.recos.fin.pause(date(pause, { weekday: 'long', day: 'numeric', month: 'long' }))),
        h('span.petit', T.recos.fin.pauseAide)
      ),

    ...lignesConseils(racine, nav),
    salles.length === 0 &&
      seances.length === 0 &&
      mesPrevues().length === 0 &&
      h(
        'section.carte',
        { 'data-nom': 'pour-commencer' },
        h('h2', P.pourCommencer),
        h(
          'div.lignes.lignes-plates',
          h(
            'button.ligne',
            { on: { click: () => ecrans.nouvelleSalle(racine, nav.revenir) } },
            picto(PICTOS.salles, { taille: 20 }),
            h('span.lib', P.ajouterSalle, h('span.petit', P.ajouterSalleAide)),
            h('span.fleche', { 'aria-hidden': 'true' }, '›')
          ),
          h(
            'button.ligne',
            { on: { click: () => ecrans.assistant(racine, nav.revenir) } },
            picto(PICTOS.plan, { taille: 20 }),
            h('span.lib', P.construireCycle, h('span.petit', P.construireCycleAide)),
            h('span.fleche', { 'aria-hidden': 'true' }, '›')
          ),
          h('div.ligne', picto(PICTOS.lancer, { taille: 20 }), h('span.lib', P.premiereSeance, h('span.petit', P.premiereSeanceAide)))
        )
      ),
    prevuesSem.length > 0 &&
      h(
        'section.carte',
        { 'data-nom': 'semaine', style: 'gap:4px' },
        h('h2', P.resteSemaine, h('span.petit', P.faitesSur(faites, prevuesSem.length))),
        aVenir.length
          ? h(
              'div.lignes-semaine',
              ...aVenir.map(p => lignePrevue(p, seances, () => ecrans.fichePrevue(racine, p.id, nav.revenir, nav.ouvrirSeance)))
            )
          : h('p.petit', { style: 'margin:0' }, P.resteVide)
      )
  ];
}

/** Les séances encore prévues aujourd'hui. */
const seancesDuJour = () => {
  const auj = minuit(Date.now()),
    seances = mesSeances();
  return PL.prevuesEntre(mesPrevues(), auj, plusJours(auj, 1)).filter(p => PL.statut(p, seances) === 'aujourdhui');
};

/**
 * Aujourd'hui en carte nuit (P1) : la séance en cours ; sinon la séance prévue du jour (source,
 * étapes, ce qu'elle sert, ▶ Commencer, Déplacer · Modifier · Sauter) ; sinon ce qui est fait, ou rien.
 * @param {HTMLElement} racine @param {Nav} nav
 */
export function carteDuJour(racine, nav) {
  const maintenant = Date.now();
  const auj = minuit(maintenant);
  const seances = mesSeances();
  const enCours = seanceEnCours();
  const prevues = seancesDuJour();
  const faitesAuj = seances.filter(s => lire(s, 'fin', 0) && Number(lire(s, 'debut', 0)) >= auj);
  if (enCours) {
    const act = String(lire(enCours, 'activite', 'bloc'));
    return h(
      'section.carte-jour',
      { 'data-nom': 'aujourdhui' },
      h(
        'button.jour-en-cours',
        { on: { click: () => nav.ouvrirSeance(enCours.id) } },
        h('b', P.enCoursDepuis(nomAct(act), hm(duree(enCours)))),
        h('span', P.reprendre)
      )
    );
  }
  const p = prevues[0];
  if (p) {
    const act = String(lire(p, 'activite', 'bloc'));
    const salle = coffre.trouver(String(lire(p, 'salle', '')));
    const cycle = coffre.trouver(String(lire(p, 'cycle', '')));
    const ec = cycle ? PL.etatCycle(cycle, prevuesDu(cycle), seances) : null;
    const etapes = PL.etapesDe(p),
      parties = /** @type {import('../../noyau/parties.js').Partie[]} */ (lire(p, 'parties', []));
    const src = sourceDe(p);
    const duree = Number(lire(p, 'duree', 0));
    const planB = String(lire(p, 'planB', ''));
    const sert = cycle ? String(lire(cycle, 'objectif', '')) : '',
      feux = ligneFeuxDuJour(cycle, nav.programme);
    // 1.8 (STYLE-FINAL §4) : le nom en grand, où on en est, puis trois chiffres ; le lieu et le reste se lisent dans la fiche
    const sous = ec
      ? [
          P.semaineSur(Number(lire(p, 'semaine', ec.semaine)) + 1, ec.semaines),
          nomPhase(String(ec.phases[Number(lire(p, 'semaine', ec.semaine))] ?? ''))
        ]
          .filter(Boolean)
          .join(' · ')
      : [nomAct(act), salle ? String(lire(salle, 'nom', '')) : String(lire(p, 'lieu', ''))].filter(Boolean).join(' · ');
    const n = parties.length || etapes.length,
      fin = duree ? heureCourte(maintenant + duree * 60_000) : '';
    const chiffre = (/** @type {string|Node} */ v, /** @type {string} */ lib) => h('span', h('b', v), lib);
    return h(
      'section.carte-jour.avec-prevue.relief',
      { 'data-nom': 'aujourdhui' },
      h(
        'button.zone-jour',
        { on: { click: () => ecrans.fichePrevue(racine, p.id, nav.revenir, nav.ouvrirSeance) } },
        nomSurUneLigne(titrePrevue(p)),
        h(
          'span.haut-seance',
          lettreAct(act),
          h('span.lib', sous),
          src.coach && rondSource(p),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        ),
        (duree > 0 || n > 0) &&
          h('span.trois-chiffres', duree > 0 && chiffre(T.dureeTexte(duree), P.dureeMot), fin && chiffre(heureCentree(fin), P.finPrevue)),
        lignesDuJour(parties, etapes),
        !feux && sert && h('span.sert', h('b', P.sert), ` ${sert}`)
      ),
      feux, // 1.17 (R94) : à la place de « Sert à », qui reste dans Plan
      h(
        'div.lancer-jour.a-deux',
        h(
          'button.btn.commencer-jour',
          { on: { click: () => ecrans.demarrerSeance(s => nav.ouvrirSeance(s.id), p) } },
          picto(PICTOS.lancer, { taille: 18, plein: true, trait: 1.5 }),
          P.commencer
        ),
        h('button.btn.contour-nuit', { 'data-nom': 'deja-faite', on: { click: () => void dejaFaite(racine, p, nav.revenir) } }, P.dejaFaite)
      ),
      h(
        'div.gestes-jour',
        h('button.btn.contour-nuit', { on: { click: () => deplacer(p, nav.revenir) } }, P.deplacer),
        h('button.btn.contour-nuit', { on: { click: () => ecrans.editeurPrevue(racine, nav.revenir, { existante: p }) } }, P.modifier),
        h('button.btn.contour-nuit', { on: { click: () => sauter(p, nav.revenir) } }, P.sauter)
      ),
      planB &&
        h(
          'button.ligne-plan-b',
          { on: { click: () => panneau(P.planB, () => [h('p', { style: 'margin:0;line-height:1.45' }, planB)]) } },
          h('b', P.planB),
          h('span', planB)
        ),
      ...prevues
        .slice(1)
        .map(x =>
          h(
            'button.jour-prochaine',
            { 'data-nom': 'aussi-aujourdhui', on: { click: () => ecrans.fichePrevue(racine, x.id, nav.revenir, nav.ouvrirSeance) } },
            h('span', P.autreAujourdhui(titrePrevue(x))),
            h('span', '›')
          )
        )
    );
  }
  const prochaine = PL.prevuesEntre(mesPrevues(), plusJours(auj, 1), plusJours(auj, 60)).find(x => PL.statut(x, seances) === 'avenir');
  return h(
    'section.carte-jour',
    { 'data-nom': 'aujourdhui' },
    faitesAuj.length
      ? h(
          'div.jour-fait',
          ...faitesAuj.map(s =>
            h(
              'button.jour-prochaine',
              { on: { click: () => ecrans.seancePassee(racine, s.id, nav.revenir) } },
              h('span', P.faitAujourdhui(nomAct(String(lire(s, 'activite', 'bloc'))), hm(duree(s)))),
              h('span', { 'aria-hidden': 'true' }, '›')
            )
          )
        )
      : h('div.jour-vide', h('b', P.rienPrevu), h('span', P.rienPrevuAide)),
    prochaine &&
      h(
        'button.jour-prochaine',
        { on: { click: () => ecrans.fichePrevue(racine, prochaine.id, nav.revenir, nav.ouvrirSeance) } },
        h('span', P.prochaine(date(Number(lire(prochaine, 'jour', 0)), { weekday: 'long', day: 'numeric' }), titrePrevue(prochaine))),
        h('span', '›')
      )
  );
}

/**
 * CV5 : une ligne par partie (nom, minutes, contenu en petit) ; l'échauffement sans détail ; en texte, trois étapes puis « + n ».
 * @param {import('../../noyau/parties.js').Partie[]} parties
 * @param {string[]} etapes
 */
function lignesDuJour(parties, etapes) {
  if (parties.length)
    return h(
      'span.parties-jour',
      ...parties.map(x =>
        h(
          'span.partie-jour',
          h(
            'span.nom-partie',
            h('b', T.parties.sortes[x.sorte] ?? x.sorte),
            x.sorte !== 'echauffement' && h('span.dedans', x.lignes.map(l => titreLigne(l, 0)).join(' · '))
          ),
          x.minutes > 0 && h('span.minutes', `${x.minutes} min`)
        )
      )
    );
  if (!etapes.length) return null;
  return h(
    'span.parties-jour',
    ...etapes.slice(0, 3).map(e => h('span.partie-jour', h('span.nom-partie', e))),
    etapes.length > 3 && h('span.partie-jour', `+ ${etapes.length - 3}`)
  );
}

/**
 * CV1 : la séance prévue a été faite sans l'app ; elle est créée, reliée, puis son bilan s'ouvre.
 * @param {HTMLElement} racine
 * @param {Element} p
 * @param {() => void} revenir
 */
async function dejaFaite(racine, p, revenir) {
  const d = (Number(lire(p, 'duree', 0)) || 60) * 60_000;
  const s = await ajouter('seance', {
    activite: lire(p, 'activite', 'bloc'),
    salle: lire(p, 'salle', ''),
    debut: Date.now() - d,
    fin: Date.now(),
    pauses: [],
    ...PL.reprendrePrevue(p)
  });
  ecrans.ecranBilan(racine, s.id, revenir);
}

/**
 * Une seule carte (1.12) : aujourd'hui en haut, toujours ; les semaines dessous. Toucher un jour ne fait rien bouger au-dessus.
 * @param {HTMLElement} racine
 * @param {Nav} nav
 * @param {HTMLElement} semaines le calendrier
 */
export function carteJourEtSemaines(racine, nav, semaines) {
  const point = carteLundi(racine, nav.revenir);
  semaines.classList.add('dans-carte');
  return h(
    'section.carte.deuxieme.jour-et-semaines',
    { 'data-nom': 'jour-et-semaines' },
    h('h2', { 'data-nom': 'jour-choisi' }, P.aujourdhuiJour(date(minuit(Date.now()), { weekday: 'long', day: 'numeric' }))),
    carteMonJour(nav.revenir),
    ligneSurveiller(nav.corps, nav.conseils),
    dansLaCarte(point) && point,
    semaines
  );
}

/** Ce qui est à régler, ouvert depuis la cloche du bandeau. @param {ReturnType<typeof import('./rappels.js').rappels>} attente */
export const panneauRappels = attente =>
  panneau(P.aRegler(attente.length), fermer => [
    h(
      'div.lignes',
      ...attente.map(x =>
        h(
          'button.ligne',
          {
            on: {
              click: () => {
                fermer();
                x.f();
              }
            }
          },
          h('span.lib', x.titre, x.sous ? h('span.petit', x.sous) : null),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        )
      )
    )
  ]);

/** Le point de la semaine tient dans la carte ; s'il propose d'alléger, il garde sa carte à lui. @param {HTMLElement|null} point */
const dansLaCarte = point => Boolean(point?.matches('.ligne-semaine-passee'));
