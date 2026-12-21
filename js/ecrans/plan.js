// Plan (D16, Q249, toile page 20, P1) : l'app s'ouvre ici. « Mon jour » en tête,
// puis ce qui attend sur une ligne, aujourd'hui, et la semaine (faites dans l'ordre
// des jours). En 0.1, il n'y a pas encore de séance prévue : les plans arrivent
// avec la 0.2 (Semaine · Mois · Cycle, assistant « Construire un cycle »).

import { h, panneau, picto, PICTOS } from './dom.js';
import { T } from '../textes.js';
import * as coffre from '../stockage/coffre.js';
import { monCarnet, seanceEnCours } from '../session.js';
import { lire } from '../noyau/modele.js';
import { duree, hm, lundi, JOUR, resume, douleursARedemander } from '../noyau/calculs.js';
import { carteMonJour, panneauEncoreMal } from './monjour.js';
import { passagesDe } from './seance.js';
import { seancePassee } from './journal.js';
import { etat as etatSauv, rappelDu, sauvegarder } from './sauvegarde.js';
import { creerCle } from './secours.js';
import { septJours } from './tuiles.js';
import { nouvelleSalle } from './salles.js';

/** @typedef {import('../noyau/modele.js').Element} Element */

const P = T.plan;

/** @param {number} t @param {Intl.DateTimeFormatOptions} o */
const date = (t, o) => new Date(t).toLocaleDateString('fr-BE', o);

/**
 * Ce qui attend une réponse (règle « les rappels ne s'empilent pas ») : une ligne « n à régler ».
 * @param {HTMLElement} racine
 * @param {{revenir: () => void, bilan: (id: string) => void}} nav
 * @returns {Array<{titre: string, sous?: string, f: () => void}>}
 */
export function rappels(racine, nav) {
  /** @type {Array<{titre: string, sous?: string, f: () => void}>} */
  const r = [];
  for (const d of douleursARedemander(coffre.liste('douleur').filter(x => x.carnet === monCarnet()))) {
    const zone = T.seance.zones[/** @type {'doigts'} */ (String(lire(d, 'zone', 'autre')))];
    r.push({ titre: T.jour.encoreMal(zone.toLowerCase()), sous: P.noteeLe(date(Number(lire(d, 'heure', 0)), { weekday: 'long' }), Number(lire(d, 'intensite', 0))), f: () => panneauEncoreMal(d.id, nav.revenir) });
  }
  const aCompleter = coffre.liste('seance').filter(s => s.carnet === monCarnet() && lire(s, 'fin', 0) && !lire(s, 'bilanFait', false) && Number(lire(s, 'fin', 0)) > Date.now() - 14 * JOUR)
    .sort((a, b) => Number(lire(b, 'debut', 0)) - Number(lire(a, 'debut', 0)));
  for (const s of aCompleter) r.push({ titre: P.bilanACompleter(T.seance.activites[/** @type {'bloc'} */ (String(lire(s, 'activite', 'bloc')))], date(Number(lire(s, 'debut', 0)), { weekday: 'long' })), sous: lire(s, 'finAuto', false) ? P.arreteeSeule : undefined, f: () => nav.bilan(s.id) });
  if (!etatSauv.cle) r.push({ titre: T.secours.aCreer, sous: T.secours.aCreerAide, f: () => creerCle(racine, { retour: nav.revenir, fini: () => { etatSauv.cle = true; nav.revenir(); } }) });
  else if (rappelDu()) r.push({ titre: T.sauvegarde.rappel, sous: etatSauv.derniere ? T.sauvegarde.ilYa(Math.floor((Date.now() - etatSauv.derniere) / JOUR)) : T.sauvegarde.jamais, f: () => sauvegarder(racine, nav.revenir) });
  return r;
}

/**
 * @param {HTMLElement} racine
 * @param {{revenir: () => void, ouvrirSeance: (id: string) => void, bilan: (id: string) => void, effacer: () => Promise<void>}} nav
 * @returns {HTMLElement[]}
 */
export function ongletPlan(racine, nav) {
  const maintenant = Date.now();
  const debutSemaine = lundi(maintenant);
  const mesSeances = coffre.liste('seance').filter(s => s.carnet === monCarnet());
  const semaine = mesSeances.filter(s => { const t = Number(lire(s, 'debut', 0)); return t >= debutSemaine && t < debutSemaine + 7 * JOUR; })
    .sort((a, b) => Number(lire(a, 'debut', 0)) - Number(lire(b, 'debut', 0)));
  const faites = semaine.filter(s => lire(s, 'fin', 0));
  const minuitJ = new Date(maintenant).setHours(0, 0, 0, 0);
  const duJour = faites.filter(s => Number(lire(s, 'debut', 0)) >= minuitJ);
  const enCours = seanceEnCours();
  const attente = rappels(racine, nav);
  const salles = coffre.liste('salle');
  const ouvrir = (/** @type {Element} */ s) => () => lire(s, 'fin', 0) ? seancePassee(racine, s.id, nav.revenir) : nav.ouvrirSeance(s.id);

  // les 7 jours : une activité par jour (la plus longue)
  const acts = Array.from({ length: 7 }, (_, i) => {
    const d0 = debutSemaine + i * JOUR;
    const du = semaine.filter(s => { const t = Number(lire(s, 'debut', 0)); return t >= d0 && t < d0 + JOUR; }).sort((a, b) => duree(b) - duree(a))[0];
    return du ? String(lire(du, 'activite', '')) : '';
  });
  const temps = faites.reduce((n, s) => n + duree(s), 0);

  /** @param {Element} s */
  const ligneSeance = (s) => {
    const act = String(lire(s, 'activite', 'bloc'));
    const salle = coffre.trouver(String(lire(s, 'salle', '')));
    const r = resume(s, passagesDe(s.id), coffre.trouver);
    const fin = Number(lire(s, 'fin', 0));
    const infos = [date(Number(lire(s, 'debut', 0)), { weekday: 'short' }), salle ? String(lire(salle, 'nom', '')) : '', hm(duree(s)),
      (act === 'bloc' || act === 'voie') && r.passages ? T.journal.nbPassages(r.passages, r.ok) : '', lire(s, 'effort', 0) ? P.effort(Number(lire(s, 'effort', 0))) : ''].filter(Boolean);
    return h('button.ligne-fil', { on: { click: ouvrir(s) } },
      h('span.lettre-act', { class: act }, T.seance.activites[/** @type {'bloc'} */ (act)].slice(0, 1)),
      h('span.corps-fil', h('b', T.seance.activites[/** @type {'bloc'} */ (act)]), h('span.petit', infos.join(' · '))),
      h('span.etat-fil', { class: fin ? 'fait' : 'en-cours' }, fin ? (lire(s, 'bilanFait', false) ? P.fait : P.aCompleter) : P.enCours),
      h('span.fleche', '›'));
  };

  return [
    h('header.entete', h('div.titres', h('h1.grand', P.titre), h('span.sous-titre', date(maintenant, { weekday: 'long', day: 'numeric', month: 'long' })))),
    h('div.contenu',
      carteMonJour(nav.revenir),
      attente.length > 0 && h('button.ligne-rappels', { 'data-nom': 'rappels', on: { click: () => panneau(P.aRegler(attente.length), fermer => [h('div.lignes',
        ...attente.map(x => h('button.ligne', { on: { click: () => { fermer(); x.f(); } } }, h('span.lib', x.titre, x.sous ? h('span.petit', x.sous) : null), h('span.val', '›'))))]) } },
        picto(PICTOS.alerte, { taille: 18 }), h('b', { style: 'flex:1' }, P.aRegler(attente.length)), h('span.petit.resume-rappels', attente.map(x => x.titre).slice(0, 2).join(' · ')), h('span.fleche', '›')),
      // aujourd'hui (carte nuit)
      h('section.carte-jour', { 'data-nom': 'aujourdhui' },
        h('span.sur-nuit', P.aujourdhui(date(maintenant, { weekday: 'long', day: 'numeric', month: 'short' }))),
        enCours
          ? h('button.jour-en-cours', { on: { click: () => nav.ouvrirSeance(enCours.id) } }, h('b', P.enCoursDepuis(T.seance.activites[/** @type {'bloc'} */ (String(lire(enCours, 'activite', 'bloc')))], hm(duree(enCours)))), h('span', P.reprendre))
          : duJour.length
            ? h('div.jour-fait', ...duJour.map(s => h('span', P.faitAujourdhui(T.seance.activites[/** @type {'bloc'} */ (String(lire(s, 'activite', 'bloc')))], hm(duree(s))))))
            : h('div.jour-vide', h('b', P.rienPrevu), h('span', P.rienPrevuAide))),
      // pour commencer : seulement tant qu'il n'y a ni salle ni séance
      salles.length === 0 && mesSeances.length === 0 && h('section.carte', { 'data-nom': 'pour-commencer' },
        h('h2', P.pourCommencer),
        h('div.lignes.lignes-plates',
          h('button.ligne', { on: { click: () => nouvelleSalle(racine, nav.revenir) } }, picto(PICTOS.salles, { taille: 20 }), h('span.lib', P.ajouterSalle, h('span.petit', P.ajouterSalleAide)), h('span.val', '›')),
          h('div.ligne', picto(PICTOS.lancer, { taille: 20 }), h('span.lib', P.premiereSeance, h('span.petit', P.premiereSeanceAide))))),
      // la semaine
      h('section.carte', { 'data-nom': 'semaine' },
        h('div.ligne-titre-carte', h('b', P.cetteSemaine), h('span.petit', P.resumeSemaine(faites.length, hm(temps)))),
        septJours(acts),
        semaine.length ? h('div.lignes-semaine', ...semaine.map(ligneSeance)) : h('p.petit', { style: 'margin:0' }, P.semaineVide)))
  ];
}
