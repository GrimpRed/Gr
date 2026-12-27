// Outils (Gᴿ 1.7, R42 et R49, toile page 33, Y26) : le quatrième onglet. Mes données en haut (la sauvegarde), de quoi
// m'entraîner (exercices, minuteurs, modèles, tests), mes lieux, puis les réglages. « Ouvrir… » lit tout fichier Gᴿ.

import { h, afficher, ligneSigne, message, panneau, picto, PICTOS } from './dom.js';
import { T } from '../textes.js';
import * as coffre from '../stockage/coffre.js';
import * as fichiers from '../adaptateurs/fichiers.js';
import { ajouter, changer, monCarnet, proprietaire } from '../session.js';
import { lire } from '../noyau/modele.js';
import { JOUR } from '../noyau/calculs.js';
import { affiche, mesActivites, mesExercices, mesMinuteurs, mesTests } from './plancommun.js';
import { ecranBatterie } from './capacites.js';
import { ecranBibliotheque } from './bibliotheque.js';
import { ecranAffiche } from './affiche.js';
import { VERSION } from '../version.js';
import { etat as etatSauv, rappelDu, sauvegarder, ouvrirSauvegarde, integrer, ecranResume } from './sauvegarde.js';
import { afficherReglages } from './reglages.js';
import { ecranAide, derniereErreur } from './aide.js';
import { importerSalle, ligneSalle, nouvelleSalle } from './salles.js';
import { ficheSite, importerTopo, ligneSite, mesSites, nouveauSite } from './falaise.js';
import { FORMAT_TOPO } from '../noyau/falaise.js';
import { lireEntete } from '../noyau/sauvegarde.js';
import { FORMAT_SALLE } from '../noyau/partageSalle.js';
import { ICO } from './tuiles.js';
import { lireProgramme, FORMAT_PROGRAMME } from '../noyau/plan.js';
import { MODELES_APP } from '../noyau/modeles.js';
import { ecranModeles, recevoirProgramme } from './assistant.js';
import { ecranActivites } from './activites.js';
import { ecranMinuteur } from './minuteur.js';
import { lireGrimpe, convertirGrimpe, FORMAT_GRIMPE } from '../noyau/importGrimpe.js';

const O = T.outils;
const SIGNE = { modeles: 'M12 4l9 4.500-9 4.500-9-4.500zM3 12.500l9 4.500 9-4.500M3 16.500l9 4.500 9-4.500', halteres: 'M4 9v6M7 6v12M17 6v12M20 9v6M7 12h10', oeil: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', fiche: 'M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h7' };

/**
 * L'onglet Outils. @param {HTMLElement} racine @param {{revenir: () => void, effacer: () => Promise<void>}} nav @returns {HTMLElement[]}
 */
export function ongletOutils(racine, nav) {
  const ici = nav.revenir, o = { retour: ici, effacer: nav.effacer };
  const fiches = mesExercices(), acts = mesActivites();
  const tuile = (/** @type {string} */ nom, /** @type {string} */ ico, /** @type {string} */ lib, /** @type {string} */ sous, /** @type {() => void} */ f) => h('button.tuile-outil', { class: nom, 'data-nom': nom, on: { click: f } }, h('span.grand-rond', { 'aria-hidden': 'true' }, picto(ico, { taille: 22, trait: 2.2 })), h('b', lib), h('span.petit', sous));
  const ajouterLieu = () => !affiche('falaise') ? nouvelleSalle(racine, ici) : panneau(O.ajouterLieu, fermer => [h('div.carte-plate',
    ligneSigne(PICTOS.salles, O.uneSalle, O.uneSalleAide, () => { fermer(); nouvelleSalle(racine, ici); }, { nom: 'plus-salle' }),
    ligneSigne(ICO.falaise, O.uneFalaise, O.uneFalaiseAide, () => { fermer(); nouveauSite(s => ficheSite(racine, s.id, ici)); }, { nom: 'plus-site' }))]);
  const salles = coffre.liste('salle').sort((a, b) => String(lire(a, 'nom', '')).localeCompare(String(lire(b, 'nom', '')), 'fr')), sites = affiche('falaise') ? mesSites(true) : [];
  return [
    h('header.entete', h('div.titres', h('h1.grand', O.titre))),
    h('div.contenu',
      carteDonnees(racine, ici, o),
      h('section.carte', { 'data-nom': 'm-entrainer' }, h('h2', O.mEntrainer), h('div.tuiles-outils',
        tuile('exercices', SIGNE.halteres, O.exercices, O.essayes(fiches.filter(f => f.etat !== 'decouvrir').length, fiches.length), () => ecranBibliotheque(racine, ici)),
        tuile('minuteurs', PICTOS.minuteur, O.minuteurs, O.aMoi(mesMinuteurs().length), () => ecranMinuteur(racine, ici)),
        tuile('modeles', SIGNE.modeles, O.modeles, O.modelesSous(coffre.liste('modele').filter(m => m.carnet === monCarnet()).length, MODELES_APP.length), () => ecranModeles(racine, ici)),
        tuile('tests', PICTOS.progres, O.tests, O.choisis(mesTests().filter(t => t.actif).length), () => ecranBatterie(racine, ici)))),
      h('section.carte', { 'data-nom': 'mes-lieux' }, h('h2', O.lieux), h('div.mes-lieux', { 'data-nom': 'lieux' }, ...salles.map(s => ligneSalle(racine, s, ici)), ...sites.map(s => ligneSite(racine, s, ici)),
        !salles.length && !sites.length && h('p.petit', { style: 'margin:0' }, O.aucunLieu)),
      h('button.btn', { 'data-nom': 'plus-lieu', on: { click: ajouterLieu } }, O.plusLieu)),
      h('section.carte', { 'data-nom': 'reglages' }, h('h2', O.reglages),
        ligneSigne(PICTOS.hausse, T.activites.titre, T.activites.outils(acts.filter(a => a.amoi).length), () => ecranActivites(racine, ici), { nom: 'activites' }),
        ligneSigne(SIGNE.oeil, T.affiche.titre, '', () => ecranAffiche(racine, ici), { nom: 'affiche' }),
        ligneSigne(PICTOS.lune, O.reglagesApp, '', () => afficherReglages(racine, o, 'reglages'), { nom: 'reglages-app' }),
        ligneSigne(SIGNE.fiche, O.mesDonneesEnClair, O.toutEffacerSous, () => afficherReglages(racine, o, 'donnees'), { nom: 'effacer' }),
        ligneSigne(ICO.aide, O.aide, '', () => ecranAide(racine, ici), { nom: 'aide' })),
      h('p.petit.version', { 'data-nom': 'version' }, `${O.version(VERSION)} · ${derniereErreur() ? O.uneErreur : O.aucuneErreur}`))
  ];
}

/** « Mes données » : depuis quand la sauvegarde date ; l'anneau se vide jusqu'au prochain rappel. @param {HTMLElement} racine @param {() => void} ici @param {{retour: () => void, effacer: () => Promise<void>}} o */
function carteDonnees(racine, ici, o) {
  const jours = etatSauv.derniere ? Math.floor((Date.now() - etatSauv.derniere) / JOUR) : -1, due = jours < 0 || rappelDu(), rappel = etatSauv.rappel || 30;
  const reste = jours < 0 ? 0 : Math.max(.04, 1 - jours / rappel);
  return h('section.carte.carte-auber.mes-donnees', { 'data-nom': 'sauvegarde', class: due ? 'due' : '' },
    h('button.tete-donnees', { 'data-nom': 'regler-sauvegarde', on: { click: () => afficherReglages(racine, o, 'sauvegarde') } },
      h('span.anneau-donnees', { style: `--reste:${Math.round(reste * 360)}deg`, 'aria-hidden': 'true' }, h('b', jours < 0 ? '!' : O.nj(jours))),
      h('span.lib', h('b', O.mesDonnees), h('span', jours < 0 ? O.jamaisTitre : O.sauveIlYa(jours)), !etatSauv.cle && h('span.manque', `! ${O.cleAFaire}`)), h('span.fleche', { 'aria-hidden': 'true' }, '›')),
    h('div.rangee', h('button.btn.principal', { 'data-nom': 'sauver', on: { click: () => sauvegarder(racine, ici) } }, O.sauver), h('button.btn', { 'data-nom': 'ouvrir', on: { click: () => ouvrirUnFichier(racine, ici) } }, O.ouvrirPoints)));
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
        try { await integrer(c, entropie, { neuf: false }); } catch { retour(); message(T.restaurer.rate, { long: true }); return; }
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
    /** @type {number} */
    let n;
    try { n = await coffre.importer(r.elements); } catch { retour(); message(T.pasEnregistre, { long: true }); return; }
    const profil = coffre.liste('profil').find(p => p.carnet === proprietaire());
    if (z.prenom && (!profil || !String(lire(profil, 'prenom', '')))) { if (profil) await changer(profil, { prenom: z.prenom }); else await ajouter('profil', { prenom: z.prenom }); }
    afficher(racine, h('section.ecran', { 'data-nom': 'reprise-faite' },
      h('header.entete', h('h1', R.fait)),
      h('div.contenu', h('section.carte', h('b', R.ajoutes(n)), h('span', R.suite)),
        h('section.rappel', h('span', R.attention))),
      h('div.bas', h('button.btn.principal', { on: { click: retour } }, R.terminer))));
  };
  afficher(racine, h('section.ecran', { 'data-nom': 'reprise-grimpe' },
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('div.titres', h('h1', R.titre))),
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
