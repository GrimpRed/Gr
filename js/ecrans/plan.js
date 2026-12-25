// Plan (D16, Q249, Q250, Q251, toile page 20) : l'app s'ouvre ici. Trois vues, Semaine · Mois · Cycle.
// Semaine (P1) : Mon jour, ce qui attend sur une ligne, aujourd'hui en carte nuit (la séance prévue
// avec sa source, Déplacer · Modifier · Sauter, Q254.1), puis ce qui vient cette semaine (Q331, 1.0.3 :
// ce qui est fait tient en une ligne vers le Carnet), et une ligne par cycle en cours.
// Mois (P2) : le calendrier, la phase en trait à gauche, le jour touché dessous ; appui long pour déplacer.
// Cycle (P3) : un sélecteur quand plusieurs cycles vivent ensemble, carte nuit, semaine par semaine
// prévu contre fait, feux verts, fiche du cycle. « + » en haut : Ajouter au plan (P4).

import { h, panneau, picto, PICTOS, message } from './dom.js';
import { T } from '../textes.js';
import * as coffre from '../stockage/coffre.js';
import { monCarnet, seanceEnCours, changer } from '../session.js';
import { lire } from '../noyau/modele.js';
import { duree, hm, lundi, JOUR, resume, douleursARedemander } from '../noyau/calculs.js';
import * as PL from '../noyau/plan.js';
import { carteMonJour, panneauEncoreMal } from './monjour.js';
import { passagesDe, demarrerSeance } from './seance.js';
import { seancePassee, nouvelleSeancePassee } from './journal.js';
import { etat as etatSauv, rappelDu, sauvegarder } from './sauvegarde.js';
import { creerCle } from './secours.js';
import { nouvelleSalle } from './salles.js';
import { affiche, P, C, date, jourMois, nomAct, nomPhase, mesSeances, mesPrevues, mesCycles, cyclesEnCours, prevuesDu, sourceDe, rondSource, lettreAct, classeAct, mesActivites, titrePrevue, bandePhases, nomCycle } from './plancommun.js';
import { fichePrevue, editeurPrevue, lignePrevue, deplacer, deplacerVers, sauter } from './prevue.js';
import { assistant, ficheCycle, ecranModeles, recevoirProgramme, texteAlerte } from './assistant.js';
import { choisirFichier } from '../adaptateurs/fichiers.js';
import { majObjectifs, contexte as contexteCap, ficheObjectif } from './cap.js';
import { aConfirmer } from '../noyau/cap.js';
import { barrePages } from './tuiles.js';
import { mesObjectifs, mesReussites, signaux } from './plancommun.js';
import { prevoirTests } from './tests.js';
import { detailCompetition, nomCompetition, panneauCompetition } from './competition.js';
import { ecranSante, phraseSignal, titreSignal } from './sante.js';
import { carteLundi, propositions, phrases as phrasesReco } from './recos.js';
import { ecranFinCycle, finsADecider } from './fincycle.js';
import { pauseJusqua } from '../noyau/recos.js';

/** @typedef {import('../noyau/modele.js').Element} Element */
/** @typedef {{revenir: () => void, carnet: () => void, moi: () => void, ouvrirSeance: (id: string) => void, bilan: (id: string) => void, effacer: () => Promise<void>}} Nav */

/** La vue choisie et ses repères, gardés tant que l'app tourne. */
const etat = { vue: /** @type {'semaine'|'mois'|'cycle'} */ ('semaine'), mois: 0, jour: 0, cycle: '', deplacer: '', semaineDe: '', semaine: -1 };
/** Pour les parcours : revenir à la vue Semaine. */
export function vueSemaine() { etat.vue = 'semaine'; }

/**
 * Ce qui attend une réponse (règle « les rappels ne s'empilent pas ») : une ligne « n à régler ».
 * 0.2 : les alertes du plan (sur l'ensemble des plans, Q251) s'y ajoutent, jamais bloquantes.
 * @param {HTMLElement} racine @param {Nav} nav
 * @returns {Array<{titre: string, court?: string, sous?: string, f: () => void}>}
 */
export function rappels(racine, nav) {
  /** @type {Array<{titre: string, court?: string, sous?: string, f: () => void}>} */
  const r = [];
  const importants = signaux().filter(x => x.niveau === 'important');
  const demandees = douleursARedemander(coffre.liste('douleur').filter(x => x.carnet === monCarnet()));
  for (const d of demandees) {
    const zone = T.seance.zones[/** @type {'doigts'} */ (String(lire(d, 'zone', 'autre')))];
    r.push({ titre: T.jour.encoreMal(zone.toLowerCase()), sous: ((/** @type {import('../noyau/surveiller.js').Signal|undefined} */ s) => s ? phraseSignal(s) : P.noteeLe(date(Number(lire(d, 'heure', 0)), { weekday: 'long' }), Number(lire(d, 'intensite', 0))))(importants.find(x => x.douleur?.id === d.id)), f: () => panneauEncoreMal(d.id, nav.revenir) });
  }
  // 1.1 (Q269) : ce qui est « important » dans À surveiller a une ligne ici
  // 1.5 (Q427) : les douleurs importantes, puis une seule ligne pour la fatigue ou la charge, qui mène à la proposition dans Moi
  for (const s of importants.filter(x => x.sujet === 'douleur' && !demandees.some(d => d.id === x.douleur?.id)))   // 1.5.1 (AU15) : une seule ligne par douleur
    r.push({ titre: phraseSignal(s), court: titreSignal(s), sous: T.surveiller.titre, f: () => ecranSante(racine, nav.revenir) });
  const autre = importants.find(x => x.sujet !== 'douleur');
  if (autre) { const p = propositions().l.find(x => x.code === 'alleger'); r.push({ titre: phraseSignal(autre, !p), court: titreSignal(autre), sous: p ? phrasesReco(p).titre : T.surveiller.titre, f: nav.moi }); }
  // 1.5 (Q426.2) : un cycle qui finit attend un choix
  for (const { c, verts } of finsADecider()) r.push({ titre: T.recos.fin.rappel(nomCycle(c)), court: T.recos.fin.titre, sous: verts && Date.now() < PL.plusJours(PL.finCycle(c), -7) ? T.recos.fin.rappelVerts : T.recos.fin.rappelAide, f: () => ecranFinCycle(racine, c.id, nav.revenir) });
  const aCompleter = mesSeances().filter(s => lire(s, 'fin', 0) && !lire(s, 'bilanFait', false) && Number(lire(s, 'fin', 0)) > Date.now() - 14 * JOUR)
    .sort((a, b) => Number(lire(b, 'debut', 0)) - Number(lire(a, 'debut', 0)));
  for (const s of aCompleter) r.push({ titre: P.bilanACompleter(nomAct(String(lire(s, 'activite', 'bloc'))), date(Number(lire(s, 'debut', 0)), { weekday: 'long' })), sous: lire(s, 'finAuto', false) ? lire(s, 'falaise', false) ? P.arreteeFalaise : P.arreteeSeule : undefined, f: () => nav.bilan(s.id) });
  // alertes sur les deux semaines qui viennent (tous les plans ensemble)
  const l0 = lundi(Date.now());
  const seances = mesSeances();
  const avenir = PL.prevuesEntre(mesPrevues(), l0, PL.plusJours(l0, 14)).filter(p => !['sautee', 'passee'].includes(PL.statut(p, seances)))
    .map(p => ({ jour: Number(lire(p, 'jour', 0)), activite: String(lire(p, 'activite', '')) }));
  for (const a of PL.alertesPlan(avenir)) r.push({ titre: texteAlerte(a), sous: P.alertes.aide, f: () => { etat.vue = 'mois'; etat.mois = moisDe(a.jour ?? Date.now()); etat.jour = PL.minuit(a.jour ?? Date.now()); nav.revenir(); } });
  // 0.3 : un cycle posé par « Construire la saison » qui commence dans moins de 2 semaines (ou déjà commencé)
  for (const c of mesCycles()) {
    if (!lire(c, 'aConstruire', false) || PL.genreCycle(c) === 'passe' || Number(lire(c, 'debut', 0)) > Date.now() + 14 * JOUR) continue;
    r.push({ titre: P.aConstruire(nomCycle(c)), sous: P.aConstruireAide(date(Number(lire(c, 'debut', 0)), { weekday: 'long', day: 'numeric', month: 'short' })), f: () => assistant(racine, nav.revenir, { cycle: c, etape: 0 }) });
  }
  // 1.0 (Q307) : un objectif dont tous les critères sont remplis attend la confirmation de l'athlète
  for (const o of aConfirmer(mesObjectifs(), contexteCap())) r.push({ titre: P.objectifAConfirmer(String(lire(o, 'titre', ''))), sous: P.objectifAConfirmerAide, f: () => ficheObjectif(racine, o.id, nav.revenir) });
  if (!etatSauv.cle) r.push({ titre: T.secours.aCreer, sous: T.secours.aCreerAide, f: () => creerCle(racine, { retour: nav.revenir, fini: () => { etatSauv.cle = true; nav.revenir(); } }) });
  else if (rappelDu()) r.push({ titre: T.sauvegarde.rappel, sous: etatSauv.derniere ? T.sauvegarde.ilYa(Math.floor((Date.now() - etatSauv.derniere) / JOUR)) : T.sauvegarde.jamais, f: () => sauvegarder(racine, nav.revenir) });
  return r;
}

/** Décalage (en mois) entre aujourd'hui et un instant. @param {number} t */
const moisDe = (t) => { const a = new Date(t), n = new Date(); return (a.getFullYear() - n.getFullYear()) * 12 + a.getMonth() - n.getMonth(); };

/**
 * L'onglet Plan.
 * @param {HTMLElement} racine @param {Nav} nav
 * @returns {HTMLElement[]}
 */
export function ongletPlan(racine, nav) {
  majObjectifs().catch(() => {});   // 0.3 : objectifs atteints (feux verts reliés à Cap)
  const vues = /** @type {Array<[string, string]>} */ ([['semaine', P.semaine], ['mois', P.mois], ['cycle', P.cycle]]);
  const brouillon = etat.vue === 'mois' ? null : carteBrouillon(racine, nav);
  const corps = etat.vue === 'mois' ? vueMois(racine, nav) : etat.vue === 'cycle' ? vueCycle(racine, nav) : vueSemaine2(racine, nav);
  return [
    h('header.entete.avec-barre', h('div.titres', h('h1.grand', P.titre), h('span.sous-titre', P.sousTitre)),
      h('button.icone', { 'aria-label': P.ajouter, 'data-nom': 'ajouter', on: { click: () => panneauAjouter(racine, nav) } }, '+'),
      barrePages(P.vues, 'vues', vues, etat.vue, k => { etat.vue = /** @type {'mois'} */ (k); etat.deplacer = ''; nav.revenir(); })),
    h('div.contenu', brouillon, ...corps)
  ];
}

/** 1.5.3 (R37) : un cycle commencé et pas enregistré ne se perd plus. @param {HTMLElement} racine @param {Nav} nav */
function carteBrouillon(racine, nav) {
  const [id, x] = Object.entries(coffre.lesBrouillons()).sort((a, b) => b[1].date - a[1].date)[0] ?? [];
  if (id === undefined) return null;
  const cycle = id ? coffre.trouver(id) : undefined;
  if (id && (!cycle || lire(cycle, 'supprime', false))) { void coffre.garderBrouillon(id, null); return null; }
  return h('section.carte.carte-brouillon', { 'data-nom': 'brouillon' }, h('h2', cycle ? P.brouillonModifie : P.brouillon),
    h('span.petit', P.brouillonAide(String(x.b.nom || (cycle ? nomCycle(cycle) : C.sansNom)), x.etape + 1, C.etapes[x.etape])),
    h('div.rangee', h('button.btn', { 'data-nom': 'jeter', on: { click: async () => { await coffre.garderBrouillon(id, null); nav.revenir(); message(P.brouillonJete, { annuler: async () => { await coffre.garderBrouillon(id, x); nav.revenir(); } }); } } }, P.jeter),
      h('button.btn.principal', { 'data-nom': 'reprendre-brouillon', on: { click: () => assistant(racine, nav.revenir, { ...(cycle ? { cycle } : {}), reprendre: true }) } }, C.reprendre)));
}

/**
 * Ajouter au plan (P4).
 * @param {HTMLElement} racine @param {Nav} nav
 */
function panneauAjouter(racine, nav) {
  const A = T.ajouterPlan;
  const ligne = (/** @type {string} */ ico, /** @type {string} */ lib, /** @type {string} */ sous, /** @type {(() => void)|null} */ f) => h(f ? 'button.ligne' : 'div.ligne', { class: f ? '' : 'inactive', on: f ? { click: f } : undefined },
    h('span.ico-ajout', { 'aria-hidden': 'true' }, ico), h('span.lib', lib, h('span.petit', sous)), f && h('span.val', '›'));
  panneau(A.titre, fermer => [h('div.lignes',
    ligne('▦', A.cycle, A.cycleAide, () => { fermer(); assistant(racine, nav.revenir); }),
    affiche('coachs') && ligne('C', A.coach, A.coachAide, () => { fermer(); assistant(racine, nav.revenir, { depart: 'coach' }); }),
    ligne('⇣', A.fichier, A.fichierAide, async () => {
      fermer();
      const f = await choisirFichier();
      if (!f) return;
      const m = PL.lireProgramme(f.texte);
      if (!m) { message(A.pasProgramme); return; }
      const n = await recevoirProgramme(m);
      if (n < 0) return;
      message(A.recu(String(m.nom)) + T.activites.recues(n));
      ecranModeles(racine, nav.revenir);
    }),
    ligne('◫', A.modele, A.modeleAide, () => { fermer(); ecranModeles(racine, nav.revenir); }),
    ligne('+', A.seule, A.seuleAide, () => { fermer(); editeurPrevue(racine, nav.revenir); }),
    ligne('T', A.tests, A.testsAide, () => { fermer(); prevoirTests(nav.revenir); }),
    affiche('competition') && ligne('◆', T.competition.titre, T.competition.prevoirAide, () => { fermer(); panneauCompetition('prevoir', {}, nav.revenir); }))]);
}

/** Les séances faites (ou en cours) et les prévues pas encore faites d'une période, dans l'ordre. @param {number} de @param {number} a */
function entreesEntre(de, a) {
  const seances = mesSeances();
  const faites = seances.filter(s => { const t = Number(lire(s, 'debut', 0)); return t >= de && t < a; }).map(s => ({ t: Number(lire(s, 'debut', 0)), seance: s, prevue: /** @type {Element|undefined} */ (undefined) }));
  const prevues = PL.prevuesEntre(mesPrevues(), de, a).filter(p => !['faite', 'en-cours'].includes(PL.statut(p, seances))).map(p => ({ t: Number(lire(p, 'jour', 0)) + 1, seance: /** @type {Element|undefined} */ (undefined), prevue: p }));
  return [...faites, ...prevues].sort((x, y) => PL.minuit(x.t) - PL.minuit(y.t) || (x.seance ? 0 : 1) - (y.seance ? 0 : 1) || x.t - y.t);
}

/** Une ligne de séance faite ou en cours. @param {HTMLElement} racine @param {Nav} nav @param {Element} s */
function ligneSeance(racine, nav, s) {
  const act = String(lire(s, 'activite', 'bloc'));
  const salle = coffre.trouver(String(lire(s, 'salle', '')));
  const r = resume(s, passagesDe(s.id), coffre.trouver);
  const fin = Number(lire(s, 'fin', 0));
  const prevue = coffre.trouver(String(lire(s, 'prevue', '')));
  const comp = act === 'competition';   // 1.3
  const titre = comp ? nomCompetition(s) : prevue ? titrePrevue(prevue) : '';
  const infos = [date(Number(lire(s, 'debut', 0)), { weekday: 'short' }), salle ? String(lire(salle, 'nom', '')) : '', comp ? detailCompetition(s) : hm(duree(s)),
    (act === 'bloc' || act === 'voie') && r.passages ? T.journal.nbPassages(r.passages, r.ok) : '', lire(s, 'effort', 0) ? P.effort(Number(lire(s, 'effort', 0))) : ''].filter(Boolean);
  return h('button.ligne-fil', { on: { click: () => fin ? seancePassee(racine, s.id, nav.revenir) : nav.ouvrirSeance(s.id) } },
    lettreAct(act),
    h('span.corps-fil', h('b', titre || nomAct(act)), h('span.petit', infos.join(' · '))),
    prevue && rondSource(prevue),
    h('span.etat-fil', { class: fin ? 'fait' : 'en-cours' }, fin ? (lire(s, 'bilanFait', false) ? P.fait : P.aCompleter) : P.enCours),
    h('span.fleche', '›'));
}

/** La vue Semaine (P1). @param {HTMLElement} racine @param {Nav} nav */
function vueSemaine2(racine, nav) {
  const maintenant = Date.now();
  const l0 = lundi(maintenant);
  const seances = mesSeances();
  const entrees = entreesEntre(l0, PL.plusJours(l0, 7));
  const faitesSem = entrees.filter(e => e.seance && lire(e.seance, 'fin', 0));
  const prevuesSem = PL.prevuesEntre(mesPrevues(), l0, PL.plusJours(l0, 7));
  const prevuesFaites = prevuesSem.filter(p => PL.statut(p, seances) === 'faite').length;
  const attente = rappels(racine, nav);
  const salles = coffre.liste('salle');
  const ouvrirPrevue = (/** @type {Element} */ p) => fichePrevue(racine, p.id, nav.revenir, nav.ouvrirSeance);
  // les 7 jours : points pleins (fait) ou cerclés (prévu), aujourd'hui en nuit
  const auj = PL.minuit(maintenant);
  const septJours = h('div.bande-semaine', { 'aria-hidden': 'true' }, ...['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((lettre, i) => {
    const j0 = PL.plusJours(l0, i), j1 = PL.plusJours(l0, i + 1);
    const du = entrees.filter(e => e.t >= j0 && e.t < j1 + 1 && PL.minuit(e.t) === j0);
    const sources = [...new Set(du.map(e => e.prevue ?? (e.seance && coffre.trouver(String(lire(e.seance, 'prevue', ''))))).filter(Boolean).map(x => sourceDe(/** @type {Element} */ (x)).lettre))];
    return h('span.jour-bande', { class: j0 === auj ? 'aujourdhui' : '' }, h('span.lettre', lettre), h('b', String(new Date(j0).getDate())),
      h('span.points-bande', ...du.slice(0, 3).map(e => { const act = String(lire(/** @type {Element} */ (e.seance ?? e.prevue), 'activite', '')); const st = e.prevue ? PL.statut(e.prevue, seances) : ''; return h('span', { class: `${classeAct(act)} ${e.seance ? '' : st === 'sautee' || st === 'passee' ? 'saute' : 'prevu'}` }); })),
      h('span.sources-jour', sources.join('')));
  }));
  // Q331 (Red, 24/12) : Plan montre ce qui vient. Ce que la carte du jour montre déjà ne revient pas dans la
  // liste ; ce qui est fait tient en une ligne, qui mène au Carnet ; ce qui n'a pas été fait, au Mois.
  const enCoursId = seanceEnCours()?.id;
  const aVenir = entrees.filter(e => e.prevue && PL.minuit(e.t) >= auj && (PL.minuit(e.t) > auj || Boolean(enCoursId))).map(e => /** @type {Element} */ (e.prevue));
  const manquees = entrees.filter(e => e.prevue && ['sautee', 'passee'].includes(PL.statut(e.prevue, seances))).length;
  const tempsFait = hm(faitesSem.reduce((n, e) => n + duree(/** @type {Element} */ (e.seance)), 0));
  const sourcesSem = [...new Map(aVenir.map(p => { const s = sourceDe(p); return [s.lettre + s.nom, p]; })).values()];
  const pause = pauseJusqua(mesCycles());
  return [
    // 1.5.1 (N3, N4) : Mon jour, la séance du jour, puis le point de la semaine et ce qui attend
    carteMonJour(nav.revenir),
    carteDuJour(racine, nav),
    carteLundi(racine, nav.revenir),
    pause > 0 && h('section.carte', { 'data-nom': 'pause', style: 'gap:2px' }, h('b', T.recos.fin.pause(date(pause, { weekday: 'long', day: 'numeric', month: 'long' }))), h('span.petit', T.recos.fin.pauseAide)),
    attente.length > 0 && h('button.ligne-rappels', { 'data-nom': 'rappels', on: { click: () => panneau(P.aRegler(attente.length), fermer => [h('div.lignes',
      ...attente.map(x => h('button.ligne', { on: { click: () => { fermer(); x.f(); } } }, h('span.lib', x.titre, x.sous ? h('span.petit', x.sous) : null), h('span.val', '›'))))]) } },
      picto(PICTOS.alerte, { taille: 18 }), h('b', { style: 'flex:1' }, P.aRegler(attente.length)), h('span.petit.resume-rappels', attente.map(x => x.court ?? x.titre).slice(0, 2).join(' · ')), h('span.fleche', '›')),
    salles.length === 0 && seances.length === 0 && mesPrevues().length === 0 && h('section.carte', { 'data-nom': 'pour-commencer' },
      h('h2', P.pourCommencer),
      h('div.lignes.lignes-plates',
        h('button.ligne', { on: { click: () => nouvelleSalle(racine, nav.revenir) } }, picto(PICTOS.salles, { taille: 20 }), h('span.lib', P.ajouterSalle, h('span.petit', P.ajouterSalleAide)), h('span.val', '›')),
        h('button.ligne', { on: { click: () => assistant(racine, nav.revenir) } }, picto(PICTOS.plan, { taille: 20 }), h('span.lib', P.construireCycle, h('span.petit', P.construireCycleAide)), h('span.val', '›')),
        h('div.ligne', picto(PICTOS.lancer, { taille: 20 }), h('span.lib', P.premiereSeance, h('span.petit', P.premiereSeanceAide))))),
    h('section.carte', { 'data-nom': 'semaine' },
      h('div.ligne-titre-carte', h('b', P.cetteSemaine), h('span.petit', prevuesSem.length ? P.faitesSur(prevuesFaites, prevuesSem.length) : '')),
      septJours,
      sourcesSem.length > 1 && h('div.legende-sources', ...sourcesSem.map(p => h('span', rondSource(p), sourceDe(p).long))),
      aVenir.length ? h('div.lignes-semaine', ...aVenir.map(p => lignePrevue(p, seances, () => ouvrirPrevue(p))))
        : h('p.petit', { style: 'margin:0' }, P.resteVide),
      (faitesSem.length > 0 || manquees > 0) && h('div.lignes.lignes-plates',
        faitesSem.length > 0 && h('button.ligne', { 'data-nom': 'vers-carnet', on: { click: nav.carnet } }, h('span.lib', P.nFaites(faitesSem.length, tempsFait)), h('span.val', T.carnet.titre), h('span.val', '›')),
        manquees > 0 && h('button.ligne', { 'data-nom': 'vers-mois', on: { click: () => { etat.vue = 'mois'; etat.mois = 0; etat.jour = 0; nav.revenir(); } } }, h('span.lib', P.nManquees(manquees)), h('span.val', P.mois), h('span.val', '›')))),
    ...cartesCycles(racine, nav)
  ];
}

/** Les cycles en cours, une ligne chacun vers la vue Cycle (Q331, modifie Q254.4). @param {HTMLElement} racine @param {Nav} nav */
function cartesCycles(racine, nav) {
  const enCours = cyclesEnCours();
  if (!enCours.length) return [];
  const seances = mesSeances();
  return [h('div.lignes', { 'data-nom': 'cycles' }, ...enCours.map(c => {
    const e = PL.etatCycle(c, prevuesDu(c), seances);
    return h('button.ligne', { on: { click: () => { etat.vue = 'cycle'; etat.cycle = c.id; nav.revenir(); } } },
      rondSource(c), h('span.lib', nomCycle(c), h('span.petit', [`S${e.semaine + 1} / ${e.semaines}`, nomPhase(e.phase)].filter(Boolean).join(' · '))), h('span.val', P.cycle), h('span.val', '›'));
  }))];
}

/**
 * Aujourd'hui en carte nuit (P1) : la séance en cours ; sinon la séance prévue du jour (source,
 * étapes, ce qu'elle sert, ▶ Commencer, Déplacer · Modifier · Sauter) ; sinon ce qui est fait, ou rien.
 * @param {HTMLElement} racine @param {Nav} nav
 */
function carteDuJour(racine, nav) {
  const maintenant = Date.now();
  const auj = PL.minuit(maintenant);
  const seances = mesSeances();
  const enCours = seanceEnCours();
  const titreJour = P.aujourdhui(date(maintenant, { weekday: 'long', day: 'numeric', month: 'short' }));
  const prevues = PL.prevuesEntre(mesPrevues(), auj, PL.plusJours(auj, 1)).filter(p => PL.statut(p, seances) === 'aujourdhui');
  const faitesAuj = seances.filter(s => lire(s, 'fin', 0) && Number(lire(s, 'debut', 0)) >= auj);
  if (enCours) {
    const act = String(lire(enCours, 'activite', 'bloc'));
    return h('section.carte-jour', { 'data-nom': 'aujourdhui' },
      h('span.sur-nuit', titreJour),
      h('button.jour-en-cours', { on: { click: () => nav.ouvrirSeance(enCours.id) } }, h('b', P.enCoursDepuis(nomAct(act), hm(duree(enCours)))), h('span', P.reprendre)));
  }
  const p = prevues[0];
  if (p) {
    const act = String(lire(p, 'activite', 'bloc'));
    const salle = coffre.trouver(String(lire(p, 'salle', '')));
    const cycle = coffre.trouver(String(lire(p, 'cycle', '')));
    const ec = cycle ? PL.etatCycle(cycle, prevuesDu(cycle), seances) : null;
    const etapes = PL.etapesDe(p);
    const src = sourceDe(p);
    const duree = Number(lire(p, 'duree', 0));
    const planB = String(lire(p, 'planB', ''));
    const sert = cycle ? String(lire(cycle, 'objectif', '')) : '';
    const sous = [nomAct(act), salle ? String(lire(salle, 'nom', '')) : String(lire(p, 'lieu', '')), duree ? P.environ(duree) : '', lire(p, 'effort', 0) ? T.prevue.effortVise(Number(lire(p, 'effort', 0))) : '',
      ec ? P.semaineDe(Number(lire(p, 'semaine', ec.semaine)) + 1, ec.semaines) : '', ec ? nomPhase(String(ec.phases[Number(lire(p, 'semaine', ec.semaine))] ?? '')) : ''].filter(Boolean).join(' · ');
    return h('section.carte-jour.avec-prevue', { 'data-nom': 'aujourdhui' },
      h('button.zone-jour', { on: { click: () => fichePrevue(racine, p.id, nav.revenir, nav.ouvrirSeance) } },
        h('span.tete-carte-jour', h('span.sur-nuit', titreJour), h('span.source-nuit', rondSource(p), cycle ? `${src.court} · ${nomCycle(cycle)}` : src.court)),
        h('b.titre-jour', titrePrevue(p)),
        h('span.sous-jour', sous),
        etapes.length > 0 && h('ul.etapes-nuit', ...etapes.slice(0, 4).map(e => h('li', e))),
        etapes.length > 4 && h('span.sous-jour', P.etapesPlus(etapes.length - 4)),
        sert && h('span.sert', h('b', P.sert), ` ${sert}`)),
      h('button.btn.commencer-jour', { on: { click: () => demarrerSeance(s => nav.ouvrirSeance(s.id), p) } }, picto(PICTOS.lancer, { taille: 18, plein: true, trait: 1.5 }), P.commencer),
      // 1.5.1 (AU26) : l'heure de fin, si on part maintenant
      duree > 0 && h('span.sous-jour.fin-vers', P.finVers(new Date(maintenant + duree * 60_000).toLocaleTimeString('fr-BE', { hour: '2-digit', minute: '2-digit' }))),
      h('div.gestes-jour',
        h('button.btn.contour-nuit', { on: { click: () => deplacer(p, nav.revenir) } }, P.deplacer),
        h('button.btn.contour-nuit', { on: { click: () => editeurPrevue(racine, nav.revenir, { existante: p }) } }, P.modifier),
        h('button.btn.contour-nuit', { on: { click: () => sauter(p, nav.revenir) } }, P.sauter)),
      planB && h('button.ligne-plan-b', { on: { click: () => panneau(P.planB, () => [h('p', { style: 'margin:0;line-height:1.45' }, planB)]) } }, h('b', P.planB), h('span', planB)),
      ...prevues.slice(1).map(x => h('button.jour-prochaine', { 'data-nom': 'aussi-aujourdhui', on: { click: () => fichePrevue(racine, x.id, nav.revenir, nav.ouvrirSeance) } }, h('span', P.autreAujourdhui(titrePrevue(x))), h('span', '›'))));
  }
  const prochaine = PL.prevuesEntre(mesPrevues(), PL.plusJours(auj, 1), PL.plusJours(auj, 60)).find(x => PL.statut(x, seances) === 'avenir');
  return h('section.carte-jour', { 'data-nom': 'aujourdhui' },
    h('span.sur-nuit', titreJour),
    faitesAuj.length
      ? h('div.jour-fait', ...faitesAuj.map(s => h('span', P.faitAujourdhui(nomAct(String(lire(s, 'activite', 'bloc'))), hm(duree(s))))))
      : h('div.jour-vide', h('b', P.rienPrevu), h('span', P.rienPrevuAide)),
    prochaine && h('button.jour-prochaine', { on: { click: () => fichePrevue(racine, prochaine.id, nav.revenir, nav.ouvrirSeance) } },
      h('span', P.prochaine(date(Number(lire(prochaine, 'jour', 0)), { weekday: 'long', day: 'numeric' }), titrePrevue(prochaine))), h('span', '›')));
}

/** La phase (et le cycle) d'une semaine, d'après le premier cycle qui la couvre. @param {number} l lundi */
function phaseDeLaSemaine(l) {
  for (const c of mesCycles()) {
    if (Number(lire(c, 'termine', 0)) && Number(lire(c, 'termine', 0)) < l) continue;
    const d = Number(lire(c, 'debut', 0));
    const k = Math.round((l - d) / (7 * JOUR));
    const n = Number(lire(c, 'semaines', 0));
    if (k >= 0 && k < n) return { cycle: c, k, phase: String((/** @type {string[]} */ (lire(c, 'phases', [])))[k] ?? '') };
  }
  return null;
}

/** La vue Mois (P2). @param {HTMLElement} racine @param {Nav} nav */
function vueMois(racine, nav) {
  const base = new Date(); base.setDate(1); base.setHours(0, 0, 0, 0); base.setMonth(base.getMonth() + etat.mois);
  const debut = base.getTime();
  const fin = new Date(base.getFullYear(), base.getMonth() + 1, 1).getTime();
  // une autre année se déchiffre à la demande (Q246)
  const annees = [...new Set([new Date(PL.plusJours(debut, -7)).getFullYear(), base.getFullYear(), new Date(fin + 7 * JOUR).getFullYear()])];
  const fermees = annees.filter(a => !coffre.anneeOuverte(a));
  if (fermees.length) {
    Promise.all(fermees.map(a => coffre.ouvrirAnnee(a))).then(nav.revenir);
    return [h('p.aide', { role: 'status' }, P.unInstant)];
  }
  const auj = PL.minuit(Date.now());
  if (!etat.jour) etat.jour = etat.mois === 0 ? auj : debut;
  const seances = mesSeances();
  const prevues = mesPrevues();
  const aDeplacer = etat.deplacer ? coffre.trouver(etat.deplacer) : undefined;
  /** @param {number} jt */
  const deposer = (jt) => {
    const p = aDeplacer;
    etat.deplacer = '';
    if (!p || PL.minuit(Number(lire(p, 'jour', 0))) === jt) { nav.revenir(); return; }
    panneau(P.deplacerQ, fermer => [
      h('p', { style: 'margin:0' }, P.deplacerVers(titrePrevue(p), date(jt, { weekday: 'long', day: 'numeric', month: 'long' }))),
      h('div.rangee',
        h('button.btn', { on: { click: () => { fermer(); nav.revenir(); } } }, C.annuler),
        h('button.btn.principal', { on: { click: async () => { fermer(); await deplacerVers(p, jt); etat.jour = jt; nav.revenir(); } } }, P.deplacerBtn))]);
  };
  /** Q327 (Red, 24/12) : plusieurs séances prévues ce jour-là → on choisit laquelle déplacer. @param {Element[]} l @param {number} jt */
  const prendre = (l, jt) => {
    const partir = (/** @type {Element} */ x) => { etat.deplacer = x.id; etat.jour = jt; message(P.toucheArrivee); nav.revenir(); };
    if (l.length === 1) { partir(l[0]); return; }
    panneau(P.laquelle, fermer => [h('div.lignes', ...l.map(x => h('button.ligne', { on: { click: () => { fermer(); partir(x); } } },
      lettreAct(String(lire(x, 'activite', 'bloc'))), h('span.lib', titrePrevue(x), h('span.petit', sourceDe(x).long)), h('span.val', '›'))))]);
  };
  const lignes = [];
  for (let l = lundi(debut); l < fin; l = PL.plusJours(l, 7)) {
    const ph = phaseDeLaSemaine(l);
    lignes.push(h('div.ligne-cal',
      h('span.num-semaine', h('span.bande', { class: ph?.phase ?? '' }), h('span.num', ph ? `S${ph.k + 1}` : '')),
      ...Array.from({ length: 7 }, (_, i) => {
        const jt = PL.plusJours(l, i);
        if (jt < debut || jt >= fin) return h('span.jour-mois.hors');
        const f = seances.filter(s => PL.minuit(Number(lire(s, 'debut', 0))) === jt);
        const p = PL.prevuesEntre(prevues, jt, PL.plusJours(jt, 1)).filter(x => !['faite', 'en-cours'].includes(PL.statut(x, seances)));
        const deplacables = p.filter(x => !['sautee', 'passee'].includes(PL.statut(x, seances)));
        let appui = 0;
        const pts = [...f.map(s => `${classeAct(String(lire(s, 'activite', '')))} fait`), ...p.map(x => `${classeAct(String(lire(x, 'activite', '')))} ${['sautee', 'passee'].includes(PL.statut(x, seances)) ? 'saute' : 'prevu'}`)];
        return h('button.jour-mois', {
          class: [jt === auj ? 'aujourdhui' : '', jt === etat.jour ? 'choisi' : '', aDeplacer && jt !== etat.jour ? 'cible' : '', deplacables.some(x => x.id === etat.deplacer) ? 'en-deplacement' : ''].filter(Boolean).join(' '),
          'aria-label': date(jt, { weekday: 'long', day: 'numeric', month: 'long' }),
          on: {
            pointerdown: () => { if (deplacables.length && !aDeplacer) appui = window.setTimeout(() => { appui = -1; prendre(deplacables, jt); }, 600); },
            pointerup: () => { if (appui > 0) clearTimeout(appui); },
            pointerleave: () => { if (appui > 0) clearTimeout(appui); },
            contextmenu: (/** @type {Event} */ e) => e.preventDefault(),
            click: () => { if (appui === -1) { appui = 0; return; } if (aDeplacer) { deposer(jt); return; } etat.jour = jt; nav.revenir(); }
          } },
          h('b', String(new Date(jt).getDate())),
          h('span.points-jour', ...pts.slice(0, pts.length > 3 ? 2 : 3).map(c => h('span', { class: c }))), pts.length > 3 && h('b.points-plus', `+${pts.length - 2}`));
      })));
  }
  // la légende : les activités de base, et celles à soi qui sont dans ce mois
  const utilisees = new Set(entreesEntre(debut, fin).map(e => String(lire(/** @type {Element} */ (e.seance ?? e.prevue), 'activite', ''))));
  const choisies = entreesEntre(etat.jour, PL.plusJours(etat.jour, 1));
  const passe = etat.jour < auj;
  return [
    h('div.tete-mois',
      h('button.btn.petit-btn.fleche-nav', { 'aria-label': P.moisPrec, on: { click: () => { etat.mois--; etat.jour = 0; nav.revenir(); } } }, '‹'),
      h('b', date(debut, { month: 'long', year: 'numeric' })),
      h('button.btn.tonal.petit-btn', { on: { click: () => { etat.mois = 0; etat.jour = 0; nav.revenir(); } } }, P.aujourdhuiBtn),
      h('button.btn.petit-btn.fleche-nav', { 'aria-label': P.moisSuiv, on: { click: () => { etat.mois++; etat.jour = 0; nav.revenir(); } } }, '›')),
    h('section.carte.cal-mois', { 'data-nom': 'mois' },
      h('div.legende-mois',
        ...[...mesActivites().filter(a => utilisees.has(a.cle) || (!a.amoi && !a.masquee)).map(a => a.cle), ...(utilisees.has('competition') ? ['competition'] : [])].map(a => h('span', h('span.point', { class: `${classeAct(a)} fait` }), nomAct(a))),
        h('span', h('span.point.prevu'), P.legendePrevu), h('span', h('span.point.saute'), P.legendeSaute)),
      h('div.ligne-cal.entete-cal', h('span'), ...['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(x => h('span', x))),
      ...lignes,
      h('span.petit', aDeplacer ? P.toucheArrivee : P.appuiLong)),
    h('span.etiquette', date(etat.jour, { weekday: 'long', day: 'numeric', month: 'long' })),
    choisies.length
      ? h('div.lignes-semaine', ...choisies.map(e => e.seance ? ligneSeance(racine, nav, e.seance) : lignePrevue(/** @type {Element} */ (e.prevue), seances, () => fichePrevue(racine, /** @type {Element} */ (e.prevue).id, nav.revenir, nav.ouvrirSeance))))
      : h('p.petit', { style: 'margin:0' }, P.jourVide),
    h('button.btn.tonal', { on: { click: () => passe ? nouvelleSeancePassee(racine, nav.revenir) : editeurPrevue(racine, nav.revenir, { jour: etat.jour }) } }, passe ? P.ajouterPasse : P.ajouterCeJour)
  ];
}

/** La vue Cycle (P3). @param {HTMLElement} racine @param {Nav} nav */
function vueCycle(racine, nav) {
  const cycles = mesCycles();
  if (!cycles.length) return [h('section.vide', { 'data-nom': 'aucun-cycle' }, picto(PICTOS.plan, { taille: 28 }), h('b', P.aucunCycle), h('span', P.aucunCycleAide),
    h('button.btn.principal', { on: { click: () => assistant(racine, nav.revenir) } }, P.construireCycle))];
  const vivants = cycles.filter(c => PL.genreCycle(c) !== 'passe');
  const c = cycles.find(x => x.id === etat.cycle) ?? vivants.find(x => PL.genreCycle(x) === 'encours') ?? vivants[0] ?? /** @type {Element} */ (cycles.at(-1));
  const seances = mesSeances();
  const ps = prevuesDu(c);
  const e = PL.etatCycle(c, ps, seances);
  const genre = PL.genreCycle(c);
  const src = sourceDe(c);
  const passages = mesReussites();
  /** @type {import('../noyau/plan.js').Feu[]} */
  const feux = lire(c, 'feux', []);
  const etats = feux.map(f => PL.etatFeu(f, passages, coffre.trouver));
  const verts = etats.filter(x => x.atteint).length;
  const debut = Number(lire(c, 'debut', 0));
  const fin = PL.finCycle(c);
  const suivies = seances.filter(s => ps.some(p => p.id === lire(s, 'prevue', '')) && lire(s, 'fin', 0));
  const efforts = suivies.map(s => Number(lire(s, 'effort', 0))).filter(x => x > 0);
  const effort = efforts.length ? String(Math.round(efforts.reduce((a, b) => a + b, 0) / efforts.length * 10) / 10).replace('.', ',') : '—';
  const sur = (genre === 'encours' ? P.cycleEnCours : genre === 'avenir' ? P.cycleAVenir : P.cycleFini) + ' · ' + src.long;
  const ici = nav.revenir;
  const autres = cycles.filter(x => x.id !== c.id);
  return [
    vivants.length > 1 && h('div.filtres', { role: 'group', 'aria-label': P.choisirCycle }, ...vivants.map(x => h('button.puce.puce-cycle', { 'aria-pressed': String(x.id === c.id), on: { click: () => { etat.cycle = x.id; ici(); } } }, rondSource(x), nomCycle(x)))),
    h('section.carte-cycle-nuit', { 'data-nom': 'cycle' },
      h('span.sur-nuit', sur),
      h('b.titre-jour', nomCycle(c)),
      h('span.sous-jour', [P.du(jourMois(debut), date(fin - JOUR, { day: 'numeric', month: 'short' })), P.nSemaines(e.semaines), genre === 'encours' ? `S${e.semaine + 1} · ${nomPhase(e.phase)}` : ''].filter(Boolean).join(' · ')),
      lire(c, 'objectif', '') && h('span.sert', h('b', P.sert), ` ${String(lire(c, 'objectif', ''))}`),
      bandePhases(e.phases, genre === 'encours' ? e.semaine : -1),
      h('span.stats-bloc',
        h('span', h('b', `${e.faites}/${e.total}`), h('span.petit', P.seances)),
        h('span', h('b', feux.length ? `${verts} / ${feux.length}` : '—'), h('span.petit', P.feux)),
        h('span', h('b', effort), h('span.petit', P.effortMoyen))),
      // 1.5.3 (Red : « la fiche du cycle est un peu perdue là en bas »)
      h('button.btn.fiche-cycle', { 'data-nom': 'fiche-cycle', on: { click: () => ficheCycle(racine, c.id, ici) } }, picto('M5 4h14v16H5zM8 8h8M8 12h8M8 16h5', { taille: 18 }), P.ficheEtReglages, h('span', { 'aria-hidden': 'true' }, '›'))),
    semaineParSemaine(racine, nav, c, e, ps, seances),
    feux.length > 0 && h('section.carte', { 'data-nom': 'feux' }, h('div.ligne-titre-carte', h('b', C.etapes[5]), h('span.petit', `${verts} / ${feux.length}`)),
      ...feux.map((f, i) => {
        const x = etats[i];
        const texte = f.type === 'cote' ? C.feuCoteTexte(f.blocs, f.cote, f.discipline, f.lieu, f.taux) : f.type === 'objectif' ? C.feuObjectifTexte(x.texte) : f.texte;
        return f.type === 'texte'
          ? h('button.ligne-feu', { role: 'switch', 'aria-checked': String(x.atteint), on: { click: async () => { const n = feux.map((g, j) => j === i && g.type === 'texte' ? { ...g, fait: !g.fait } : g); await changer(coffre.trouver(c.id) ?? c, { feux: n }); ici(); } } },
              h('span.feu', { class: x.atteint ? 'vert' : '' }, x.atteint ? '✓' : ''), h('span.lib', texte))
          : h('div.ligne-feu', h('span.feu', { class: x.atteint ? 'vert' : '' }, x.atteint ? '✓' : ''), h('span.lib', texte), h('b', x.compte));
      })),
    h('div.lignes',
      h('button.ligne', { on: { click: () => prevoirTests(ici) } }, h('span.lettre-act.tests', { 'aria-hidden': 'true' }, 'T'), h('span.lib', T.capacites.prevoir, h('span.petit', T.tests.prevueAide)), h('span.val', '›'))),
    autres.length > 0 && h('section.carte', h('h2', P.autresCycles),
      h('div.lignes.lignes-plates', ...autres.slice().reverse().map(x => h('button.ligne', { on: { click: () => { etat.cycle = x.id; ici(); } } }, rondSource(x),
        h('span.lib', nomCycle(x), h('span.petit', `${P.du(jourMois(Number(lire(x, 'debut', 0))), jourMois(PL.finCycle(x) - JOUR))} · ${{ encours: P.cycleEnCours, avenir: P.cycleAVenir, passe: P.cycleFini }[PL.genreCycle(x)]}`)), h('span.val', '›'))))),
    h('button.carte-lien.pointilles', { on: { click: () => assistant(racine, ici) } }, h('b', { style: 'flex:1' }, P.construireCycle), h('span.fleche', '›'))
  ];
}

/**
 * « Semaine par semaine » (1.5.2, R29, Red) : une ligne fine par semaine, un petit point par séance ; la semaine touchée
 * s'ouvre avec ses séances, une seule à la fois, celle en cours ouverte au départ. La ligne touchée ne bouge pas (Q326).
 * @param {HTMLElement} racine @param {Nav} nav @param {Element} c @param {ReturnType<typeof PL.etatCycle>} e @param {Element[]} ps @param {Element[]} seances
 */
function semaineParSemaine(racine, nav, c, e, ps, seances) {
  const debut = Number(lire(c, 'debut', 0)), l0 = lundi(Date.now());
  if (etat.semaineDe !== c.id) { etat.semaineDe = c.id; etat.semaine = Array.from({ length: e.semaines }, (_, k) => PL.plusJours(debut, 7 * k)).indexOf(l0); }
  const zone = h('div.semaines-sps');
  const point = (/** @type {Element} */ p) => { const st = PL.statut(p, seances), act = String(lire(p, 'activite', 'bloc')); return h('span.point-sps', { class: `${classeAct(act)} ${st === 'faite' ? 'fait' : st === 'sautee' || st === 'passee' ? 'saute' : 'prevu'}` }); };
  const mot = (/** @type {Element} */ p) => { const st = PL.statut(p, seances); return st === 'faite' ? `✓ ${P.faiteMot}` : st === 'sautee' ? P.sautee : st === 'passee' ? P.passee : ''; };
  const dessiner = () => zone.replaceChildren(...Array.from({ length: e.semaines }, (_, k) => {
    const l = PL.plusJours(debut, 7 * k), ph = e.phases[k] ?? '', ouverte = etat.semaine === k;
    const pl = ps.filter(p => Number(lire(p, 'semaine', -1)) === k || (lire(p, 'semaine', -1) === -1 && lundi(Number(lire(p, 'jour', 0))) === l)).sort((a, b) => Number(lire(a, 'jour', 0)) - Number(lire(b, 'jour', 0)));
    const f = pl.filter(p => PL.statut(p, seances) === 'faite').length;
    return h('div.semaine-sps', { class: ouverte ? 'ouverte' : '' },
      h('button.ligne-sps', { class: l === l0 ? 'actuelle' : '', 'data-semaine': k, 'aria-expanded': String(ouverte), 'aria-label': P.semaineAria(k + 1, nomPhase(ph), f, pl.length), on: { click: () => {
        const y = () => zone.querySelector(`[data-semaine="${k}"]`)?.getBoundingClientRect().top ?? 0;
        const avant = y(); etat.semaine = ouverte ? -1 : k; dessiner(); window.scrollBy(0, y() - avant);
        /** @type {HTMLElement|null} */ (zone.querySelector(`[data-semaine="${k}"]`))?.focus({ preventScroll: true });
      } } }, h('b', `S${k + 1}`), h('span.phase-sps', { class: ph }, nomPhase(ph)), h('span.points-sps', ...pl.map(point)), h('b.compte', !pl.length ? '' : l <= l0 ? `${f}/${pl.length}` : String(pl.length)), h('span.chevron-sps', { 'aria-hidden': 'true' }, ouverte ? '▾' : '▸')),
      ouverte && h('div.seances-sps', pl.length ? pl.map(p => h('button.seance-sps', { on: { click: () => fichePrevue(racine, p.id, nav.revenir, nav.ouvrirSeance) } },
        // 1.5.3 : la pastille dit l'activité, le titre dit la séance (la même forme partout)
        lettreAct(String(lire(p, 'activite', 'bloc'))), h('span.lib', h('b', date(Number(lire(p, 'jour', 0)), { weekday: 'short', day: 'numeric' })), ` · ${titrePrevue(p)}`), h('span.petit', mot(p)), h('span.fleche', '›'))) : h('span.petit', P.rienCetteSemaine)));
  }));
  dessiner();
  return h('section.carte.semaine-par-semaine', h('div.ligne-titre-carte', h('b', P.semaineParSemaine)), zone, h('span.petit', P.legendeSemaines));
}
