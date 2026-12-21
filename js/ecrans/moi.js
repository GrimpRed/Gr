// Moi et Cap en 0.1 (D16, D7 nouveau) : les deux onglets existent déjà dans la barre,
// avec ce qu'ils contiendront et quand. Moi a son ⋯, qui ouvre Outils (Q272) :
// Mes données (carte nuit quand une sauvegarde est due, sinon une ligne verte),
// Lieux, Mon profil, Réglages, Aide.

import { h, afficher, picto, PICTOS, message } from './dom.js';
import { T } from '../textes.js';
import * as coffre from '../stockage/coffre.js';
import * as fichiers from '../adaptateurs/fichiers.js';
import { monCarnet, proprietaire, changer } from '../session.js';
import { lire } from '../noyau/modele.js';
import { duree, hm, JOUR } from '../noyau/calculs.js';
import { VERSION } from '../version.js';
import { etat as etatSauv, rappelDu, sauvegarder, panneauCsv, ouvrirSauvegarde, integrer, ecranResume } from './sauvegarde.js';
import { afficherReglages } from './reglages.js';
import { ecranAide, derniereErreur } from './aide.js';
import { ecranSalles, importerSalle } from './salles.js';
import { lireEntete } from '../noyau/sauvegarde.js';
import { FORMAT_SALLE } from '../noyau/partageSalle.js';
import { ICO } from './tuiles.js';
import { lireProgramme, FORMAT_PROGRAMME } from '../noyau/plan.js';
import { ajouter } from '../session.js';
import { ecranModeles } from './assistant.js';
import { ecranMinuteur } from './minuteur.js';
import { lireGrimpe, convertirGrimpe, FORMAT_GRIMPE } from '../noyau/importGrimpe.js';

const M = T.moi, O = T.outils;

/**
 * Moi en 0.1 : la carte nuit (l'année en cours), puis ce qui viendra (1.1).
 * @param {HTMLElement} racine
 * @param {{revenir: () => void, effacer: () => Promise<void>}} nav
 * @returns {HTMLElement[]}
 */
export function ongletMoi(racine, nav) {
  const profil = coffre.liste('profil').find(p => p.carnet === proprietaire());
  const prenom = profil ? String(lire(profil, 'prenom', '')) : '';
  const annee = new Date().getFullYear();
  const debutAnnee = new Date(annee, 0, 1).getTime();
  const seances = coffre.liste('seance').filter(s => s.carnet === monCarnet() && lire(s, 'fin', 0) && Number(lire(s, 'debut', 0)) >= debutAnnee);
  const temps = seances.reduce((n, s) => n + duree(s), 0);
  const salles = new Set(seances.map(s => String(lire(s, 'salle', ''))).filter(Boolean)).size;
  const outils = () => ecranOutils(racine, nav);
  return [
    h('header.entete', h('h1.grand', M.titre), h('button.icone', { 'aria-label': M.outils, 'data-nom': 'outils', on: { click: outils } }, '⋯')),
    h('div.contenu',
      h('section.carte-nuit-moi',
        h('span.initiale-moi', (prenom || M.titre).slice(0, 1).toUpperCase()),
        h('b.nom-moi', prenom || M.sansPrenom),
        h('span.sous-moi', M.cetteAnnee(annee)),
        h('div.chiffres-moi',
          h('span', h('b', String(seances.length)), M.seances(seances.length)),
          h('span', h('b', hm(temps)), M.heures),
          h('span', h('b', String(salles)), M.salles(salles)))),
      h('section.a-venir', { 'data-nom': 'moi' },
        picto(PICTOS.moi, { taille: 30 }), h('b', M.aVenir), h('span', M.aVenirAide),
        h('ul', ...M.contenu.map(x => h('li', x))),
        h('button.btn.moyen', { on: { click: outils } }, M.ouvrirOutils)))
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
        h('div.lignes', ligne(PICTOS.salles, O.mesSalles, O.nSalles(nbSalles), () => ecranSalles(racine, ici), 'salles'))),
      h('div.groupe', h('span.titre', O.plan),
        h('div.lignes',
          ligne(ICO.livres, O.modeles, O.modelesSous(coffre.liste('modele').filter(m => m.carnet === monCarnet()).length), () => ecranModeles(racine, ici), 'modeles'),
          ligne(PICTOS.minuteur, O.minuteurs, O.minuteursSous, () => ecranMinuteur(racine, ici), 'minuteurs'))),
      h('div.groupe', h('span.titre', O.moi),
        h('div.lignes',
          ligne(ICO.profil, O.monProfil, O.monProfilSous, () => afficherReglages(racine, o, 'profil'), 'profil'))),
      h('div.groupe', h('span.titre', O.reglages),
        h('div.lignes',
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
  // 0.2 : un programme ou un modèle reçu (Q235) devient un modèle, à utiliser dans « Construire un cycle »
  if (f.texte.includes(`"${FORMAT_PROGRAMME}"`)) {
    const m = lireProgramme(f.texte);
    if (m) { await ajouter('modele', m); message(T.ajouterPlan.recu(String(m.nom))); ecranModeles(racine, retour); return; }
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
  const pasRepris = [z.sansDate ? R.sansDate(z.sansDate) : '', z.exercices ? R.exercices(z.exercices) : '', z.autres ? R.autres(z.autres) : '', R.passees].filter(Boolean);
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
      h('section.carte', { style: 'gap:4px' }, ...R.lignes(z).map(l => h('span', { style: 'font-size:15px' }, l))),
      h('section.carte', { style: 'gap:4px' }, h('h2', R.pasRepris), ...pasRepris.map(l => h('span.petit', `· ${l}`))),
      h('p.petit', { style: 'margin:0' }, R.sansDoublon),
      h('section.rappel', h('span', R.attention))),
    h('div.bas', h('button.btn', { on: { click: retour } }, R.annuler), h('button.btn.principal', { 'data-nom': 'reprendre', on: { click: reprendre } }, R.reprendre))));
}
