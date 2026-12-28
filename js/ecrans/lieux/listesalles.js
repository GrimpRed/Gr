// Une salle dans la liste des lieux, et une salle reçue en fichier.

import { fusionnerElement } from '../../noyau/fusion.js';
import { lire } from '../../noyau/modele.js';
import { lireSalle } from '../../noyau/partageSalle.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { h, message } from '../commun/dom.js';
import { crayon } from '../commun/tuiles.js';
import { ecrans } from '../registre.js';
import { blocsDe, classeSalle, disciplinesDe } from './sallecommun.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */

const S = T.salles;

/**
 * Ajoute une salle reçue (fichier en clair, D4) ; dit ce qui s'est passé.
 * @param {string} texte @returns {Promise<boolean>}
 */
export async function importerSalle(texte) {
  try {
    const els = lireSalle(texte);
    await coffre.enUneFois(async () => {
      for (const e of els) {
        const deja = coffre.trouver(e.id);
        if (deja && deja.type !== e.type) continue; // 1.2 : un fichier reçu ne touche jamais à autre chose qu'une salle
        // A5 : un fichier reçu ne démonte pas un bloc qu'on a déjà
        if (deja && 'archive' in e.champs) {
          const { archive, ...reste } = e.champs;
          void archive;
          e.champs = reste;
        }
        await coffre.enregistrer(deja ? fusionnerElement(deja, e) : e);
      }
    });
    message(S.recue(String(lire(/** @type {Element} */ (els.find(e => e.type === 'salle')), 'nom', ''))));
    return true;
  } catch (e) {
    message(S.fichierRefuse);
    return false;
  }
}

/**
 * Un lieu en une ligne, à sa couleur ; ✎ = modifier toute la salle (R8).
 * @param {HTMLElement} racine
 * @param {Element} s
 * @param {() => void} revenir
 */
export function ligneSalle(racine, s, revenir) {
  const ds = disciplinesDe(s),
    nb = blocsDe(s.id).filter(b => !lire(b, 'archive', false)).length;
  return h(
    'div.carte-salle',
    { class: classeSalle(s) },
    h(
      'button.corps-salle',
      { on: { click: () => ecrans.ficheSalle(racine, s.id, revenir) } },
      h('b', String(lire(s, 'nom', ''))),
      h('span', `${ds.map(d => (d === 'bloc' ? 'Bloc' : 'Voie')).join(' · ')} · ${S.nbBlocs(nb, ds.length === 1 && ds[0] === 'voie')}`)
    ),
    crayon(S.modifierSalle(String(lire(s, 'nom', ''))), () => ecrans.ecranModifierSalle(racine, s.id, revenir))
  );
}
