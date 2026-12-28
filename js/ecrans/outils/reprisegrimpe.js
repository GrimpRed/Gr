// Reprendre un export de Grimpe 9.01 (D6), refaisable sans doublon. À retirer un jour (N32).

import { jourMoisAn } from '../../noyau/dates.js';
import { convertirGrimpe } from '../../noyau/importGrimpe.js';
import { lire } from '../../noyau/modele.js';
import { ajouter, changer, monCarnet, proprietaire } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { afficher, h, message } from '../commun/dom.js';
import { monProfil } from '../commun/mesdonnees.js';

/**
 * Reprendre Grimpe 9.01 : ce qui sera repris, ce qui ne l'est pas, puis la reprise (fusion, sans doublon).
 * @param {HTMLElement} racine @param {any} g l'export lu @param {() => void} retour
 */
export function ecranRepriseGrimpe(racine, g, retour) {
  const R = T.reprise;
  const r = convertirGrimpe(g, { auteur: proprietaire(), carnet: monCarnet() });
  const z = r.resume;
  const exporte = Date.parse(String(g.exporteLe || ''));
  const pasRepris = [z.sansDate ? R.sansDate(z.sansDate) : '', z.autres ? R.autres(z.autres) : '', R.passees].filter(Boolean);
  const reprendre = async () => {
    afficher(racine, h('section.ecran', h('div.verrou', h('p.aide', { role: 'status' }, R.attente))));
    /** @type {number} */
    let n;
    try {
      n = await coffre.importer(r.elements);
    } catch {
      retour();
      message(T.pasEnregistre, { long: true });
      return;
    }
    const profil = monProfil();
    if (z.prenom && (!profil || !String(lire(profil, 'prenom', '')))) {
      if (profil) await changer(profil, { prenom: z.prenom });
      else await ajouter('profil', { prenom: z.prenom });
    }
    afficher(
      racine,
      h(
        'section.ecran',
        { 'data-nom': 'reprise-faite' },
        h('header.entete', h('h1', R.fait)),
        h('div.contenu', h('section.carte', h('b', R.ajoutes(n)), h('span', R.suite)), h('section.rappel', h('span', R.attention))),
        h('div.bas', h('button.btn.principal', { on: { click: retour } }, R.terminer))
      )
    );
  };
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-nom': 'reprise-grimpe' },
      h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('div.titres', h('h1', R.titre))),
      h(
        'div.contenu',
        h(
          'section.carte-cycle-nuit',
          h('span.sur-nuit', R.de(z.prenom)),
          h('b.titre-jour', R.contenu),
          z.premiere > 0 && h('span.sous-jour', R.periode(jourMoisAn(z.premiere), jourMoisAn(z.derniere))),
          exporte > 0 && h('span.sous-jour', R.exporteLe(jourMoisAn(exporte)))
        ),
        h('section.carte', { style: 'gap:4px' }, ...R.lignes(z).map(l => h('span', { style: 'font-size:calc(15px*var(--t))' }, l))),
        h('section.carte', { style: 'gap:4px' }, h('h2', R.pasRepris), ...pasRepris.map(l => h('span.petit', `· ${l}`))),
        h('p.petit', { style: 'margin:0' }, R.sansDoublon),
        h('section.rappel', h('span', R.attention))
      ),
      h(
        'div.bas',
        h('button.btn', { on: { click: retour } }, R.annuler),
        h('button.btn.principal', { 'data-nom': 'reprendre', on: { click: reprendre } }, R.reprendre)
      )
    )
  );
}
