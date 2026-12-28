// « Ouvrir… » : reconnaître un fichier reçu (sauvegarde, programme, salle, topo) et l'envoyer au bon endroit.

import * as fichiers from '../../adaptateurs/fichiers.js';
import { FORMAT_TOPO } from '../../noyau/falaise.js';
import { FORMAT_GRIMPE, lireGrimpe } from '../../noyau/importGrimpe.js';
import { FORMAT_SALLE } from '../../noyau/partageSalle.js';
import { FORMAT_PROGRAMME, lireProgramme } from '../../noyau/plan.js';
import { lireEntete } from '../../noyau/sauvegarde.js';
import { T } from '../../textes.js';
import { afficher, h, message } from '../commun/dom.js';
import { recevoirProgramme } from '../cycle/modeles.js';
import { importerSalle } from '../lieux/listesalles.js';
import { importerTopo } from '../lieux/site.js';
import { ecrans } from '../registre.js';
import { integrer } from './sauvegarde.js';

const O = T.outils;

/**
 * « Ouvrir un fichier » : une sauvegarde ou une salle partagée.
 * @param {HTMLElement} racine @param {() => void} retour
 */
export async function ouvrirUnFichier(racine, retour) {
  const f = await fichiers.choisirFichier();
  if (!f) return;
  if (lireEntete(f.texte).ok) {
    await ecrans.ouvrirSauvegarde(
      racine,
      {
        titre: T.restaurer.titreReglages,
        retour,
        ouvert: async (c, entropie) => {
          afficher(racine, h('section.ecran', h('div.verrou', h('p.aide', { role: 'status' }, T.restaurer.attente))));
          try {
            await integrer(c, entropie, { neuf: false });
          } catch {
            retour();
            message(T.restaurer.rate, { long: true });
            return;
          }
          ecrans.ecranResume(racine, c, {
            titre: T.restaurer.ouverte,
            texte: T.restaurer.ajoute,
            bouton: T.restaurer.terminer,
            suite: retour
          });
        }
      },
      f
    );
    return;
  }
  if (f.texte.includes(`"${FORMAT_SALLE}"`)) {
    if (await importerSalle(f.texte)) retour();
    return;
  }
  // 1.2 : un topo de falaise
  if (f.texte.includes(`"${FORMAT_TOPO}"`)) {
    if (await importerTopo(f.texte)) retour();
    return;
  }
  // 0.2 : un programme ou un modèle reçu (Q235) devient un modèle, à utiliser dans « Construire un cycle »
  if (f.texte.includes(`"${FORMAT_PROGRAMME}"`)) {
    const m = lireProgramme(f.texte);
    if (m) {
      const n = await recevoirProgramme(m);
      if (n < 0) return;
      message(T.ajouterPlan.recu(String(m.nom)) + T.activites.recues(n));
      ecrans.ecranModeles(racine, retour);
      return;
    }
  }
  // 0.3 : un export de Grimpe 9.01 (D6) : résumé, puis reprise par fusion
  if (f.texte.includes(`"${FORMAT_GRIMPE}"`)) {
    const g = lireGrimpe(f.texte);
    if (g) {
      ecrans.ecranRepriseGrimpe(racine, g, retour);
      return;
    }
  }
  message(O.fichierInconnu);
}
