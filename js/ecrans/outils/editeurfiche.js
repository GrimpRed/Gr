// Écrire un exercice à soi, ou changer celui de l'app.

import { FICHES } from '../../noyau/bibliotheque.js';
import { QUALITES } from '../../noyau/capacites.js';
import { normal } from '../../noyau/fiches.js';
import { ajouter, changer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { afficher, h } from '../commun/dom.js';
import { mesExercices } from '../commun/mesdonnees.js';
import { roue } from '../commun/roue.js';

/** @typedef {import('../../noyau/fiches.js').FicheSuivie} FicheSuivie */

const B = T.biblio;

/**
 * Écrit un suivi (l'élément du carnet se crée au premier geste).
 * @param {FicheSuivie} f
 * @param {Record<string, unknown>} v
 */
export async function suivre(f, v) {
  const e = f.elements[0];
  if (e) await changer(coffre.trouver(e.id) ?? e, v);
  else await ajouter('fiche', { base: f.id, ...v });
}

/**
 * Un exercice à soi, ou sa version d'une fiche de l'app (Q112).
 * @param {HTMLElement} racine
 * @param {() => void} retour
 * @param {FicheSuivie} [f]
 */
export function editeurFiche(racine, retour, f) {
  const v = {
    disciplines: [...(f?.disciplines ?? ['maison'])],
    niveau: f?.niveau ?? 1,
    minutes: f?.minutes ?? 10,
    qualites: [...(f?.qualites ?? [])]
  };
  const nom = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'text', maxlength: 80, value: f?.nom ?? '', 'aria-label': B.nom }));
  /** @type {Record<string, HTMLTextAreaElement>} */
  const champs = {};
  for (const k of /** @type {const} */ (['but', 'comment', 'dose', 'reussi', 'securite', 'erreurs', 'facile', 'difficile'])) {
    champs[k] = /** @type {HTMLTextAreaElement} */ (
      h('textarea.texte', { rows: k === 'comment' ? 5 : 2, maxlength: 2000, 'aria-label': B[k] })
    );
    champs[k].value = f?.[k] ?? '';
    champs[k].style.minHeight = k === 'comment' ? '120px' : '64px';
  }
  const err = h('p.erreur', { role: 'alert' });
  const zone = h('div', { style: 'display:flex;flex-direction:column;gap:12px' });
  const bascule = (/** @type {string[]} */ l, /** @type {string} */ x) => (l.includes(x) ? l.filter(y => y !== x) : [...l, x]);
  const d = () =>
    zone.replaceChildren(
      h(
        'div.groupe',
        h('span.titre', B.discipline),
        h(
          'div.boites',
          { style: 'grid-template-columns:repeat(4,1fr)' },
          ...['bloc', 'voie', 'maison', 'course'].map(k =>
            h(
              'button.boite',
              {
                'aria-pressed': String(v.disciplines.includes(k)),
                on: {
                  click: () => {
                    v.disciplines = bascule(v.disciplines, k);
                    d();
                  }
                }
              },
              T.seance.activites[/** @type {'bloc'} */ (k)]
            )
          )
        )
      ),
      h(
        'div.groupe',
        h('span.titre', B.niveau),
        h(
          'div.segments',
          ...B.niveaux.map((x, i) =>
            h(
              'button',
              {
                'aria-pressed': String(v.niveau === i + 1),
                on: {
                  click: () => {
                    v.niveau = i + 1;
                    d();
                  }
                }
              },
              x
            )
          )
        )
      ),
      h(
        'div.lignes',
        h(
          'button.ligne',
          {
            on: {
              click: () =>
                roue(
                  B.minutes,
                  [{ valeurs: [2, 3, 5, 10, 15, 20, 30, 45, 60, 90, 180].map(n => ({ v: n, t: B.min(n) })), choix: v.minutes }],
                  ([x]) => {
                    v.minutes = Number(x);
                    d();
                  }
                )
            }
          },
          h('span.lib', B.minutes),
          h('span.val', B.min(v.minutes)),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        )
      ),
      h(
        'div.groupe',
        h('span.titre', B.qualites),
        h(
          'div.boites',
          { style: 'grid-template-columns:repeat(3,1fr)' },
          ...QUALITES.map(q =>
            h(
              'button.boite',
              {
                'aria-pressed': String(v.qualites.includes(q)),
                on: {
                  click: () => {
                    v.qualites = bascule(v.qualites, q);
                    d();
                  }
                }
              },
              T.capacites.qualites[q]
            )
          )
        )
      )
    );
  d();
  const enregistrer = async () => {
    const n = nom.value.trim();
    if (!n) {
      err.textContent = B.nomManque;
      return;
    }
    if (mesExercices().some(x => x.id !== f?.id && normal(x.nom) === normal(n))) {
      err.textContent = B.nomPris;
      return;
    }
    /** @type {Record<string, unknown>} */
    let val = { nom: n, ...v, ...Object.fromEntries(Object.entries(champs).map(([k, c]) => [k, c.value.trim()])) };
    if (f && !f.amoi) {
      // seulement ce qui diffère de l'original : une fiche corrigée dans l'app continue de suivre
      const o = /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (FICHES.find(x => x.id === f.id)));
      val = Object.fromEntries(Object.entries(val).map(([k, x]) => [k, JSON.stringify(x) === JSON.stringify(o[k]) ? null : x]));
      await suivre(f, val);
    } else if (f) await changer(f.elements[0], val);
    else await ajouter('fiche', { base: '', ...val });
    retour();
  };
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-nom': 'editeur-fiche' },
      h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('h1', f ? B.modifier : B.plus)),
      h(
        'div.contenu',
        h('label.champ', B.nom, nom),
        err,
        zone,
        ...Object.entries(champs).map(([k, c]) =>
          h('label.champ', k === 'comment' ? `${B.comment} · ${B.uneParLigne}` : B[/** @type {'but'} */ (k)], c)
        )
      ),
      h(
        'div.bas.rangee',
        h('button.btn', { on: { click: retour } }, T.cycle.annuler),
        h('button.btn.principal', { on: { click: enregistrer } }, T.enregistrer)
      )
    )
  );
}
