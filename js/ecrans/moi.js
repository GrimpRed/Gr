// Moi (1.1, D16, Q268) : l'athlète, du général au détail. Son ⋯ ouvre Outils (Q272) :
// Mes données (carte nuit quand une sauvegarde est due, sinon une ligne verte),
// Lieux, Mon profil, Réglages, Aide.

import { h, afficher, panneau, picto, PICTOS, message } from './dom.js';
import { T } from '../textes.js';
import * as coffre from '../stockage/coffre.js';
import * as fichiers from '../adaptateurs/fichiers.js';
import { choisirPhoto } from '../adaptateurs/photo.js';
import { monCarnet, proprietaire, changer } from '../session.js';
import { lire } from '../noyau/modele.js';
import { duree, JOUR, niveauConsolide } from '../noyau/calculs.js';
import { ecrire, motCapacites, profil as profilDe, valeurs } from '../noyau/capacites.js';
import { motDe, suitesEnCours } from '../noyau/surveiller.js';
import { affiche, date, mesActivites, mesDouleurs, mesEpisodes, mesExercices, mesMesures, mesReussites, mesSeances, mesTests, pastilleMot, signaux, touteLaCarriere } from './plancommun.js';
import { ecranEtat, ecranSante, pointsJour } from './sante.js';
import { dessinProfil, ecranBatterie, ecranCapacites, prochaineJournee } from './capacites.js';
import { ecranBibliotheque } from './bibliotheque.js';
import { ecranStats, maRegle, resumeStats } from './stats.js';
import { ecranCoachs, resumeCoachs } from './coachs.js';
import { carteSurveiller } from './recos.js';
import { ecranDoigts, resumeDoigts } from './doigts.js';
import { ecranAffiche } from './affiche.js';
import { panneauOptions, zoneCote } from './monjour.js';
import { courbe } from './graphes.js';
import { VERSION } from '../version.js';
import { etat as etatSauv, rappelDu, sauvegarder, panneauCsv, ouvrirSauvegarde, integrer, ecranResume } from './sauvegarde.js';
import { afficherReglages } from './reglages.js';
import { ecranAide, derniereErreur } from './aide.js';
import { ecranSalles, importerSalle } from './salles.js';
import { ecranSites, importerTopo, mesSites } from './falaise.js';
import { FORMAT_TOPO } from '../noyau/falaise.js';
import { lireEntete } from '../noyau/sauvegarde.js';
import { FORMAT_SALLE } from '../noyau/partageSalle.js';
import { ICO } from './tuiles.js';
import { lireProgramme, FORMAT_PROGRAMME } from '../noyau/plan.js';
import { ajouter } from '../session.js';
import { ecranModeles, recevoirProgramme } from './assistant.js';
import { ecranActivites } from './activites.js';
import { ecranMinuteur } from './minuteur.js';
import { lireGrimpe, convertirGrimpe, FORMAT_GRIMPE } from '../noyau/importGrimpe.js';

const M = T.moi, O = T.outils;

/**
 * Moi (1.1, Q268, toile page 24, Moi1) : la carte nuit, « À surveiller », puis une carte par sujet ; chaque
 * carte ouvre son détail. 1.4 : les coachs et les stats y ont chacun leur carte.
 * @param {HTMLElement} racine
 * @param {{revenir: () => void, effacer: () => Promise<void>, ouvrirSeance: (id: string) => void}} nav
 * @returns {HTMLElement[]}
 */
export function ongletMoi(racine, nav) {
  touteLaCarriere('.ecran[data-onglet="moi"]', nav.revenir);
  const profil = coffre.liste('profil').find(p => p.carnet === proprietaire());
  const prenom = profil ? String(lire(profil, 'prenom', '')) : '';
  const annee = new Date().getFullYear();
  const debutAnnee = new Date(annee, 0, 1).getTime();
  const seances = mesSeances().filter(s => lire(s, 'fin', 0) && Number(lire(s, 'debut', 0)) >= debutAnnee);
  const temps = seances.reduce((n, s) => n + duree(s), 0);
  const passages = mesReussites();
  // 1.4 (Q402) : la règle du niveau est celle de l'athlète
  const consolide = (/** @type {'bloc'|'voie'} */ x, /** @type {'salle'|'falaise'} */ lieu) => niveauConsolide(x, passages, coffre.trouver, Date.now(), lieu, maRegle(x));
  const nb = consolide('bloc', 'salle'), nv = consolide('voie', 'salle');
  // Q352 (1.2) : la falaise a son propre niveau ; les mots « salle » et « falaise » n'apparaissent que si elle existe
  const dehors = affiche('falaise') && mesSites(true).length > 0;
  const fb = dehors ? consolide('bloc', 'falaise') : null, fv = dehors ? consolide('voie', 'falaise') : null;
  const debut = /^\d{4}-\d{2}$/.test(String(profil ? lire(profil, 'debutGrimpe', '') : '')) ? String(lire(/** @type {any} */ (profil), 'debutGrimpe', '')).split('-').map(Number) : null;
  const d = new Date();
  const mois = debut ? (d.getFullYear() - debut[0]) * 12 + d.getMonth() + 1 - debut[1] : -1;
  const photo = profil ? String(lire(profil, 'photo', '')) : '';
  const garderPhoto = async (/** @type {string} */ v) => { const p = coffre.liste('profil').find(x => x.carnet === proprietaire()); if (p) await changer(p, { photo: v }); else await ajouter('profil', { photo: v }); nav.revenir(); };
  const mettrePhoto = async () => { const v = await choisirPhoto(); if (v === null) return; if (!v) { message(M.photoRefusee); return; } await garderPhoto(v); };
  const outils = () => ecranOutils(racine, nav);
  const infos = () => afficherReglages(racine, { retour: nav.revenir, effacer: nav.effacer }, 'profil');
  const l = signaux();
  const sante = () => ecranSante(racine, nav.revenir), etat = () => ecranEtat(racine, nav.revenir), capacites = () => ecranCapacites(racine, nav.revenir, nav.ouvrirSeance);
  /** Une carte résumé. @param {string} nom @param {string} titre @param {string} mot @param {() => void} f @param {...any} corps */
  const carte = (nom, titre, mot, f, ...corps) => h('button.carte.carte-sujet', { 'data-nom': nom, on: { click: f } }, h('span.ligne-titre-carte', h('b', titre), pastilleMot(mot), h('span.fleche', '›')), ...corps);
  // État : la forme et la nuit sur 4 semaines
  const forme = pointsJour('forme', 28), nuit = pointsJour('nuit', 28);
  const de = Date.now() - 28 * JOUR;
  const mini = (/** @type {string} */ titre, /** @type {Array<{t: number, v: number}>} */ p, /** @type {string} */ classe) => h('span.mini-courbe', h('span.etiquette', titre), courbe(p, { min: 1, max: 5, de, a: Date.now(), classe, haut: 60, aria: titre }));
  const assez = forme.length >= 3 || nuit.length >= 3;
  // Capacités
  const tests = mesTests(), mesures = mesMesures();
  const avecV = tests.map(t => ({ t, vs: valeurs(t.nom, mesures) })).filter(x => x.vs.length);
  const dernierTest = Math.max(0, ...avecV.map(x => x.vs[x.vs.length - 1].date));
  const prochaine = prochaineJournee();
  const jma = (/** @type {number} */ t) => date(t, { day: 'numeric', month: 'short', year: 'numeric' });
  const enForme = profilDe(tests, mesures).filter(x => x.part !== null).length >= 3;
  // Santé
  const cours = suitesEnCours(mesDouleurs()), eps = mesEpisodes();
  const epCours = eps.filter(e => !lire(e, 'fin', 0));
  const phraseSante = [cours.length ? `${M.douleursEnCours(cours.length)} (${cours.map(s => zoneCote(s.notes[0]).toLowerCase()).join(', ')})` : M.santeVide.replace('.', ''), epCours.length ? M.episodesEnCours(epCours.length) : ''].filter(Boolean).join(' · ') + '.';
  const fiches = mesExercices(), stats = affiche('stats') ? resumeStats() : null, doigts = affiche('doigts') ? resumeDoigts() : null;
  return [
    h('header.entete.titre-au-centre', h('div.titres', h('h1.grand', M.titre), mois >= 0 && h('span.sous-titre', M.grimpeDepuis(mois))), h('button.icone', { 'aria-label': M.outils, 'data-nom': 'outils', on: { click: outils } }, '⋯')),
    h('div.contenu',
      // 1.5.1 (N5) : la carte ouvre les infos ; le rond met ou change une photo, qui reste dans le coffre
      h('section.carte-nuit-moi', h('button.fond-moi', { 'aria-label': M.infos, 'data-nom': 'infos', on: { click: infos } }),
        h('button.initiale-moi', { 'aria-label': photo ? M.photoChanger : M.photoMettre, 'data-nom': 'photo', on: { click: () => photo ? panneau(M.photo, fermer => [h('p.petit', { style: 'margin:0' }, M.photoAide), h('button.btn', { 'data-nom': 'photo-changer', on: { click: () => { fermer(); void mettrePhoto(); } } }, M.photoChanger), h('button.btn.danger', { 'data-nom': 'photo-retirer', on: { click: async () => { fermer(); await garderPhoto(''); } } }, M.photoRetirer)]) : void mettrePhoto() } }, photo ? h('img', { src: photo, alt: '' }) : (prenom || M.titre).slice(0, 1).toUpperCase()),
        h('b.nom-moi', prenom || M.sansPrenom),
        h('span.sous-moi', M.resumeAnnee(annee, seances.length, T.dureeTexte(Math.round(temps / 60_000)))),
        (nb || nv || fb || fv) && h('div.niveaux-moi', { 'data-nom': 'niveaux' }, nb && h('span.pilule-act.bloc', dehors ? M.niveauBlocSalle(nb) : M.niveauBloc(nb)), nv && h('span.pilule-act.voie', dehors ? M.niveauVoieSalle(nv) : M.niveauVoie(nv)),
          fb && h('span.pilule-act.falaise', M.niveauBlocFalaise(fb)), fv && h('span.pilule-act.falaise', M.niveauVoieFalaise(fv)),
          h('button.info.nuit', { 'aria-label': T.aide.commentCalcule, on: { click: () => panneau(T.aide.calculs.niveau.titre, () => T.aide.calculs.niveau.texte.map(x => h('p', { style: 'margin:0;line-height:1.5' }, x))) } }, 'ⓘ')),
        h('span.fleche.fleche-moi', { 'aria-hidden': 'true' }, '›')),
      ...carteSurveiller(racine, nav.revenir, s => s.sujet === 'douleur' ? sante() : etat()),
      carte('carte-etat', M.etat, motDe(l, ['etat']), etat, assez ? h('span.deux-courbes', mini(M.forme4, forme, 'forme'), mini(M.nuit4, nuit, 'nuit')) : h('span.petit', M.etatVide)),
      carte('carte-capacites', M.capacites, avecV.length ? motCapacites(tests, mesures) : '', capacites,
        !avecV.length ? h('span.petit', M.capacitesVide) : h('span.resume-capacites', enForme && dessinProfil(tests, 190), h('span.lignes-resume', ...avecV.sort((a, b) => b.vs[b.vs.length - 1].date - a.vs[a.vs.length - 1].date).slice(0, 4).map(({ t, vs }) => h('span', h('b', t.nom), ` ${ecrire(vs[vs.length - 1].v, t.unite)}`)))),
        dernierTest > 0 && h('span.petit', M.dernierTest(jma(dernierTest))), prochaine && h('span.petit', M.testsPrevus(date(Number(lire(prochaine, 'jour', 0)), { weekday: 'long', day: 'numeric', month: 'long' })))),
      carte('carte-sante', M.sante, motDe(l, ['douleur']), sante, h('span.petit', phraseSante)),
      doigts && carte('carte-doigts', T.doigts.titre, doigts.mot, () => ecranDoigts(racine, nav.revenir), h('span.petit', doigts.phrase)),
      affiche('coachs') && carte('carte-coachs', T.coachs.titre, '', () => ecranCoachs(racine, nav.revenir), h('span.petit', resumeCoachs())),
      stats && carte('carte-stats', T.stats.titre, stats.mot, () => ecranStats(racine, nav.revenir), h('span.petit', stats.phrase)),
      carte('carte-exercices', M.exercices, '', () => ecranBibliotheque(racine, nav.revenir), h('span.petit', M.exercicesSous(fiches.length, fiches.filter(f => f.etat !== 'decouvrir').length))),
      h('div.lignes', h('button.ligne', { on: { click: outils } }, h('span.lib', M.ouvrirOutils, h('span.petit', M.ouvrirOutilsAide)), h('span.val', '›'))))
  ];
}

/**
 * Outils (Q272, style de l'ancien Outils Z3).
 * @param {HTMLElement} racine
 * @param {{revenir: () => void, effacer: () => Promise<void>}} nav
 */
export function ecranOutils(racine, nav) {
  const ici = () => ecranOutils(racine, nav);
  const o = { retour: ici, effacer: nav.effacer };
  const jours = etatSauv.derniere ? Math.floor((Date.now() - etatSauv.derniere) / JOUR) : -1;
  const due = jours < 0 || rappelDu() || !etatSauv.cle;
  const nbSalles = coffre.liste('salle').length;
  /** @param {string} ico @param {string} lib @param {string} sous @param {() => void} f @param {string} [nom] */
  const ligne = (ico, lib, sous, f, nom) => h('button.ligne', { 'data-nom': nom, on: { click: f } }, picto(ico, { taille: 20 }), h('span.lib', lib, sous ? h('span.petit', sous) : null), h('span.val', '›'));
  const boutons = h('div.pf-mini-boutons',
    !due && h('button', { on: { click: () => sauvegarder(racine, ici) } }, O.sauver),
    h('button', { 'data-nom': 'ouvrir', on: { click: () => ouvrirUnFichier(racine, ici) } }, O.ouvrirPoints),
    h('button', { 'data-nom': 'csv', on: { click: () => { panneauCsv(); } } }, O.enClair),
    h('button', { 'data-nom': 'rappel', on: { click: () => afficherReglages(racine, o, 'sauvegarde') } }, O.rappelJ(etatSauv.rappel)));
  const donnees = due
    ? h('section.pf-heros.pf-donnees', { 'data-nom': 'sauvegarde' },
      h('button.pf-tete-bouton', { on: { click: () => afficherReglages(racine, o, 'sauvegarde') } }, `${O.mesDonnees} ›`),
      h('div.pf-donnees-haut',
        h('span.pf-jours', h('b', jours < 0 ? '—' : String(jours)), h('span', jours < 0 ? '' : O.jours(jours))),
        h('span.pf-donnees-txt',
          h('b', jours < 0 ? O.jamaisTitre : O.aFaireTitre),
          jours >= 0 && h('span', O.derniereLe(new Date(etatSauv.derniere).toLocaleDateString('fr-BE', { day: 'numeric', month: 'short' }))),
          h('span.ok', '✓ ', O.chiffrees),
          h('span', { class: etatSauv.cle ? 'ok' : 'retard' }, etatSauv.cle ? '✓ ' : '! ', etatSauv.cle ? O.cleOk : O.cleAFaire))),
      h('button.btn.principal', { on: { click: () => sauvegarder(racine, ici) } }, O.sauverMaintenant),
      boutons)
    : h('section.carte.pf-donnees-ok', { 'data-nom': 'sauvegarde' },
      h('button.pf-tete-bouton.tete-ligne', { on: { click: () => afficherReglages(racine, o, 'sauvegarde') } }, h('b', O.mesDonnees), h('span.pf-vert', `${O.sauveIlYa(jours)} ✓`), h('span.fleche', '›')),
      boutons);
  afficher(racine, h('section.ecran',
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: nav.revenir } }, '‹'), h('h1', O.titre)),
    h('div.contenu',
      donnees,
      h('div.groupe', h('span.titre', O.lieux),
        h('div.lignes', ligne(PICTOS.salles, O.mesSalles, O.nSalles(nbSalles), () => ecranSalles(racine, ici), 'salles'), affiche('falaise') && ligne(ICO.falaise, T.falaise.sites, T.falaise.nSites(mesSites(true).length), () => ecranSites(racine, ici), 'sites'))),
      h('div.groupe', h('span.titre', O.plan),
        h('div.lignes',
          ligne(ICO.livres, O.modeles, O.modelesSous(coffre.liste('modele').filter(m => m.carnet === monCarnet()).length), () => ecranModeles(racine, ici), 'modeles'),
          ligne(PICTOS.minuteur, O.minuteurs, O.minuteursSous, () => ecranMinuteur(racine, ici), 'minuteurs'))),
      h('div.groupe', h('span.titre', O.sEntrainer),
        h('div.lignes',
          ligne(PICTOS.course, T.activites.titre, T.activites.outils(mesActivites().filter(a => a.amoi).length), () => ecranActivites(racine, ici), 'activites'),
          ligne(ICO.livres, O.exercices, O.exercicesSous, () => ecranBibliotheque(racine, ici), 'exercices'),
          ligne(ICO.cible, T.batterie.titre, T.capacites.nTests(mesTests().filter(t => t.actif).length), () => ecranBatterie(racine, ici), 'tests'))),
      h('div.groupe', h('span.titre', O.moi),
        h('div.lignes',
          ligne(ICO.profil, O.monProfil, O.monProfilSous, () => afficherReglages(racine, o, 'profil'), 'profil'),
          ligne(ICO.jours, O.monJour, O.monJourSous, () => panneauOptions(ici), 'mon-jour'))),
      h('div.groupe', h('span.titre', O.reglages),
        h('div.lignes',
          ligne(ICO.cible, T.affiche.titre, T.affiche.outils, () => ecranAffiche(racine, ici), 'affiche'),
          ligne(ICO.reglages, O.reglagesApp, O.reglagesSous, () => afficherReglages(racine, o, 'reglages'), 'reglages'),
          ligne(ICO.donnees, O.mesDonneesEnClair, O.toutEffacerSous, () => afficherReglages(racine, o, 'donnees'), 'effacer'),
          ligne(ICO.aide, O.aide, T.aide.tuileSous, () => ecranAide(racine, ici), 'aide'),
          h('div.ligne', h('span.lib', O.version(VERSION), h('span.petit', derniereErreur() ? O.uneErreur : O.aucuneErreur)), h('span.val', derniereErreur() ? '!' : '✓')))))));
}

/**
 * « Ouvrir un fichier » : une sauvegarde ou une salle partagée.
 * @param {HTMLElement} racine @param {() => void} retour
 */
export async function ouvrirUnFichier(racine, retour) {
  const f = await fichiers.choisirFichier();
  if (!f) return;
  if (lireEntete(f.texte).ok) {
    await ouvrirSauvegarde(racine, {
      titre: T.restaurer.titreReglages, retour,
      ouvert: async (c, entropie) => {
        afficher(racine, h('section.ecran', h('div.verrou', h('p.aide', { role: 'status' }, T.restaurer.attente))));
        await integrer(c, entropie, { neuf: false });
        ecranResume(racine, c, { titre: T.restaurer.ouverte, texte: T.restaurer.ajoute, bouton: T.restaurer.terminer, suite: retour });
      }
    }, f);
    return;
  }
  if (f.texte.includes(`"${FORMAT_SALLE}"`)) { if (await importerSalle(f.texte)) retour(); return; }
  // 1.2 : un topo de falaise
  if (f.texte.includes(`"${FORMAT_TOPO}"`)) { if (await importerTopo(f.texte)) retour(); return; }
  // 0.2 : un programme ou un modèle reçu (Q235) devient un modèle, à utiliser dans « Construire un cycle »
  if (f.texte.includes(`"${FORMAT_PROGRAMME}"`)) {
    const m = lireProgramme(f.texte);
    if (m) { const n = await recevoirProgramme(m); if (n < 0) return; message(T.ajouterPlan.recu(String(m.nom)) + T.activites.recues(n)); ecranModeles(racine, retour); return; }
  }
  // 0.3 : un export de Grimpe 9.01 (D6) : résumé, puis reprise par fusion
  if (f.texte.includes(`"${FORMAT_GRIMPE}"`)) {
    const g = lireGrimpe(f.texte);
    if (g) { ecranRepriseGrimpe(racine, g, retour); return; }
  }
  message(O.fichierInconnu);
}

/**
 * Reprendre Grimpe 9.01 : ce qui sera repris, ce qui ne l'est pas, puis la reprise (fusion, sans doublon).
 * @param {HTMLElement} racine @param {any} g l'export lu @param {() => void} retour
 */
export function ecranRepriseGrimpe(racine, g, retour) {
  const R = T.reprise;
  const r = convertirGrimpe(g, { auteur: proprietaire(), carnet: monCarnet() });
  const z = r.resume;
  const jm = (/** @type {number} */ t) => new Date(t).toLocaleDateString('fr-BE', { day: 'numeric', month: 'short', year: 'numeric' });
  const exporte = Date.parse(String(g.exporteLe || ''));
  const pasRepris = [z.sansDate ? R.sansDate(z.sansDate) : '', z.autres ? R.autres(z.autres) : '', R.passees].filter(Boolean);
  const reprendre = async () => {
    afficher(racine, h('section.ecran', h('div.verrou', h('p.aide', { role: 'status' }, R.attente))));
    const n = await coffre.importer(r.elements);
    const profil = coffre.liste('profil').find(p => p.carnet === proprietaire());
    if (z.prenom && (!profil || !String(lire(profil, 'prenom', '')))) { if (profil) await changer(profil, { prenom: z.prenom }); else await ajouter('profil', { prenom: z.prenom }); }
    afficher(racine, h('section.ecran', { 'data-nom': 'reprise-faite' },
      h('header.entete', h('h1', R.fait)),
      h('div.contenu', h('section.carte', h('b', R.ajoutes(n)), h('span', R.suite)),
        h('section.rappel', h('span', R.attention))),
      h('div.bas', h('button.btn.principal', { on: { click: retour } }, R.terminer))));
  };
  afficher(racine, h('section.ecran', { 'data-nom': 'reprise-grimpe' },
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('div.titres', h('h1', R.titre), h('span.sous-titre', R.sousTitre))),
    h('div.contenu',
      h('section.carte-cycle-nuit',
        h('span.sur-nuit', R.de(z.prenom)),
        h('b.titre-jour', R.contenu),
        z.premiere > 0 && h('span.sous-jour', R.periode(jm(z.premiere), jm(z.derniere))),
        exporte > 0 && h('span.sous-jour', R.exporteLe(jm(exporte)))),
      h('section.carte', { style: 'gap:4px' }, ...R.lignes(z).map(l => h('span', { style: 'font-size:calc(15px*var(--t))' }, l))),
      h('section.carte', { style: 'gap:4px' }, h('h2', R.pasRepris), ...pasRepris.map(l => h('span.petit', `· ${l}`))),
      h('p.petit', { style: 'margin:0' }, R.sansDoublon),
      h('section.rappel', h('span', R.attention))),
    h('div.bas', h('button.btn', { on: { click: retour } }, R.annuler), h('button.btn.principal', { 'data-nom': 'reprendre', on: { click: reprendre } }, R.reprendre))));
}
