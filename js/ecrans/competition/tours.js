// Corriger les tours d'une compétition finie.

import * as K from '../../noyau/competition.js';
import { heureCourte } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { afficher, h } from '../commun/dom.js';
import { enFile, ligneClassement, nomCompetition } from './compcommun.js';
import { corpsTour, panneauHeures, segTours, tourVu } from './tour.js';

const X = T.competition;

/**
 * Les tours, après coup : mêmes blocs, et les heures de chaque tour.
 * @param {HTMLElement} racine
 * @param {string} id
 * @param {() => void} retour
 */
export function ecranTours(racine, id, retour) {
  const s = coffre.trouver(id);
  if (!s || lire(s, 'supprime', false)) {
    retour();
    return;
  }
  const ici = () => {
    if (document.querySelector(`[data-ecran="tours:${id}"]`)) ecranTours(racine, id, retour);
  };
  const vu = tourVu(s),
    t = K.toursDe(s).find(x => x.cle === vu);
  const partir = () => {
    /** @type {HTMLElement|null} */ (document.activeElement)?.blur();
    void enFile(async () => retour());
  };
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-ecran': `tours:${id}` },
      h(
        'header.entete',
        h('button.icone', { 'aria-label': T.retour, on: { click: partir } }, '‹'),
        h('div.titres', h('h1', nomCompetition(s)), h('span.sous-titre', `${X.resultats} · ${X.formats[K.formatDe(s)].toLowerCase()}`))
      ),
      h(
        'div.contenu',
        segTours(s, vu, ici),
        h(
          'div.lignes',
          h(
            'button.ligne',
            { 'data-nom': 'heures-tour', on: { click: () => panneauHeures(coffre.trouver(id) ?? s, vu, ici) } },
            h('span.lib', X.heures, h('span.petit', X.heuresAide)),
            h('span.val', t?.debut && t.fin ? X.tourDe(heureCourte(t.debut), heureCourte(t.fin)) : X.heuresVides),
            h('span.fleche', { 'aria-hidden': 'true' }, '›')
          )
        ),
        ...corpsTour(s, vu, { direct: false, ici }),
        ligneClassement(id)
      ),
      h('div.bas', h('button.btn.principal', { on: { click: partir } }, T.enregistrer))
    )
  );
}
