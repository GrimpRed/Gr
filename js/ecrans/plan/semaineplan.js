// Une semaine entière, choisie dans le calendrier (Gᴿ 1.11, RS31) : ses séances jour par jour, et ce qui est prévu passe d'un coup à
// une autre semaine.

import { duree as dureeSeance } from '../../noyau/calculs.js';
import { date, joursEntre, lundi, minuit, plusJours } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import * as PL from '../../noyau/plan.js';
import { ajouter, changer, ensemble, supprimer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { lettreAct, nomPhase, P, titrePrevue } from '../commun/activite.js';
import { h, message, panneau } from '../commun/dom.js';
import { listeUn } from '../commun/filtres.js';
import { mesPrevues, mesSeances, nomAct } from '../commun/mesdonnees.js';
import { nomCompetition } from '../competition/compcommun.js';
import { ecrans } from '../registre.js';
import { phaseDeLaSemaine } from './calendrier.js';
import { etat, versCycle } from './etatplan.js';
import { entreesEntre } from './jour.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('./etatplan.js').Nav} Nav */

/** Combien de semaines on peut choisir, à partir de celle-ci. */
const SEMAINES_AVANT = 16;

/** « 25 au 31 janvier », ou « 28 décembre au 3 janvier ». @param {number} l lundi */
export function nomSemaine(l) {
  const f = plusJours(l, 6),
    meme = new Date(l).getMonth() === new Date(f).getMonth();
  return P.duAu(date(l, meme ? { day: 'numeric' } : { day: 'numeric', month: 'long' }), date(f, { day: 'numeric', month: 'long' }));
}

/** Ce qui n'est ni fait, ni en cours, ni sauté, pendant une semaine. @param {number} l lundi */
function aDeplacer(l) {
  const seances = mesSeances();
  return PL.prevuesEntre(mesPrevues(), l, plusJours(l, 7)).filter(p => !['faite', 'en-cours', 'sautee'].includes(PL.statut(p, seances)));
}

/**
 * Choisir la semaine d'arrivée ; on voit ce qu'elle aura avant de dire oui.
 * @param {number} l lundi de départ
 * @param {Nav} nav
 */
function panneauDeplacer(l, nav, copie = false) {
  const bougent = copie ? aCopier(l) : aDeplacer(l),
    l0 = lundi(Date.now()),
    semaines = Array.from({ length: SEMAINES_AVANT }, (_, k) => plusJours(l0, 7 * k)).filter(x => x !== l),
    combien = (/** @type {number} */ x) =>
      entreesEntre(x, plusJours(x, 7)).filter(e => e.seance || !lire(/** @type {any} */ (e.prevue), 'sautee', false)).length;
  let vers = semaines.find(x => x > l) ?? semaines[0];
  panneau(copie ? P.copierSemaine(bougent.length) : P.deplacerSemaine(bougent.length), fermer => {
    const zone = h('div', { style: 'display:flex;flex-direction:column;gap:10px' });
    const dessiner = () =>
      zone.replaceChildren(
        listeUn({
          nom: 'semaine-arrivee',
          aria: P.versQuelle,
          choix: semaines.map(x => ({ k: String(x), lib: nomSemaine(x), n: combien(x) })),
          choisi: String(vers),
          choisir: k => {
            vers = Number(k);
            dessiner();
          }
        }),
        h('b', { role: 'status' }, P.apresDeplacement(combien(vers), combien(vers) + bougent.length)),
        h('span.petit', copie ? P.copierAide : P.memesJours)
      );
    dessiner();
    return [
      h('span.etiquette', P.versQuelle),
      zone,
      h(
        'button.btn.principal',
        {
          'data-nom': 'deplacer-semaine-oui',
          on: {
            click: async () => {
              if (copie) {
                fermer();
                await copier(l, vers, bougent, nav);
                return;
              }
              const avant = bougent.map(p => ({ p, jour: Number(lire(p, 'jour', 0)), deplacee: Boolean(lire(p, 'deplacee', false)) }));
              await ensemble(async () => {
                for (const { p, jour } of avant)
                  await changer(coffre.trouver(p.id) ?? p, { jour: plusJours(vers, joursEntre(l, minuit(jour))), deplacee: true });
              });
              fermer();
              Object.assign(etat, { decalage: Math.round(joursEntre(l0, vers) / 7), semaineChoisie: vers });
              nav.revenir();
              message(P.semaineDeplacee(bougent.length), {
                annuler: async () => {
                  await ensemble(async () => {
                    for (const { p, jour, deplacee } of avant) await changer(coffre.trouver(p.id) ?? p, { jour, deplacee });
                  });
                  Object.assign(etat, { decalage: Math.round(joursEntre(l0, l) / 7), semaineChoisie: l });
                  nav.revenir();
                }
              });
            }
          }
        },
        copie ? P.copier : P.deplacerBtn
      )
    ];
  });
}

/** Ce qu'une séance copiée emporte : ni son cycle, ni ce qui est arrivé. */
const COPIE = ['activite', 'source', 'coach', 'titre', 'consigne', 'etapes', 'parties', 'planB', 'duree', 'effort', 'salle', 'moment'];

/**
 * Copier des séances vers une autre semaine (1.12, CV13) : chacune garde son jour ; annulable.
 * @param {number} l
 * @param {number} vers
 * @param {Element[]} prevues
 * @param {Nav} nav
 */
async function copier(l, vers, prevues, nav) {
  /** @type {Element[]} */
  const neuves = [];
  const montrer = (/** @type {number} */ x) => {
    Object.assign(etat, { decalage: Math.round(joursEntre(lundi(Date.now()), x) / 7), semaineChoisie: x });
    nav.revenir();
  };
  await ensemble(async () => {
    for (const p of prevues) {
      const pris = COPIE.filter(k => lire(p, k, undefined) !== undefined).map(k => [k, structuredClone(lire(p, k))]);
      neuves.push(
        await ajouter('prevue', { ...Object.fromEntries(pris), jour: plusJours(vers, joursEntre(l, minuit(Number(lire(p, 'jour', 0))))) })
      );
    }
  });
  montrer(vers);
  message(P.semaineCopiee(neuves.length), {
    annuler: async () => {
      await supprimer(neuves.map(p => coffre.trouver(p.id) ?? p));
      montrer(l);
    }
  });
}

/** Les séances prévues, faites ou non ; ni les sautées, ni une compétition, qui a sa date. @param {number} l */
const aCopier = l =>
  PL.prevuesEntre(mesPrevues(), l, plusJours(l, 7)).filter(
    p => !lire(p, 'sautee', false) && String(lire(p, 'activite', '')) !== 'competition'
  );

/** @param {HTMLElement} racine @param {Nav} nav */
export function pageSemaine(racine, nav) {
  const l = etat.semaineChoisie,
    seances = mesSeances(),
    entrees = entreesEntre(l, plusJours(l, 7)),
    ph = phaseDeLaSemaine(l),
    faites = entrees.filter(e => e.seance && lire(e.seance, 'fin', 0)).length,
    bougent = aDeplacer(l);
  const minutes = entrees.reduce(
    (n, e) => n + (e.seance ? minutesDe(e.seance) : Number(lire(/** @type {Element} */ (e.prevue), 'duree', 0))),
    0
  );
  return [
    h(
      'section.carte',
      { 'data-nom': 'semaine-entiere' },
      h('div.ligne-titre-carte', h('b', nomSemaine(l)), entrees.length > 0 && h('span.petit', P.faitesSur(faites, entrees.length))),
      h(
        'span.petit',
        [ph ? `S${ph.k + 1}` : '', ph?.phase ? nomPhase(ph.phase) : '', minutes ? P.dureePrevue(T.dureeTexte(minutes)) : '']
          .filter(Boolean)
          .join(' · ')
      ),
      entrees.length
        ? h(
            'div.boite-lignes',
            ...entrees.map(e => {
              const x = /** @type {Element} */ (e.seance ?? e.prevue),
                act = String(lire(x, 'activite', 'bloc')),
                fin = Number(lire(x, 'fin', 0)),
                st = e.prevue ? PL.statut(e.prevue, seances) : '';
              const prevue = e.seance ? coffre.trouver(String(lire(e.seance, 'prevue', ''))) : e.prevue;
              const titre = e.seance && act === 'competition' ? nomCompetition(e.seance) : prevue ? titrePrevue(prevue) : nomAct(act);
              return h(
                'button.seance-sps',
                {
                  on: {
                    click: () =>
                      e.prevue
                        ? ecrans.fichePrevue(racine, e.prevue.id, nav.revenir, nav.ouvrirSeance)
                        : fin
                          ? ecrans.seancePassee(racine, x.id, nav.revenir)
                          : nav.ouvrirSeance(x.id)
                  }
                },
                lettreAct(act),
                h('span.lib', h('b', date(e.t, { weekday: 'short', day: 'numeric' })), ` · ${titre}`),
                e.seance
                  ? h('span.signe-fait', { role: 'img', 'aria-label': fin ? P.fait : P.enCours }, fin ? '✓' : '…')
                  : ['sautee', 'passee'].includes(st) && h('span.petit', st === 'sautee' ? P.sautee : P.passee),
                h('span.fleche', { 'aria-hidden': 'true' }, '›')
              );
            })
          )
        : h('span', P.rienCetteSemaine),
      (bougent.length > 0 || aCopier(l).length > 0) &&
        h(
          'div.rangee',
          bougent.length > 0 &&
            h(
              'button.btn',
              {
                'data-nom': 'deplacer-semaine',
                'aria-label': P.deplacerSemaine(bougent.length),
                style: 'flex:1',
                on: { click: () => panneauDeplacer(l, nav) }
              },
              P.deplacerCourt
            ),
          aCopier(l).length > 0 &&
            h(
              'button.btn',
              {
                'data-nom': 'copier-semaine',
                'aria-label': P.copierSemaine(aCopier(l).length),
                style: 'flex:1',
                on: { click: () => panneauDeplacer(l, nav, true) }
              },
              P.copierCourt
            )
        ),
      ph &&
        h(
          'button.btn',
          {
            'data-nom': 'voir-cycle',
            on: {
              click: () => {
                versCycle(ph.cycle.id, ph.k);
                nav.programme();
              }
            }
          },
          P.voirCycle,
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        )
    )
  ];
}

/** @param {Element} s */
const minutesDe = s => Math.round(dureeSeance(s) / 60_000);
