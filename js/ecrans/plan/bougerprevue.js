// Déplacer, copier ou sauter une séance prévue.

import { depuisIso, iso, minuit, plusJours } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import { ajouter, changer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { h, message, panneau } from '../commun/dom.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */

const V = T.prevue;

/**
 * Q63 : déplacer une séance prévue à un autre jour (seule cette séance bouge).
 * @param {Element} p
 * @param {() => void} apres
 */
export function deplacer(p, apres) {
  const jour = Number(lire(p, 'jour', 0));
  panneau(V.deplacer, fermer => {
    const c = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'date', value: iso(jour), 'aria-label': V.jour }));
    return [
      h('span.petit', V.deplacerAide),
      h('label.champ', V.jour, c),
      h(
        'button.btn.principal',
        {
          on: {
            click: async () => {
              if (!c.value) return;
              await deplacerVers(p, depuisIso(c.value));
              fermer();
              message(V.deplacee);
              apres();
            }
          }
        },
        T.enregistrer
      )
    ];
  });
}

/**
 * Déplace une prévue à un jour (minuit) ; elle garde ce jour même si son cycle change ensuite.
 * @param {Element} p
 * @param {number} jour
 */
export async function deplacerVers(p, jour) {
  const el = coffre.trouver(p.id) ?? p;
  await changer(el, { jour: minuit(jour), deplacee: true });
}

/**
 * Q158 : copier une séance prévue vers une autre date.
 * @param {Element} p
 * @param {() => void} apres
 */
export function copier(p, apres) {
  panneau(V.copier, fermer => {
    const c = /** @type {HTMLInputElement} */ (
      h('input.texte', { type: 'date', value: iso(plusJours(Number(lire(p, 'jour', 0)), 7)), 'aria-label': V.jour })
    );
    return [
      h('span.petit', V.copierAide),
      h('label.champ', V.jour, c),
      h(
        'button.btn.principal',
        {
          on: {
            click: async () => {
              if (!c.value) return;
              const garder = [
                'activite',
                'titre',
                'consigne',
                'etapes',
                'parties',
                'planB',
                'duree',
                'effort',
                'salle',
                'source',
                'coach',
                'lieu',
                'format',
                'categorie',
                'objectifs',
                'bareme',
                'importance',
                'moment'
              ];
              await ajouter('prevue', {
                ...Object.fromEntries(garder.map(k => [k, lire(p, k)]).filter(([, v]) => v !== undefined)),
                jour: depuisIso(c.value)
              });
              fermer();
              message(V.copiee);
              apres();
            }
          }
        },
        V.copierBtn
      )
    ];
  });
}

/**
 * Sauter une séance prévue, avec une raison en puces (K : Fatigue · Douleur · Temps · Pas de partenaire · Autre).
 * @param {Element} p
 * @param {() => void} apres
 */
export function sauter(p, apres) {
  panneau(V.sauter, fermer => [
    h('span.petit', V.raisonAide),
    h(
      'div.lignes',
      ...V.raisons.map(r =>
        h(
          'button.ligne',
          {
            on: {
              click: async () => {
                await changer(p, { sautee: true, raisonSaut: r });
                fermer();
                message(V.sauteeOk);
                apres();
              }
            }
          },
          h('span.lib', r)
        )
      )
    ),
    h(
      'button.btn',
      {
        on: {
          click: async () => {
            await changer(p, { sautee: true, raisonSaut: '' });
            fermer();
            message(V.sauteeOk);
            apres();
          }
        }
      },
      V.sansRaison
    )
  ]);
}
