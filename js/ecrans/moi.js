// Moi et Cap en 0.1 (D16, D7 nouveau) : les deux onglets existent déjà dans la barre,
// avec ce qu'ils contiendront et quand. Moi a son ⋯, qui ouvre Outils (Q272) :
// Mes données (carte nuit quand une sauvegarde est due, sinon une ligne verte),
// Lieux, Mon profil, Réglages, Aide.

import { h, afficher, picto, PICTOS, message } from './dom.js';
import { T } from '../textes.js';
import * as coffre from '../stockage/coffre.js';
import * as fichiers from '../adaptateurs/fichiers.js';
import { monCarnet, proprietaire } from '../session.js';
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

const M = T.moi, O = T.outils;

/** Cap en 0.1 : ce qui viendra (0.3). @returns {HTMLElement[]} */
export function ongletCap() {
  return [
    h('header.entete', h('h1.grand', T.cap.titre)),
    h('div.contenu',
      h('section.a-venir', { 'data-nom': 'cap' },
        picto(PICTOS.cap, { taille: 30 }), h('b', T.cap.aVenir), h('span', T.cap.aVenirAide),
        h('ul', ...T.cap.contenu.map(x => h('li', x)))))
  ];
}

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
  message(O.fichierInconnu);
}
