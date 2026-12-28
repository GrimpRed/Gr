// Outils (Gᴿ 1.7, R42 et R49, toile page 33, Y26) : le quatrième onglet. Mes données en haut (la sauvegarde), de quoi
// m'entraîner (exercices, minuteurs, modèles, tests), mes lieux, puis les réglages. « Ouvrir… » lit tout fichier Gᴿ.

import { JOUR } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import { MODELES_APP } from '../../noyau/modeles.js';
import { monCarnet } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { VERSION } from '../../version.js';
import { h, ligneSigne, panneau, picto, PICTOS } from '../commun/dom.js';
import { affiche, mesActivites, mesExercices, mesMinuteurs, mesTests } from '../commun/mesdonnees.js';
import { ICO } from '../commun/tuiles.js';
import { mesSites } from '../lieux/falaisecommun.js';
import { ligneSalle } from '../lieux/listesalles.js';
import { ligneSite, nouveauSite } from '../lieux/site.js';
import { ecrans } from '../registre.js';
import { derniereErreur } from './aide.js';
import { ouvrirUnFichier } from './ouvrirfichier.js';
import { etat as etatSauv, rappelDu, sauvegarder } from './sauvegarde.js';

const O = T.outils;

const SIGNE = {
  modeles: 'M12 4l9 4.500-9 4.500-9-4.500zM3 12.500l9 4.500 9-4.500M3 16.500l9 4.500 9-4.500',
  halteres: 'M4 9v6M7 6v12M17 6v12M20 9v6M7 12h10',
  oeil: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  fiche: 'M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h7'
};

/**
 * L'onglet Outils. @param {HTMLElement} racine @param {{revenir: () => void, effacer: () => Promise<void>}} nav @returns {HTMLElement[]}
 */
export function ongletOutils(racine, nav) {
  const ici = nav.revenir,
    o = { retour: ici, effacer: nav.effacer };
  const fiches = mesExercices(),
    acts = mesActivites();
  const tuile = (
    /** @type {string} */ nom,
    /** @type {string} */ ico,
    /** @type {string} */ lib,
    /** @type {string} */ sous,
    /** @type {() => void} */ f
  ) =>
    h(
      'button.tuile-outil',
      { class: nom, 'data-nom': nom, on: { click: f } },
      h('span.grand-rond', { 'aria-hidden': 'true' }, picto(ico, { taille: 22, trait: 2.2 })),
      h('b', lib),
      h('span.petit', sous)
    );
  const ajouterLieu = () =>
    !affiche('falaise')
      ? ecrans.nouvelleSalle(racine, ici)
      : panneau(O.ajouterLieu, fermer => [
          h(
            'div.carte-plate',
            ligneSigne(
              PICTOS.salles,
              O.uneSalle,
              O.uneSalleAide,
              () => {
                fermer();
                ecrans.nouvelleSalle(racine, ici);
              },
              { nom: 'plus-salle' }
            ),
            ligneSigne(
              ICO.falaise,
              O.uneFalaise,
              O.uneFalaiseAide,
              () => {
                fermer();
                nouveauSite(s => ecrans.ficheSite(racine, s.id, ici));
              },
              { nom: 'plus-site' }
            )
          )
        ]);
  const salles = coffre.liste('salle').sort((a, b) => String(lire(a, 'nom', '')).localeCompare(String(lire(b, 'nom', '')), 'fr')),
    sites = affiche('falaise') ? mesSites(true) : [];
  return [
    h('header.entete', h('div.titres', h('h1.grand', O.titre))),
    h(
      'div.contenu',
      carteDonnees(racine, ici, o),
      h(
        'section.carte',
        { 'data-nom': 'm-entrainer' },
        h('h2', O.mEntrainer),
        h(
          'div.tuiles-outils',
          tuile('exercices', SIGNE.halteres, O.exercices, O.essayes(fiches.filter(f => f.etat !== 'decouvrir').length, fiches.length), () =>
            ecrans.ecranBibliotheque(racine, ici)
          ),
          tuile('minuteurs', PICTOS.minuteur, O.minuteurs, O.aMoi(mesMinuteurs().length), () => ecrans.ecranMinuteur(racine, ici)),
          tuile(
            'modeles',
            SIGNE.modeles,
            O.modeles,
            O.modelesSous(coffre.liste('modele').filter(m => m.carnet === monCarnet()).length, MODELES_APP.length),
            () => ecrans.ecranModeles(racine, ici)
          ),
          tuile('tests', PICTOS.progres, O.tests, O.choisis(mesTests().filter(t => t.actif).length), () =>
            ecrans.ecranBatterie(racine, ici)
          )
        )
      ),
      h(
        'section.carte',
        { 'data-nom': 'mes-lieux' },
        h('h2', O.lieux),
        h(
          'div.mes-lieux',
          { 'data-nom': 'lieux' },
          ...salles.map(s => ligneSalle(racine, s, ici)),
          ...sites.map(s => ligneSite(racine, s, ici)),
          !salles.length && !sites.length && h('p.petit', { style: 'margin:0' }, O.aucunLieu)
        ),
        h('button.btn', { 'data-nom': 'plus-lieu', on: { click: ajouterLieu } }, O.plusLieu)
      ),
      h(
        'section.carte',
        { 'data-nom': 'reglages' },
        h('h2', O.reglages),
        ligneSigne(
          PICTOS.hausse,
          T.activites.titre,
          T.activites.outils(acts.filter(a => a.amoi).length),
          () => ecrans.ecranActivites(racine, ici),
          { nom: 'activites' }
        ),
        ligneSigne(SIGNE.oeil, T.affiche.titre, '', () => ecrans.ecranAffiche(racine, ici), { nom: 'affiche' }),
        ligneSigne(PICTOS.lune, O.reglagesApp, '', () => ecrans.afficherReglages(racine, o, 'reglages'), { nom: 'reglages-app' }),
        ligneSigne(SIGNE.fiche, O.mesDonneesEnClair, O.toutEffacerSous, () => ecrans.afficherReglages(racine, o, 'donnees'), {
          nom: 'effacer'
        }),
        ligneSigne(ICO.aide, O.aide, '', () => ecrans.ecranAide(racine, ici), { nom: 'aide' })
      ),
      h('p.petit.version', { 'data-nom': 'version' }, `${O.version(VERSION)} · ${derniereErreur() ? O.uneErreur : O.aucuneErreur}`)
    )
  ];
}

/**
 * « Mes données » : depuis quand la sauvegarde date ; l'anneau se vide jusqu'au prochain rappel.
 * @param {HTMLElement} racine
 * @param {() => void} ici
 * @param {{retour: () => void, effacer: () => Promise<void>}} o
 */
function carteDonnees(racine, ici, o) {
  const jours = etatSauv.derniere ? Math.floor((Date.now() - etatSauv.derniere) / JOUR) : -1,
    due = jours < 0 || rappelDu(),
    rappel = etatSauv.rappel || 30;
  const reste = jours < 0 ? 0 : Math.max(0.04, 1 - jours / rappel);
  return h(
    'section.carte.carte-auber.mes-donnees',
    { 'data-nom': 'sauvegarde', class: due ? 'due' : '' },
    h(
      'button.tete-donnees',
      { 'data-nom': 'regler-sauvegarde', on: { click: () => ecrans.afficherReglages(racine, o, 'sauvegarde') } },
      h(
        'span.anneau-donnees',
        { style: `--reste:${Math.round(reste * 360)}deg`, 'aria-hidden': 'true' },
        h('b', jours < 0 ? '!' : O.nj(jours))
      ),
      h(
        'span.lib',
        h('b', O.mesDonnees),
        h('span', jours < 0 ? O.jamaisTitre : O.sauveIlYa(jours)),
        !etatSauv.cle && h('span.manque', `! ${O.cleAFaire}`)
      ),
      h('span.fleche', { 'aria-hidden': 'true' }, '›')
    ),
    h(
      'div.rangee',
      h('button.btn.principal', { 'data-nom': 'sauver', on: { click: () => sauvegarder(racine, ici) } }, O.sauver),
      h('button.btn', { 'data-nom': 'ouvrir', on: { click: () => ouvrirUnFichier(racine, ici) } }, O.ouvrirPoints)
    )
  );
}
