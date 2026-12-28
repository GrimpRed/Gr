// Une routine : une suite d'exercices.

import { ROUTINES } from '../../noyau/bibliotheque.js';
import { nomsCites, normal } from '../../noyau/fiches.js';
import { T } from '../../textes.js';
import { afficher, h } from '../commun/dom.js';
import { mesExercices } from '../commun/mesdonnees.js';
import { ligneFiche } from './choisirexercice.js';

/** @typedef {import('../../noyau/fiches.js').FicheSuivie} FicheSuivie */

/**
 * Une routine : ses étapes, avec les fiches qu'elles citent.
 * @param {HTMLElement} racine
 * @param {string} id
 * @param {() => void} retour
 */
export function ecranRoutine(racine, id, retour) {
  const r = ROUTINES.find(x => x.id === id);
  if (!r) {
    retour();
    return;
  }
  const ici = () => ecranRoutine(racine, id, retour);
  const toutes = mesExercices();
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-nom': 'routine', 'data-ecran': `routine:${id}` },
      h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('h1', r.nom)),
      h(
        'div.contenu',
        ...r.etapes.map(e => {
          const cites = [...new Set([...nomsCites(e.nom), ...nomsCites(e.texte)])]
            .map(n => toutes.find(f => normal(f.nom) === n))
            .filter(x => x !== undefined);
          return h(
            'section.carte',
            { style: 'gap:6px' },
            h('div.ligne-titre-carte', h('b', e.nom), h('span.petit', e.duree)),
            h('span', { style: 'line-height:1.5' }, e.texte),
            cites.length > 0 && h('div.lignes.lignes-plates', ...cites.map(f => ligneFiche(/** @type {FicheSuivie} */ (f), racine, ici)))
          );
        })
      )
    )
  );
}
