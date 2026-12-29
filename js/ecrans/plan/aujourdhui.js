// Aujourd'hui : la séance du jour en grand, et les rappels.

import { duree, hm } from '../../noyau/calculs.js';
import { date, heureCourte, lundi, minuit, plusJours } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import * as PL from '../../noyau/plan.js';
import { pauseJusqua } from '../../noyau/recos.js';
import { seanceEnCours } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { lettreAct, nomPhase, P, rondSource, sourceDe, titrePrevue } from '../commun/activite.js';
import { h, panneau, picto, PICTOS } from '../commun/dom.js';
import { mesCycles, mesPrevues, mesSeances, nomAct, prevuesDu } from '../commun/mesdonnees.js';
import { nomSurUneLigne } from '../commun/moments.js';
import { carteMonJour } from '../corps/monjour.js';
import { ecrans } from '../registre.js';
import { deplacer, sauter } from './bougerprevue.js';
import { carteLundi } from './cartelundi.js';
import { lignesConseils } from './conseils.js';
import { lignePrevue } from './ligneprevue.js';
import { rappels } from './rappels.js';
import { carteReprise } from './reprise.js';

/** @typedef {import('./plan.js').Nav} Nav */

/**
 * Aujourd'hui (W14) : Mon jour, la séance du jour, ce qui attend, puis la suite de la semaine.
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
  const attente = rappels(racine, nav),
    salles = coffre.liste('salle'),
    pause = pauseJusqua(mesCycles());
  // Q331 : ce que la carte du jour montre déjà ne revient pas dans la suite
  const aVenir = PL.prevuesEntre(mesPrevues(), auj, plusJours(l0, 7)).filter(
    p => ['aujourdhui', 'avenir'].includes(PL.statut(p, seances)) && (minuit(Number(lire(p, 'jour', 0))) > auj || Boolean(seanceEnCours()))
  );
  return [
    h(
      'section.carte',
      { 'data-nom': 'jour' },
      h('h2', { 'data-nom': 'jour-choisi' }, P.aujourdhuiJour(date(auj, { weekday: 'long', day: 'numeric' }))),
      carteMonJour(nav.revenir)
    ),
    carteReprise(racine, nav.revenir), // avant la séance du jour : elle peut l'alléger
    carteDuJour(racine, nav),
    carteLundi(racine, nav.revenir),
    pause > 0 &&
      h(
        'section.carte',
        { 'data-nom': 'pause', style: 'gap:2px' },
        h('b', T.recos.fin.pause(date(pause, { weekday: 'long', day: 'numeric', month: 'long' }))),
        h('span.petit', T.recos.fin.pauseAide)
      ),
    attente.length > 0 &&
      h(
        'button.ligne-rappels',
        {
          'data-nom': 'rappels',
          on: {
            click: () =>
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
              ])
          }
        },
        picto(PICTOS.alerte, { taille: 18 }),
        h('b', { style: 'flex:1' }, P.aRegler(attente.length)),
        h(
          'span.petit.resume-rappels',
          attente
            .map(x => x.court ?? x.titre)
            .slice(0, 2)
            .join(' · ')
        ),
        h('span.fleche', { 'aria-hidden': 'true' }, '›')
      ),
    ...lignesConseils(nav.revenir),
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
        h('h2', P.ensuite, h('span.petit', P.faitesSur(faites, prevuesSem.length))),
        aVenir.length
          ? h(
              'div.lignes-semaine',
              ...aVenir.map(p => lignePrevue(p, seances, () => ecrans.fichePrevue(racine, p.id, nav.revenir, nav.ouvrirSeance)))
            )
          : h('p.petit', { style: 'margin:0' }, P.resteVide)
      )
  ];
}

/**
 * Aujourd'hui en carte nuit (P1) : la séance en cours ; sinon la séance prévue du jour (source,
 * étapes, ce qu'elle sert, ▶ Commencer, Déplacer · Modifier · Sauter) ; sinon ce qui est fait, ou rien.
 * @param {HTMLElement} racine @param {Nav} nav
 */
function carteDuJour(racine, nav) {
  const maintenant = Date.now();
  const auj = minuit(maintenant);
  const seances = mesSeances();
  const enCours = seanceEnCours();
  const prevues = PL.prevuesEntre(mesPrevues(), auj, plusJours(auj, 1)).filter(p => PL.statut(p, seances) === 'aujourdhui');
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
      parties = /** @type {unknown[]} */ (lire(p, 'parties', []));
    const src = sourceDe(p);
    const duree = Number(lire(p, 'duree', 0));
    const planB = String(lire(p, 'planB', ''));
    const sert = cycle ? String(lire(cycle, 'objectif', '')) : '';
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
    const chiffre = (/** @type {string} */ v, /** @type {string} */ lib) => h('span', h('b', v), lib);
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
          h(
            'span.trois-chiffres',
            duree > 0 && chiffre(T.dureeTexte(duree), P.dureeMot),
            n > 0 && chiffre(String(n), parties.length ? P.partiesMot(n) : P.etapesMot(n)),
            fin && chiffre(fin, P.finPrevue)
          ),
        sert && h('span.sert', h('b', P.sert), ` ${sert}`)
      ),
      h(
        'button.btn.commencer-jour',
        { on: { click: () => ecrans.demarrerSeance(s => nav.ouvrirSeance(s.id), p) } },
        picto(PICTOS.lancer, { taille: 18, plein: true, trait: 1.5 }),
        P.commencer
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
