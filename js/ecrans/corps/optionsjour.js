// Ce que je suis en plus dans Mon jour (poids, pouls…).

import { lire } from '../../noyau/modele.js';
import { ajouter, changer } from '../../session.js';
import { T } from '../../textes.js';
import { h, panneau } from '../commun/dom.js';
import { monProfil } from '../commun/mesdonnees.js';
import { jourDe, noterJour } from './jourcommun.js';

const J = T.jour;

/** 1.1 (Q238) : ce que l'athlète suit en plus, éteint par défaut. */
export const OPTIONS = /** @type {const} */ (['fc', 'poids', 'motivation', 'stress', 'cycle']);

/** @returns {string[]} */
export function optionsJour() {
  const p = monProfil();
  const l = p ? lire(p, 'optionsJour', /** @type {string[]} */ ([])) : [];
  return OPTIONS.filter(k => l.includes(k));
}

const champDe = (/** @type {string} */ k) => (k === 'cycle' ? 'regles' : k);

const nomOption = (/** @type {string} */ k) => J.opts[/** @type {'fc'} */ (k)][0];

/**
 * Une ligne « FC au repos 52 », « Stress + » : un toucher note la valeur du jour.
 * @param {string} k
 * @param {string} cle
 * @param {() => void} fermer
 * @param {() => void} apres
 */
export function ligneOption(k, cle, fermer, apres) {
  const j = jourDe(cle);
  const v = j ? lire(j, champDe(k), 0) : 0;
  const nom = nomOption(k);
  const valeur =
    k === 'cycle' ? (v ? '✓' : '+') : v ? `${String(v).replace('.', ',')}${k === 'poids' ? ' kg' : k === 'fc' ? '' : '/5'}` : '+';
  return h(
    'button.ligne',
    {
      'data-nom': `option-${k}`,
      'aria-label': J.noterOption(nom),
      on: {
        click: async () => {
          fermer();
          if (k === 'cycle') {
            await noterJour(cle, { regles: !v });
            apres();
            return;
          }
          panneauOption(k, cle, apres);
        }
      }
    },
    h('span.lib', k === 'cycle' ? J.reglesAujourdhui : nom),
    h('b.val', valeur)
  );
}

/**
 * Noter une option (échelle de 1 à 5, ou un nombre).
 * @param {string} k
 * @param {string} cle
 * @param {() => void} apres
 */
function panneauOption(k, cle, apres) {
  const j = jourDe(cle);
  const v = j ? Number(lire(j, k, 0)) : 0;
  const [nom, aide] = J.opts[/** @type {'fc'} */ (k)];
  panneau(nom, fermer => {
    const garder = async (/** @type {number} */ n) => {
      await noterJour(cle, { [k]: n });
      fermer();
      apres();
    };
    if (k === 'motivation' || k === 'stress')
      return [
        h('p.aide', aide),
        h(
          'div.boites',
          { role: 'radiogroup', 'aria-label': nom, style: 'grid-template-columns:repeat(5,1fr)' },
          ...[1, 2, 3, 4, 5].map(n =>
            h(
              'button.boite',
              {
                role: 'radio',
                'aria-checked': String(v === n),
                'aria-pressed': String(v === n),
                style: 'min-height:52px;font-size:calc(18px*var(--t))',
                on: { click: () => garder(v === n ? 0 : n) }
              },
              String(n)
            )
          )
        )
      ];
    const [min, max] = k === 'fc' ? [25, 220] : [20, 250];
    const el = /** @type {HTMLInputElement} */ (
      h('input.texte', { type: 'text', inputmode: 'decimal', maxlength: 6, value: v ? String(v).replace('.', ',') : '', 'aria-label': nom })
    );
    const err = h('p.erreur', { role: 'alert' });
    return [
      h('label.champ', `${nom} · ${aide}`, el),
      err,
      h(
        'button.btn.principal',
        {
          on: {
            click: () => {
              const n = Number(el.value.trim().replace(',', '.'));
              if (!el.value.trim()) {
                void garder(0);
                return;
              }
              if (!Number.isFinite(n) || n < min || n > max) {
                err.textContent = J.valeurFausse(min, max);
                return;
              }
              void garder(k === 'fc' ? Math.round(n) : Math.round(n * 10) / 10);
            }
          }
        },
        T.enregistrer
      )
    ];
  });
}

/** Choisir ce qu'on suit dans Mon jour. @param {() => void} apres */
export function panneauOptions(apres) {
  panneau(J.optionsTitre, fermer => {
    const zone = h('div.lignes');
    const d = () =>
      zone.replaceChildren(
        ...OPTIONS.map(k => {
          const on = optionsJour().includes(k);
          return h(
            'button.ligne',
            {
              role: 'switch',
              'aria-checked': String(on),
              on: {
                click: async () => {
                  const l = on ? optionsJour().filter(x => x !== k) : [...optionsJour(), k];
                  const p = monProfil();
                  if (p) await changer(p, { optionsJour: l });
                  else await ajouter('profil', { optionsJour: l });
                  d();
                }
              }
            },
            h('span.lib', nomOption(k), h('span.petit', J.opts[k][1])),
            h('span.interrupteur', { 'aria-hidden': 'true', 'aria-checked': String(on) })
          );
        })
      );
    d();
    return [
      h('p.aide', J.optionsAide),
      zone,
      h(
        'button.btn.principal',
        {
          on: {
            click: () => {
              fermer();
              apres();
            }
          }
        },
        T.enregistrer
      )
    ];
  });
}
