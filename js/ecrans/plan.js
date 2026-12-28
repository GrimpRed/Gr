// Plan (D16, Q249 à Q251 ; 1.6 : Q471, Q472, toile page 32, W14 à W17) : l'app s'ouvre ici. Deux pages, Calendrier · Cycles.
// Calendrier : la semaine en haut ; « Voir 5 semaines » la déplie sans rien bouger au-dessus ; le jour touché s'ouvre dessous.
// Aujourd'hui : Mon jour, la séance du jour, ce qui attend, puis la suite. Appui long sur un jour prévu : le déplacer, avec les
// jours conseillés en pointillés. Cycles : la saison en haut, le cycle choisi, ses semaines, ses feux verts. « + » : ajouter.

import { envoyerSemaines, recevoirSemaines } from './semainecoach.js';
import { nomPrecis } from './zones.js';
import { h, ligneSigne, panneau, picto, PICTOS, message } from './dom.js';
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
import { affiche, P, C, date, jourMois, nomAct, nomPhase, mesSeances, mesPrevues, mesCycles, pointsJour, prevuesDu, sourceDe, rondSource, lettreAct, classeAct, titrePrevue, nomCycle } from './plancommun.js';
import { fichePrevue, editeurPrevue, lignePrevue, deplacer, deplacerVers, iso, sauter } from './prevue.js';
import { assistant, ficheCycle, ecranModeles, recevoirProgramme } from './assistant.js';
import { choisirFichier } from '../adaptateurs/fichiers.js';
import { butDeSaison, contexte as contexteCap, ficheObjectif, ficheSaison, majObjectifs, nomSaison } from './cap.js';
import { aConfirmer, avancement, cyclesDeSaison, saisonDe } from '../noyau/cap.js';
import { barrePages } from './tuiles.js';
import { nomSurUneLigne } from './moments.js';
import { mesBilans, mesObjectifs, moisSaison, signaux } from './plancommun.js';
import { prevoirTests } from './tests.js';
import { detailCompetition, nomCompetition, panneauCompetition } from './competition.js';
import { ecranSante, phraseSignal, titreSignal } from './sante.js';
import { carteLundi, propositions, phrases as phrasesReco } from './recos.js';
import { ecranFinCycle, finsADecider } from './fincycle.js';
import { pauseJusqua } from '../noyau/recos.js';
import { etatsFeux, texteFeu } from './feux.js';
import { carteReprise } from './reprise.js';
import { lignesConseils } from './conseils.js';
import { ecranProgramme } from './programme.js';
import { panneauAbimes } from './panne.js';
import { ouvrirUnFichier } from './outils.js';

/** @typedef {import('../noyau/modele.js').Element} Element */
/** @typedef {{revenir: () => void, carnet: () => void, corps: () => void, ouvrirSeance: (id: string) => void, bilan: (id: string) => void, effacer: () => Promise<void>}} Nav */

/** La page choisie et ses repères, gardés tant que l'app tourne. `decalage` : la première semaine montrée, comptée depuis celle-ci. */
const etat = { vue: /** @type {'calendrier'|'cycles'} */ ('calendrier'), vuLe: 0, decalage: 0, ouvert: false, jour: 0, cycle: '', deplacer: '', semaineDe: '', semaine: -1 };
/** Combien de semaines montre le calendrier déplié. */
const N_SEMAINES = 5;

/**
 * Ce qui attend une réponse (règle « les rappels ne s'empilent pas ») : une ligne « n à régler ».
 * 0.2 : les alertes du plan (sur l'ensemble des plans, Q251) s'y ajoutent, jamais bloquantes.
 * @param {HTMLElement} racine @param {Nav} nav
 * @returns {Array<{titre: string, court?: string, sous?: string, f: () => void}>}
 */
export function rappels(racine, nav) {
  /** @type {Array<{titre: string, court?: string, sous?: string, f: () => void}>} */
  const r = [];
  // 1.7.2 (AC9)
  const abimes = coffre.illisibles();
  if (abimes) r.push({ titre: T.abimes.titre(abimes), sous: T.abimes.sous, f: () => panneauAbimes(abimes, () => ouvrirUnFichier(racine, nav.revenir)) });
  const importants = signaux().filter(x => x.niveau === 'important');
  const demandees = douleursARedemander(coffre.liste('douleur').filter(x => x.carnet === monCarnet()));
  for (const d of demandees) {
    const zone = nomPrecis(String(lire(d, 'zone', 'autre')), String(lire(d, 'detail', '')));
    r.push({ titre: T.jour.encoreMal(zone.toLowerCase()), sous: ((/** @type {import('../noyau/surveiller.js').Signal|undefined} */ s) => s ? phraseSignal(s) : P.noteeLe(date(Number(lire(d, 'heure', 0)), { weekday: 'long' }), Number(lire(d, 'intensite', 0))))(importants.find(x => x.douleur?.id === d.id)), f: () => panneauEncoreMal(d.id, nav.revenir) });
  }
  // 1.1 (Q269) : ce qui est « important » dans À surveiller a une ligne ici
  // 1.5 (Q427) : les douleurs importantes, puis une seule ligne pour la fatigue ou la charge, qui mène à la proposition dans Data › Corps
  for (const s of importants.filter(x => x.sujet === 'douleur' && !demandees.some(d => d.id === x.douleur?.id)))   // 1.5.1 (AU15) : une seule ligne par douleur
    r.push({ titre: phraseSignal(s), court: titreSignal(s), sous: T.surveiller.titre, f: () => ecranSante(racine, nav.revenir) });
  const autre = importants.find(x => x.sujet !== 'douleur');
  if (autre) { const p = propositions().l.find(x => x.code === 'alleger'); r.push({ titre: phraseSignal(autre, !p), court: titreSignal(autre), sous: p ? phrasesReco(p).titre : T.surveiller.titre, f: nav.corps }); }
  // 1.5 (Q426.2) : un cycle qui finit attend un choix
  for (const { c, verts } of finsADecider()) r.push({ titre: T.recos.fin.rappel(nomCycle(c)), court: T.recos.fin.titre, sous: verts && Date.now() < PL.plusJours(PL.finCycle(c), -7) ? T.recos.fin.rappelVerts : T.recos.fin.rappelAide, f: () => ecranFinCycle(racine, c.id, nav.revenir) });
  const aCompleter = mesSeances().filter(s => lire(s, 'fin', 0) && !lire(s, 'bilanFait', false) && Number(lire(s, 'fin', 0)) > Date.now() - 14 * JOUR)
    .sort((a, b) => Number(lire(b, 'debut', 0)) - Number(lire(a, 'debut', 0)));
  for (const s of aCompleter) r.push({ titre: P.bilanACompleter(nomAct(String(lire(s, 'activite', 'bloc'))), date(Number(lire(s, 'debut', 0)), { weekday: 'long' })), sous: lire(s, 'finAuto', false) ? lire(s, 'falaise', false) ? P.arreteeFalaise : P.arreteeSeule : undefined, f: () => nav.bilan(s.id) });
  // 1.9 (PR4) : les conseils sur la semaine ne sont plus « à régler » ; ils ont leur ligne (conseils.js)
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

/**
 * L'onglet Plan.
 * @param {HTMLElement} racine @param {Nav} nav
 * @returns {HTMLElement[]}
 */
export function ongletPlan(racine, nav) {
  majObjectifs().catch(() => {});   // 0.3 : objectifs atteints (feux verts reliés à Cap)
  // un nouveau jour : Plan repart d'aujourd'hui, même si l'app est restée ouverte
  const auj = PL.minuit(Date.now());
  if (etat.vuLe !== auj) { if (etat.vuLe) Object.assign(etat, { vue: 'calendrier', decalage: 0, ouvert: false, jour: 0, deplacer: '' }); etat.vuLe = auj; }
  const pages = /** @type {Array<[string, string]>} */ ([['calendrier', P.calendrier], ['cycles', P.cycles]]);
  return [
    h('header.entete.avec-barre', h('div.titres', h('h1.grand', P.titre)),
      h('button.icone', { 'aria-label': P.ajouter, 'data-nom': 'ajouter', on: { click: () => panneauAjouter(racine, nav) } }, '+'),
      barrePages(P.vues, 'vues', pages, etat.vue, k => { etat.vue = /** @type {'cycles'} */ (k); etat.deplacer = ''; if (k === 'calendrier') Object.assign(etat, { decalage: 0, ouvert: false, jour: 0 }); nav.revenir(); })),
    h('div.contenu', { 'data-page': etat.vue }, etat.deplacer ? null : carteBrouillon(racine, nav), ...(etat.vue === 'cycles' ? pageCycles(racine, nav) : pageCalendrier(racine, nav)))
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
    ligne('⇄', T.semaineCoach.titre, T.semaineCoach.titreAide, () => { fermer(); panneau(T.semaineCoach.titre, f2 => [h('div.lignes',
      h('button.ligne', { 'data-nom': 'semaine-envoyer', on: { click: () => { f2(); envoyerSemaines(); } } }, h('span.lib', T.semaineCoach.envoyer, h('span.petit', T.semaineCoach.envoyerSous)), h('span.val', '›')),
      h('button.ligne', { 'data-nom': 'semaine-recevoir', on: { click: () => { f2(); void recevoirSemaines(racine, nav.revenir); } } }, h('span.lib', T.semaineCoach.recevoir, h('span.petit', T.semaineCoach.recevoirSous)), h('span.val', '›')))]); }),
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

/** « février 2027 », ou « févr. – mars 2027 » à cheval. @param {number} de @param {number} a dernier jour */
export function titreCal(de, a) {
  const x = new Date(de), y = new Date(a), grand = (/** @type {string} */ t) => t.slice(0, 1).toUpperCase() + t.slice(1);
  if (x.getMonth() === y.getMonth() && x.getFullYear() === y.getFullYear()) return grand(date(de, { month: 'long', year: 'numeric' }));
  if (x.getFullYear() !== y.getFullYear()) return grand(`${date(de, { month: 'short', year: 'numeric' })} – ${date(a, { month: 'short', year: 'numeric' })}`);
  return grand(`${date(de, { month: 'long' })} – ${date(a, { month: 'long', year: 'numeric' })}`);
}

/**
 * La page Calendrier (W14 à W16). @param {HTMLElement} racine @param {Nav} nav
 * @returns {Array<HTMLElement|false|null>}
 */
function pageCalendrier(racine, nav) {
  const auj = PL.minuit(Date.now());
  const l0 = PL.plusJours(lundi(auj), 7 * etat.decalage), n = etat.ouvert ? N_SEMAINES : 1, fin = PL.plusJours(l0, 7 * n);
  // une autre année se déchiffre à la demande (Q246)
  const fermees = [...new Set([new Date(l0).getFullYear(), new Date(fin).getFullYear()])].filter(a => !coffre.anneeOuverte(a));
  if (fermees.length) {
    const attente = h('p.aide', { role: 'status' }, P.unInstant);
    // 1.7.2 (AC23) : seulement si on est resté ici ; sinon l'app ne change pas d'écran toute seule
    Promise.all(fermees.map(a => coffre.ouvrirAnnee(a))).then(() => { if (attente.isConnected) nav.revenir(); }).catch(() => {});
    return [attente];
  }
  if (!etat.jour || etat.jour < l0 || etat.jour >= fin) etat.jour = auj >= l0 && auj < fin ? auj : l0;
  const p = etat.deplacer ? coffre.trouver(etat.deplacer) : undefined;
  if (!p) etat.deplacer = '';
  return [calendrier(nav, l0, n, p), ...(p ? enDeplacement(nav, p) : etat.jour === auj ? pageAujourdhui(racine, nav) : pageJour(racine, nav))];
}

/**
 * Le calendrier : une semaine, ou cinq. La ligne d'une semaine commence par S1, S2… sur la couleur de sa phase ; la toucher mène au cycle.
 * @param {Nav} nav @param {number} l0 premier lundi @param {number} n semaines @param {Element|undefined} aDeplacer
 */
function calendrier(nav, l0, n, aDeplacer) {
  const auj = PL.minuit(Date.now()), seances = mesSeances(), fin = PL.plusJours(l0, 7 * n), prevues = PL.prevuesEntre(mesPrevues(), l0, fin);
  const vivantes = mesPrevues().filter(x => !['sautee', 'passee'].includes(PL.statut(x, seances)) && x.id !== aDeplacer?.id), depart = aDeplacer ? PL.minuit(Number(lire(aDeplacer, 'jour', 0))) : 0;
  const conseilles = aDeplacer ? PL.joursConseilles(depart, new Set([...vivantes.map(x => PL.minuit(Number(lire(x, 'jour', 0)))), ...seances.map(s => PL.minuit(Number(lire(s, 'debut', 0))))]), auj) : [];
  /** Q327 : plusieurs séances prévues ce jour-là → on choisit laquelle déplacer. @param {Element[]} l @param {number} jt */
  const prendre = (l, jt) => {
    const partir = (/** @type {Element} */ x) => { etat.deplacer = x.id; etat.jour = jt; etat.ouvert = true; nav.revenir(); };
    if (l.length === 1) { partir(l[0]); return; }
    panneau(P.laquelle, fermer => [h('div.lignes', ...l.map(x => h('button.ligne', { on: { click: () => { fermer(); partir(x); } } }, lettreAct(String(lire(x, 'activite', 'bloc'))), h('span.lib', titrePrevue(x), h('span.petit', sourceDe(x).long)), h('span.val', '›'))))]);
  };
  const jour = (/** @type {number} */ jt) => {
    const f = seances.filter(s => PL.minuit(Number(lire(s, 'debut', 0))) === jt), pr = prevues.filter(x => PL.minuit(Number(lire(x, 'jour', 0))) === jt && !['faite', 'en-cours'].includes(PL.statut(x, seances)));
    const saute = (/** @type {Element} */ x) => ['sautee', 'passee'].includes(PL.statut(x, seances)), libres = pr.filter(x => !saute(x));
    const pts = [...f.map(s => `${classeAct(String(lire(s, 'activite', '')))} fait`), ...pr.map(x => `${classeAct(String(lire(x, 'activite', '')))} ${saute(x) ? 'saute' : 'prevu'}`)];
    const mots = [f.length ? P.nFaitesCourt(f.length) : '', libres.length ? P.nPrevues(libres.length) : '', pr.length > libres.length ? P.nManquees(pr.length - libres.length) : ''].filter(Boolean).join(', ');
    let appui = 0;
    const laisser = () => { if (appui > 0) { clearTimeout(appui); appui = 0; } };
    return h('button.jour-mois', {
      class: [jt === auj ? 'aujourdhui' : '', jt === (aDeplacer ? depart : etat.jour) ? 'choisi' : '', conseilles.includes(jt) ? 'conseille' : ''].filter(Boolean).join(' '), 'data-jour': iso(jt),
      'aria-pressed': String(jt === etat.jour), 'aria-label': [date(jt, { weekday: 'long', day: 'numeric', month: 'long' }), mots, conseilles.includes(jt) ? P.conseille : ''].filter(Boolean).join(', '),
      on: {
        pointerdown: () => { if (libres.length && !aDeplacer) appui = window.setTimeout(() => { appui = -1; prendre(libres, jt); }, 600); },
        pointerup: laisser, pointerleave: laisser, pointercancel: laisser, contextmenu: (/** @type {Event} */ e) => e.preventDefault(),
        click: () => { if (appui === -1) { appui = 0; return; } if (aDeplacer) { deposer(nav, aDeplacer, jt); return; } etat.jour = jt; nav.revenir(); }
      } },
      h('b', String(new Date(jt).getDate())), pointsJour(pts));
  };
  const lignes = Array.from({ length: n }, (_, k) => {
    const l = PL.plusJours(l0, 7 * k), ph = phaseDeLaSemaine(l);
    return h('div.ligne-cal', ph ? h('button.num-semaine', { 'aria-label': `${nomCycle(ph.cycle)}, S${ph.k + 1}${ph.phase ? `, ${nomPhase(ph.phase)}` : ''}`, on: { click: () => { etat.vue = 'cycles'; etat.cycle = ph.cycle.id; etat.deplacer = ''; nav.revenir(); } } }, h('span.num-phase', { class: ph.phase }, `S${ph.k + 1}`)) : h('span.num-semaine'),
      ...Array.from({ length: 7 }, (_x, i) => jour(PL.plusJours(l, i))));
  });
  const sauter_ = (/** @type {number} */ sens) => () => { const d = sens * (etat.ouvert ? N_SEMAINES : 1); etat.decalage += d; if (!aDeplacer) etat.jour = 0; nav.revenir(); };
  const ici = auj >= l0 && auj < fin;
  return h('section.carte.cal-mois', { 'data-nom': 'calendrier', class: etat.ouvert ? 'ouvert' : '' },
    h('div.tete-mois', h('button.fleche-nav', { 'aria-label': etat.ouvert ? P.semainesAvant : P.semaineAvant, on: { click: sauter_(-1) } }, '‹'), h('b', titreCal(l0, PL.plusJours(fin, -1))),
      h('button.fleche-nav', { 'aria-label': etat.ouvert ? P.semainesApres : P.semaineApres, on: { click: sauter_(1) } }, '›')),
    h('div.ligne-cal.entete-cal', { 'aria-hidden': 'true' }, h('span'), ...['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(x => h('span', x))),
    ...lignes,
    h('div.pied-cal', !ici && !aDeplacer && h('button.btn-texte', { 'data-nom': 'retour-aujourdhui', on: { click: () => { etat.decalage = 0; etat.jour = auj; nav.revenir(); } } }, P.aujourdhuiBtn),
      h('button.btn-texte', { 'data-nom': 'deplier', 'aria-expanded': String(etat.ouvert), on: { click: () => { etat.ouvert = !etat.ouvert; if (!etat.ouvert && !aDeplacer) { // en repliant, on garde la semaine du jour choisi
        etat.decalage = Math.round((lundi(etat.jour) - lundi(auj)) / (7 * JOUR)); } nav.revenir(); } } }, etat.ouvert ? P.uneSemaine : P.voirN(N_SEMAINES), picto(PICTOS.chevron, { taille: 16, trait: 2.6, classe: etat.ouvert ? 'retourne' : '' }))));
}

/** Poser la séance prise sur un autre jour, après un oui. @param {Nav} nav @param {Element} p @param {number} jt */
function deposer(nav, p, jt) {
  if (PL.minuit(Number(lire(p, 'jour', 0))) === jt) { etat.deplacer = ''; nav.revenir(); return; }
  panneau(P.deplacerQ, fermer => [h('p', { style: 'margin:0' }, P.deplacerVers(titrePrevue(p), date(jt, { weekday: 'long', day: 'numeric', month: 'long' }))),
    h('div.rangee', h('button.btn', { on: { click: fermer } }, C.annuler), h('button.btn.principal', { on: { click: async () => { fermer(); etat.deplacer = ''; await deplacerVers(p, jt); etat.jour = jt; nav.revenir(); } } }, P.deplacerBtn))]);
}

/** W16 : la séance prise, et ce que veulent dire les pointillés. @param {Nav} nav @param {Element} p */
function enDeplacement(nav, p) {
  return [h('section.carte-jour.carte-deplacer', { 'data-nom': 'deplacement', role: 'status' }, lettreAct(String(lire(p, 'activite', 'bloc'))), h('span.lib', h('b', `${titrePrevue(p)} · ${date(Number(lire(p, 'jour', 0)), { weekday: 'long', day: 'numeric' })}`), h('span', P.nouveauJour)),
    h('button.btn.contour-nuit', { 'data-nom': 'annuler-deplacement', on: { click: () => { etat.deplacer = ''; nav.revenir(); } } }, C.annuler)),
  h('div.rappel.pointilles-aide', h('span', h('b', P.jourConseille), ` : ${P.jourConseilleAide}`))];
}

/** Un autre jour qu'aujourd'hui (W15). @param {HTMLElement} racine @param {Nav} nav */
function pageJour(racine, nav) {
  const seances = mesSeances(), l = entreesEntre(etat.jour, PL.plusJours(etat.jour, 1)), passe = etat.jour < PL.minuit(Date.now());
  return [h('section.carte', { 'data-nom': 'jour' }, h('h2', { 'data-nom': 'jour-choisi' }, majuscule(date(etat.jour, { weekday: 'long', day: 'numeric', month: 'long' }))),
    l.length ? h('div.lignes-semaine', ...l.map(e => e.seance ? ligneSeance(racine, nav, e.seance) : lignePrevue(/** @type {Element} */ (e.prevue), seances, () => fichePrevue(racine, /** @type {Element} */ (e.prevue).id, nav.revenir, nav.ouvrirSeance)))) : h('p.petit', { style: 'margin:0' }, P.jourVide),
    h('button.btn.ajout', { 'data-nom': 'prevoir-jour', on: { click: () => passe ? nouvelleSeancePassee(racine, nav.revenir) : editeurPrevue(racine, nav.revenir, { jour: etat.jour }) } }, passe ? P.ajouterPasse : P.prevoirJour))];
}
const majuscule = (/** @type {string} */ t) => t.slice(0, 1).toUpperCase() + t.slice(1);

/** Aujourd'hui (W14) : Mon jour, la séance du jour, ce qui attend, puis la suite de la semaine. @param {HTMLElement} racine @param {Nav} nav @returns {Array<HTMLElement|false|null>} */
function pageAujourdhui(racine, nav) {
  const maintenant = Date.now(), auj = PL.minuit(maintenant), l0 = lundi(maintenant), seances = mesSeances();
  const prevuesSem = PL.prevuesEntre(mesPrevues(), l0, PL.plusJours(l0, 7)), faites = prevuesSem.filter(p => PL.statut(p, seances) === 'faite').length;
  const attente = rappels(racine, nav), salles = coffre.liste('salle'), pause = pauseJusqua(mesCycles());
  // Q331 : ce que la carte du jour montre déjà ne revient pas dans la suite
  const aVenir = PL.prevuesEntre(mesPrevues(), auj, PL.plusJours(l0, 7)).filter(p => ['aujourdhui', 'avenir'].includes(PL.statut(p, seances)) && (PL.minuit(Number(lire(p, 'jour', 0))) > auj || Boolean(seanceEnCours())));
  return [
    h('section.carte', { 'data-nom': 'jour' }, h('h2', { 'data-nom': 'jour-choisi' }, P.aujourdhuiJour(date(auj, { weekday: 'long', day: 'numeric' }))), carteMonJour(nav.revenir)),
    carteReprise(racine, nav.revenir),   // avant la séance du jour : elle peut l'alléger
    carteDuJour(racine, nav),
    carteLundi(racine, nav.revenir),
    pause > 0 && h('section.carte', { 'data-nom': 'pause', style: 'gap:2px' }, h('b', T.recos.fin.pause(date(pause, { weekday: 'long', day: 'numeric', month: 'long' }))), h('span.petit', T.recos.fin.pauseAide)),
    attente.length > 0 && h('button.ligne-rappels', { 'data-nom': 'rappels', on: { click: () => panneau(P.aRegler(attente.length), fermer => [h('div.lignes',
      ...attente.map(x => h('button.ligne', { on: { click: () => { fermer(); x.f(); } } }, h('span.lib', x.titre, x.sous ? h('span.petit', x.sous) : null), h('span.val', '›'))))]) } },
      picto(PICTOS.alerte, { taille: 18 }), h('b', { style: 'flex:1' }, P.aRegler(attente.length)), h('span.petit.resume-rappels', attente.map(x => x.court ?? x.titre).slice(0, 2).join(' · ')), h('span.fleche', '›')),
    ...lignesConseils(nav.revenir),
    salles.length === 0 && seances.length === 0 && mesPrevues().length === 0 && h('section.carte', { 'data-nom': 'pour-commencer' },
      h('h2', P.pourCommencer),
      h('div.lignes.lignes-plates',
        h('button.ligne', { on: { click: () => nouvelleSalle(racine, nav.revenir) } }, picto(PICTOS.salles, { taille: 20 }), h('span.lib', P.ajouterSalle, h('span.petit', P.ajouterSalleAide)), h('span.val', '›')),
        h('button.ligne', { on: { click: () => assistant(racine, nav.revenir) } }, picto(PICTOS.plan, { taille: 20 }), h('span.lib', P.construireCycle, h('span.petit', P.construireCycleAide)), h('span.val', '›')),
        h('div.ligne', picto(PICTOS.lancer, { taille: 20 }), h('span.lib', P.premiereSeance, h('span.petit', P.premiereSeanceAide))))),
    prevuesSem.length > 0 && h('section.carte', { 'data-nom': 'semaine', style: 'gap:4px' }, h('h2', P.ensuite, h('span.petit', P.faitesSur(faites, prevuesSem.length))),
      aVenir.length ? h('div.lignes-semaine', ...aVenir.map(p => lignePrevue(p, seances, () => fichePrevue(racine, p.id, nav.revenir, nav.ouvrirSeance)))) : h('p.petit', { style: 'margin:0' }, P.resteVide))
  ];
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
  const prevues = PL.prevuesEntre(mesPrevues(), auj, PL.plusJours(auj, 1)).filter(p => PL.statut(p, seances) === 'aujourdhui');
  const faitesAuj = seances.filter(s => lire(s, 'fin', 0) && Number(lire(s, 'debut', 0)) >= auj);
  if (enCours) {
    const act = String(lire(enCours, 'activite', 'bloc'));
    return h('section.carte-jour', { 'data-nom': 'aujourdhui' },
      h('button.jour-en-cours', { on: { click: () => nav.ouvrirSeance(enCours.id) } }, h('b', P.enCoursDepuis(nomAct(act), hm(duree(enCours)))), h('span', P.reprendre)));
  }
  const p = prevues[0];
  if (p) {
    const act = String(lire(p, 'activite', 'bloc'));
    const salle = coffre.trouver(String(lire(p, 'salle', '')));
    const cycle = coffre.trouver(String(lire(p, 'cycle', '')));
    const ec = cycle ? PL.etatCycle(cycle, prevuesDu(cycle), seances) : null;
    const etapes = PL.etapesDe(p), parties = /** @type {unknown[]} */ (lire(p, 'parties', []));
    const src = sourceDe(p);
    const duree = Number(lire(p, 'duree', 0));
    const planB = String(lire(p, 'planB', ''));
    const sert = cycle ? String(lire(cycle, 'objectif', '')) : '';
    // 1.8 (STYLE-FINAL §4) : le nom en grand, où on en est, puis trois chiffres ; le lieu et le reste se lisent dans la fiche
    const sous = ec ? [P.semaineSur(Number(lire(p, 'semaine', ec.semaine)) + 1, ec.semaines), nomPhase(String(ec.phases[Number(lire(p, 'semaine', ec.semaine))] ?? ''))].filter(Boolean).join(' · ') : [nomAct(act), salle ? String(lire(salle, 'nom', '')) : String(lire(p, 'lieu', ''))].filter(Boolean).join(' · ');
    const n = parties.length || etapes.length, fin = duree ? new Date(maintenant + duree * 60_000).toLocaleTimeString('fr-BE', { hour: '2-digit', minute: '2-digit' }) : '';
    const chiffre = (/** @type {string} */ v, /** @type {string} */ lib) => h('span', h('b', v), lib);
    return h('section.carte-jour.avec-prevue.relief', { 'data-nom': 'aujourdhui' },
      h('button.zone-jour', { on: { click: () => fichePrevue(racine, p.id, nav.revenir, nav.ouvrirSeance) } },
        nomSurUneLigne(titrePrevue(p)),
        h('span.haut-seance', lettreAct(act), h('span.lib', sous), src.coach && rondSource(p), h('span.fleche', { 'aria-hidden': 'true' }, '›')),
        (duree > 0 || n > 0) && h('span.trois-chiffres', duree > 0 && chiffre(T.dureeTexte(duree), P.dureeMot), n > 0 && chiffre(String(n), parties.length ? P.partiesMot(n) : P.etapesMot(n)), fin && chiffre(fin, P.finPrevue)),
        sert && h('span.sert', h('b', P.sert), ` ${sert}`)),
      h('button.btn.commencer-jour', { on: { click: () => demarrerSeance(s => nav.ouvrirSeance(s.id), p) } }, picto(PICTOS.lancer, { taille: 18, plein: true, trait: 1.5 }), P.commencer),
      h('div.gestes-jour',
        h('button.btn.contour-nuit', { on: { click: () => deplacer(p, nav.revenir) } }, P.deplacer),
        h('button.btn.contour-nuit', { on: { click: () => editeurPrevue(racine, nav.revenir, { existante: p }) } }, P.modifier),
        h('button.btn.contour-nuit', { on: { click: () => sauter(p, nav.revenir) } }, P.sauter)),
      planB && h('button.ligne-plan-b', { on: { click: () => panneau(P.planB, () => [h('p', { style: 'margin:0;line-height:1.45' }, planB)]) } }, h('b', P.planB), h('span', planB)),
      ...prevues.slice(1).map(x => h('button.jour-prochaine', { 'data-nom': 'aussi-aujourdhui', on: { click: () => fichePrevue(racine, x.id, nav.revenir, nav.ouvrirSeance) } }, h('span', P.autreAujourdhui(titrePrevue(x))), h('span', '›'))));
  }
  const prochaine = PL.prevuesEntre(mesPrevues(), PL.plusJours(auj, 1), PL.plusJours(auj, 60)).find(x => PL.statut(x, seances) === 'avenir');
  return h('section.carte-jour', { 'data-nom': 'aujourdhui' },
    faitesAuj.length
      ? h('div.jour-fait', ...faitesAuj.map(s => h('button.jour-prochaine', { on: { click: () => seancePassee(racine, s.id, nav.revenir) } }, h('span', P.faitAujourdhui(nomAct(String(lire(s, 'activite', 'bloc'))), hm(duree(s)))), h('span', { 'aria-hidden': 'true' }, '›'))))
      : h('div.jour-vide', h('b', P.rienPrevu), h('span', P.rienPrevuAide)),
    prochaine && h('button.jour-prochaine', { on: { click: () => fichePrevue(racine, prochaine.id, nav.revenir, nav.ouvrirSeance) } },
      h('span', P.prochaine(date(Number(lire(prochaine, 'jour', 0)), { weekday: 'long', day: 'numeric' }), titrePrevue(prochaine))), h('span', '›')));
}

/** La phase (et le cycle) d'une semaine, d'après le premier cycle qui la couvre. @param {number} l lundi */
export function phaseDeLaSemaine(l) {
  for (const c of mesCycles()) {
    if (Number(lire(c, 'termine', 0)) && Number(lire(c, 'termine', 0)) < l) continue;
    const d = Number(lire(c, 'debut', 0));
    const k = Math.round((l - d) / (7 * JOUR));
    const n = Number(lire(c, 'semaines', 0));
    if (k >= 0 && k < n) return { cycle: c, k, phase: String((/** @type {string[]} */ (lire(c, 'phases', [])))[k] ?? '') };
  }
  return null;
}

/**
 * La saison, en haut de Cycles (W17, dessiné avec Red) : une case violette par cycle, « Fini ✓ », « En cours », « À venir » ou « À créer ».
 * @param {HTMLElement} racine @param {Nav} nav @param {Element|undefined} choisi
 */
function carteSaison(racine, nav, choisi) {
  const m = moisSaison(), s = saisonDe(choisi ? Math.max(Number(lire(choisi, 'debut', 0)), 0) : Date.now(), m), l = cyclesDeSaison(mesCycles(), s), but = butDeSaison(s);
  const bilans = l.filter(c => String(lire(c, 'bilan', '')).trim()).length + mesBilans().filter(b => Number(lire(b, 'saison', 0)) === s.nom && String(lire(b, 'horizon', 'saison')) === 'saison').length;
  const mois = (/** @type {Element} */ c) => { const a = Number(lire(c, 'debut', 0)), b = PL.finCycle(c) - JOUR / 2, f = (/** @type {number} */ t) => date(t, { month: 'short' }); return f(a) === f(b) ? f(a) : `${f(a)}-${f(b)}`; };
  const av = but ? avancement(but, contexteCap()) : null, compte = !av?.evalue ? '' : av.criteres.length === 1 ? av.criteres[0].compte : `${av.criteres.filter(c => c.atteint).length} / ${av.criteres.length}`;
  return h('section.carte.carte-auber.carte-saison', { 'data-nom': 'saison' },
    h('button.tete-saison', { 'data-nom': 'ouvrir-saison', on: { click: () => ficheSaison(racine, s.nom, nav.revenir) } },
      h('span.nom-saison', h('b', P.saisonDe(nomSaison(s.nom))), h('span.fleche', { 'aria-hidden': 'true' }, '›')),
      but && h('span.ligne-but', picto('M6 21V4h12l-3 4 3 4H6', { taille: 17, trait: 2.2 }), h('b.lib', String(lire(but, 'titre', ''))), compte && h('b', compte)), av?.evalue && h('span.barre-obj.epaisse', { 'aria-hidden': 'true' }, h('span', { style: `width:${Math.round(Math.min(1, av.part) * 100)}%` })),
      bilans > 0 && h('span.petit', P.nBilans(bilans))),
    l.length ? h('div.cases-saison', ...l.map(c => {
      const g = PL.genreCycle(c), vide = Boolean(lire(c, 'aConstruire', false)), k = vide ? 'acreer' : g, mot = vide ? P.aCreer : g === 'passe' ? P.finiMot : g === 'encours' ? P.enCoursMot : P.aVenirMot;
      return h('button.case-cycle', { class: k, 'aria-pressed': String(c.id === choisi?.id), 'aria-label': `${nomCycle(c)}, ${mot}, ${mois(c)}`, on: { click: () => { etat.cycle = c.id; nav.revenir(); } } }, h('span.etat', mot), h('b', nomCycle(c)), h('span.mois', mois(c)));
    })) : h('p.petit', { style: 'margin:0' }, P.saisonVide));
}

/** La page Cycles (W17). @param {HTMLElement} racine @param {Nav} nav */
function pageCycles(racine, nav) {
  const cycles = mesCycles(), ici = nav.revenir;
  const construire = h('section.carte', { 'data-nom': 'construire' }, h('h2', P.construire), ligneSigne(PICTOS.plan, P.unCycle, P.unCycleAide, () => assistant(racine, ici), { nom: 'construire-cycle' }), ligneSigne(PICTOS.cap, P.monProgramme, P.monProgrammeAide, () => ecranProgramme(racine, ici), { nom: 'mon-programme' }));
  if (!cycles.length) return [carteSaison(racine, nav, undefined), h('section.vide', { 'data-nom': 'aucun-cycle' }, picto(PICTOS.plan, { taille: 28 }), h('b', P.aucunCycle), h('span', P.aucunCycleAide),
    h('button.btn.principal', { on: { click: () => assistant(racine, nav.revenir) } }, P.construireCycle))];
  const vivants = cycles.filter(c => PL.genreCycle(c) !== 'passe');
  const c = cycles.find(x => x.id === etat.cycle) ?? vivants.find(x => PL.genreCycle(x) === 'encours') ?? vivants[0] ?? /** @type {Element} */ (cycles.at(-1));
  const seances = mesSeances(), ps = prevuesDu(c), e = PL.etatCycle(c, ps, seances), genre = PL.genreCycle(c), src = sourceDe(c), vide = Boolean(lire(c, 'aConstruire', false));
  const debut = Number(lire(c, 'debut', 0)), fin = PL.finCycle(c), x = etatsFeux(c);
  const suivies = seances.filter(s => ps.some(p => p.id === lire(s, 'prevue', '')) && lire(s, 'fin', 0));
  const efforts = suivies.map(s => Number(lire(s, 'effort', 0))).filter(v => v > 0);
  const effort = efforts.length ? String(Math.round(efforts.reduce((a, b) => a + b, 0) / efforts.length * 10) / 10).replace('.', ',') : '—';
  const saison = cyclesDeSaison(cycles, saisonDe(debut, moisSaison())), autres = cycles.filter(y => !saison.includes(y));
  const mot = vide ? P.aCreer : genre === 'encours' ? P.cycleEnCours : genre === 'avenir' ? P.cycleAVenir : P.cycleFini;
  return [
    carteSaison(racine, nav, c),
    h('section.carte-lilas.carte-cycle', { 'data-nom': 'cycle' },
      h('span.sur-nuit', [mot, src.coach ? src.long : '', P.du(jourMois(debut), jourMois(fin - JOUR))].filter(Boolean).join(' · ')),
      h('b.titre-jour', nomCycle(c)),
      h('span.sous-jour', genre === 'encours' && !vide ? P.surSemaines(e.semaine + 1, e.semaines, nomPhase(e.phase)) : P.nSemaines(e.semaines)),
      lire(c, 'objectif', '') && h('span.sert', h('b', P.sert), ` ${String(lire(c, 'objectif', ''))}`),
      !vide && h('span.stats-bloc',
        h('span', h('b', `${e.faites} / ${e.total}`), h('span.petit', P.seances)),
        h('span', h('b', x.feux.length ? `${x.verts} / ${x.feux.length}` : '—'), h('span.petit', P.feux)),
        h('span', h('b', effort), h('span.petit', P.effortMoyen))),
      vide ? h('button.btn.principal', { 'data-nom': 'construire-celui-ci', on: { click: () => assistant(racine, ici, { cycle: c, etape: 0 }) } }, P.construireCelui)
        : h('button.btn', { 'data-nom': 'fiche-cycle', on: { click: () => ficheCycle(racine, c.id, ici) } }, P.ficheEtReglages, ' ›')),
    !vide && semaineParSemaine(racine, nav, c, e, ps, seances),
    x.feux.length > 0 && h('section.carte', { 'data-nom': 'feux', style: 'gap:2px' }, h('h2', C.etapes[5], h('span.petit', P.surN(x.verts, x.feux.length))),
      ...x.feux.map((f, i) => { const y = x.etats[i], sous = [f.type !== 'texte' ? y.compte : '', x.feux.length > 1 && x.regle ? f.obligatoire ? T.programme.obligatoire : T.programme.facultatif : ''].filter(Boolean).join(' · ');
        const dedans = [h('span.feu', { class: y.atteint ? 'vert' : '', 'aria-hidden': 'true' }, y.atteint ? '✓' : ''), h('span.lib', texteFeu(f), sous && h('span.petit', sous))];
        return f.type === 'texte' ? h('button.ligne-feu', { role: 'switch', 'aria-checked': String(y.atteint), on: { click: async () => { const n = x.feux.map((g, j) => j === i && g.type === 'texte' ? { ...g, fait: !g.fait } : g); await changer(coffre.trouver(c.id) ?? c, { feux: n }); ici(); } } }, ...dedans)
          : h('div.ligne-feu', { 'aria-label': `${texteFeu(f)} : ${sous}${y.atteint ? ' ✓' : ''}`, role: 'group' }, ...dedans); }),
      x.regle && h('span.petit', { 'data-nom': 'regle-tenue' }, x.tenue ? `✓ ${T.programme.regleTenue}` : T.programme.reglePas)),
    construire,
    autres.length > 0 && h('section.carte', { 'data-nom': 'autres-cycles', style: 'gap:4px' }, h('h2', P.autresCycles),
      h('div.lignes.lignes-plates', ...autres.slice().reverse().map(y => h('button.ligne', { on: { click: () => { etat.cycle = y.id; ici(); } } }, rondSource(y),
        h('span.lib', nomCycle(y), h('span.petit', `${P.du(jourMois(Number(lire(y, 'debut', 0))), date(PL.finCycle(y) - JOUR, { day: 'numeric', month: 'short', year: 'numeric' }))} · ${{ encours: P.cycleEnCours, avenir: P.cycleAVenir, passe: P.cycleFini }[PL.genreCycle(y)]}`)), h('span.val', '›')))))
  ];
}

/**
 * « Semaine par semaine » (1.5.2, R29 ; 1.6, W17) : une ligne par semaine, sa phase en couleur, faites sur prévues ; la semaine touchée
 * s'ouvre avec ses séances, une seule à la fois, celle en cours ouverte au départ. La ligne touchée ne bouge pas (Q326).
 * @param {HTMLElement} racine @param {Nav} nav @param {Element} c @param {ReturnType<typeof PL.etatCycle>} e @param {Element[]} ps @param {Element[]} seances
 */
function semaineParSemaine(racine, nav, c, e, ps, seances) {
  const debut = Number(lire(c, 'debut', 0)), l0 = lundi(Date.now());
  if (etat.semaineDe !== c.id) { etat.semaineDe = c.id; etat.semaine = Array.from({ length: e.semaines }, (_, k) => PL.plusJours(debut, 7 * k)).indexOf(l0); }
  const zone = h('div.semaines-sps');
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
      } } }, h('span.num-phase', { class: ph }, `S${k + 1}`), h('span.lib', [nomPhase(ph), l === l0 ? P.enCours : ''].filter(Boolean).join(' · ')), h('b.compte', pl.length ? `${f} / ${pl.length}` : ''), h('span.chevron-sps', { 'aria-hidden': 'true' }, ouverte ? '▾' : '▸')),
      ouverte && h('div.seances-sps', pl.length ? pl.map(p => h('button.seance-sps', { on: { click: () => fichePrevue(racine, p.id, nav.revenir, nav.ouvrirSeance) } },
        // 1.5.3 : la pastille dit l'activité, le titre dit la séance (la même forme partout)
        lettreAct(String(lire(p, 'activite', 'bloc'))), h('span.lib', h('b', date(Number(lire(p, 'jour', 0)), { weekday: 'short', day: 'numeric' })), ` · ${titrePrevue(p)}`), h('span.petit', mot(p)), h('span.fleche', '›'))) : h('span.petit', P.rienCetteSemaine)));
  }));
  dessiner();
  return h('section.carte.semaine-par-semaine', h('div.ligne-titre-carte', h('b', P.semaineParSemaine)), zone);
}
