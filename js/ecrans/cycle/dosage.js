// Tout le dosage d'un cycle sur un écran : une ligne par exercice, une colonne par semaine.

import * as PA from '../../noyau/parties.js';
import { T } from '../../textes.js';
import { lettreAct } from '../commun/activite.js';
import { afficher, h } from '../commun/dom.js';
import { nomAct } from '../commun/mesdonnees.js';
import { nombres, roue } from '../commun/roue.js';

/** @typedef {import('../../noyau/plan.js').Gabarit} Gabarit */
/** @typedef {import('../../noyau/plan.js').Brouillon} Brouillon */

const X = T.parties;

// ---- Le dosage des semaines (W5) ----
/**
 * @param {HTMLElement} racine
 * @param {Brouillon} b
 * @param {Array<{j: number, a: string, g: Gabarit}>} seances celles du cycle
 * @param {(j: number, a: string, g: Gabarit) => void} changer
 * @param {() => void} retour
 */
export function ecranDosage(racine, b, seances, changer, retour) {
  const n = b.semaines,
    zone = h('div.contenu'),
    enParties = seances.filter(s => s.g.parties?.length);
  const tete = () =>
    h(
      'div.ligne-dosage.tete-dosage',
      { style: `--n:${n}` },
      h('span'),
      ...b.phases.map((p, i) => h('span.sem-dosage', { class: p }, `S${i + 1}`))
    );
  const dessiner = () => {
    /** @type {{s: number, pct: number, quoi: string}|null} */
    let plus = null;
    const cartes = enParties
      .map(s => {
        const lignes = PA.lignesDe(s.g.parties ?? []).filter(l => l.n.length && (l.type !== 'texte' || l.unite) && !(l.type === 'exercice' && l.sansSerie));
        for (const l of lignes)
          if (l.type === 'grimper' && l.mode === 'essais') {
            const x = PA.plusForteHausse(PA.etendre(l.n, n));
            if (x && (!plus || x.pct > plus.pct))
              plus = { s: x.semaine, pct: x.pct, quoi: PA.titreLigne(l).replace(/^./, c => c.toLocaleLowerCase('fr')) };
          }
        return lignes.length
          ? h(
              'section.carte.carte-dosage',
              h('div.ligne-titre-carte', lettreAct(s.a), h('b', s.g.titre || nomAct(s.a))),
              n > 1 ? tete() : '',
              ...lignes.map(l =>
                h(
                  'div.ligne-dosage',
                  { style: `--n:${n}` },
                  h('span.quoi', l.type === 'exercice' ? l.nom : PA.titreLigne(l)),
                  ...PA.etendre(l.n, n).map((v, i) =>
                    h(
                      'button.val-dosage',
                      {
                        class: v ? '' : 'zero',
                        'aria-label': `${PA.titreLigne(l)}, ${X.semaineN(i + 1, String(v))}`,
                        on: {
                          click: () =>
                            roue(`${PA.titreLigne(l)} · S${i + 1}`, [{ valeurs: nombres(0, Math.max(X.nMax, v)), choix: v }], ([x]) => {
                              l.n = PA.etendre(l.n, n);
                              l.n[i] = Number(x);
                              changer(s.j, s.a, s.g);
                              dessiner();
                            })
                        }
                      },
                      String(v)
                    )
                  )
                )
              )
            )
          : null;
      })
      .filter(x => x !== null);
    const fort = /** @type {{s: number, pct: number, quoi: string}|null} */ (plus),
      autres = seances.length - enParties.length;
    zone.replaceChildren(
      ...(cartes.length ? cartes : [h('p.aide', X.dosageVide)]),
      ...(fort
        ? [
            h(
              'div.rappel',
              { style: 'padding:10px 12px', 'data-nom': 'hausse' },
              h('span', h('b', X.hausse(fort.s, fort.pct, fort.quoi)[0]), X.hausse(fort.s, fort.pct, fort.quoi)[1])
            )
          ]
        : []),
      h('p.petit', { style: 'margin:0' }, X.dosageAide),
      ...(autres ? [h('p.petit', { style: 'margin:0' }, X.surTexte(autres))] : [])
    );
  };
  dessiner();
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-ecran': 'dosage', 'data-nom': 'dosage' },
      h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('h1', X.dosage)),
      zone,
      h('div.bas', h('button.btn', { on: { click: retour } }, X.revenir))
    )
  );
}
