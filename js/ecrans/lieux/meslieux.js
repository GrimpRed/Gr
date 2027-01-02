// Mes lieux (1.12) : salles et falaises sur leur page, ouverte depuis Profil.

import { lire } from '../../noyau/modele.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { afficher, h, ligneSigne, panneau, PICTOS } from '../commun/dom.js';
import { affiche } from '../commun/mesdonnees.js';
import { ICO } from '../commun/tuiles.js';
import { ecrans } from '../registre.js';
import { mesSites } from './falaisecommun.js';
import { ligneSalle } from './listesalles.js';
import { ligneSite, nouveauSite } from './site.js';

const O = T.outils;

/** Salles puis falaises, par ordre alphabétique ; les falaises seulement si l'athlète les affiche. */
export const mesLieux = () => ({
  salles: coffre
    .liste('salle')
    .slice()
    .sort((a, b) => String(lire(a, 'nom', '')).localeCompare(String(lire(b, 'nom', '')), 'fr')),
  sites: affiche('falaise') ? mesSites(true) : []
});

/** @param {HTMLElement} racine @param {() => void} ici */
function ajouterLieu(racine, ici) {
  panneau(O.ajouterLieu, fermer => {
    const puis = (/** @type {() => void} */ f) => () => {
      fermer();
      f();
    };
    return [
      h(
        'div.carte-plate',
        ligneSigne(
          PICTOS.salles,
          O.uneSalle,
          O.uneSalleAide,
          puis(() => ecrans.nouvelleSalle(racine, ici)),
          { nom: 'plus-salle' }
        ),
        affiche('falaise') &&
          ligneSigne(
            ICO.falaise,
            O.uneFalaise,
            O.uneFalaiseAide,
            puis(() => nouveauSite(s => ecrans.ficheSite(racine, s.id, ici))),
            { nom: 'plus-site' }
          ),
        ligneSigne(
          'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6',
          O.unFichier,
          O.unFichierAide,
          puis(() => ecrans.ouvrirUnFichier(racine, ici)),
          { nom: 'fichier-recu' }
        )
      )
    ];
  });
}

/** @param {HTMLElement} racine @param {() => void} retour */
export function ecranMesLieux(racine, retour) {
  const ici = () => ecranMesLieux(racine, retour),
    { salles: toutes, sites } = mesLieux(),
    salles = toutes.filter(s => !lire(s, 'archive', false)),
    archivees = toutes.filter(s => lire(s, 'archive', false)),
    vide = !salles.length && !sites.length;
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-ecran': 'mes-lieux' },
      h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('div.titres', h('h1', O.lieux))),
      h(
        'div.contenu',
        h(
          'section.carte',
          vide
            ? h('p.petit', { style: 'margin:0' }, O.aucunLieu)
            : h('div.mes-lieux', ...salles.map(s => ligneSalle(racine, s, ici)), ...sites.map(s => ligneSite(racine, s, ici))),
          h('button.btn', { 'data-nom': 'plus-lieu', on: { click: () => ajouterLieu(racine, ici) } }, O.plusLieu)
        ),
        // 1.17 (B54) : une salle archivée n'est plus proposée, mais reste à portée
        archivees.length > 0 &&
          h(
            'section.carte',
            { 'data-nom': 'archivees' },
            h('h2', T.salles.archivees),
            h('div.mes-lieux', ...archivees.map(s => ligneSalle(racine, s, ici)))
          )
      )
    )
  );
}
