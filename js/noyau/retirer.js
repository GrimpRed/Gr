// Ce qui part avec un élément qu'on supprime (1.0.2, B21 et B22). Aucun DOM ; rien n'est écrit ici :
// l'écran passe la liste à `supprimer` (marque « supprimé », D3), et « Annuler » remet tout.

import { estSupprime, lire } from './modele.js';

/** @typedef {import('./modele.js').Element} Element */

/**
 * B21 : une séance part avec ses passages et ses douleurs.
 * @param {Element} seance
 * @param {Element[]} passages
 * @param {Element[]} douleurs
 * @param {Element[]} [mesures] 1.1 : une journée tests part avec ses valeurs
 * @param {Element[]} [suspensions] 1.5
 * @returns {Element[]} la séance en dernier
 */
export function avecSeance(seance, passages, douleurs, mesures = [], suspensions = []) {
  const lies = (/** @type {Element[]} */ l) => l.filter(e => !estSupprime(e) && lire(e, 'seance', '') === seance.id);
  return [...lies(passages), ...lies(douleurs), ...lies(mesures), ...lies(suspensions), seance];
}

/**
 * B22 : une salle part avec ses secteurs, ses blocs et leurs projets ; un bloc qui a des passages
 * reste (l'historique garde sa cote et sa couleur), avec le secteur qu'il cite.
 * @param {Element} salle @param {Element[]} secteurs @param {Element[]} blocs @param {Element[]} passages @param {Element[]} projets
 * @returns {{retirer: Element[], gardes: number}} la salle en dernier ; gardes = blocs gardés pour l'historique
 */
export function avecSalle(salle, secteurs, blocs, passages, projets) {
  const vivants = (/** @type {Element[]} */ l) => l.filter(e => !estSupprime(e));
  const desBlocs = new Set(
    vivants(passages)
      .map(p => String(lire(p, 'bloc', '')))
      .filter(Boolean)
  );
  const siens = vivants(blocs).filter(b => lire(b, 'salle', '') === salle.id);
  const gardes = siens.filter(b => desBlocs.has(b.id));
  const partent = siens.filter(b => !desBlocs.has(b.id));
  const secteursGardes = new Set(gardes.map(b => String(lire(b, 'secteur', ''))));
  const sect = vivants(secteurs).filter(s => lire(s, 'salle', '') === salle.id && !secteursGardes.has(s.id));
  const ids = new Set(partent.map(b => b.id));
  const proj = vivants(projets).filter(p => ids.has(String(lire(p, 'bloc', ''))));
  return { retirer: [...proj, ...partent, ...sect, salle], gardes: gardes.length };
}
