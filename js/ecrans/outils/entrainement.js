// Réglages › « Comment tu t'entraînes ? » (Gᴿ 1.9, PR12) : la réponse, ce qu'elle changerait, et chaque réglage à part.

import { versionDe } from '../../noyau/capacites.js';
import * as EN from '../../noyau/entrainement.js';
import { ajouter, changer, ensemble } from '../../session.js';
import { T } from '../../textes.js';
import { h, message, panneau } from '../commun/dom.js';
import { ceQueJaffiche, elementsTests, mesDeparts, mesTests, monEntrainement, monProfil } from '../commun/mesdonnees.js';
import { allumerDoigts } from '../corps/doigtscommun.js';

/** @typedef {EN.Mode} Mode */

const X = T.entrainement;

/** @param {Record<string, unknown>} v */
const ecrire = async v => {
  const p = monProfil();
  if (p) await changer(p, v);
  else await ajouter('profil', v);
};

const dire = (/** @type {keyof EN.Departs} */ k, /** @type {any} */ v) =>
  k === 'exercices' ? X.ordres[/** @type {'tous'} */ (v)] : v ? X.oui : X.non;

/** Les trois réponses, à toucher. @param {string} choisi @param {(m: Mode) => void} f */
const reponses = (choisi, f) =>
  h(
    'div.lignes',
    { role: 'group', 'aria-label': X.titre },
    ...EN.MODES.map(m =>
      h(
        'button.ligne',
        { 'aria-pressed': String(choisi === m), 'data-mode': m, on: { click: () => f(m) } },
        h('span.lib', X.modes[m][0], h('span.petit', X.modes[m][1])),
        h('span.val', { class: choisi === m ? 'choisie' : '' }, choisi === m ? '✓' : '›')
      )
    )
  );

/** La carte de Réglages. @param {() => void} ici */
export function groupeEntrainement(ici) {
  const m = monEntrainement(),
    d = mesDeparts();
  const inter = (/** @type {'seances'|'kilos'} */ k) =>
    h(
      'button.ligne',
      {
        role: 'switch',
        'aria-checked': String(d[k]),
        'data-depart': k,
        on: {
          click: async () => {
            await ecrire({ departs: { ...d, [k]: !d[k] } });
            ici();
          }
        }
      },
      h('span.lib', X.departs[k], h('span.petit', X.aides[k])),
      h('span.interrupteur', { 'aria-hidden': 'true' })
    );
  return h(
    'div.groupe',
    { 'data-nom': 'entrainement' },
    h('span.titre', X.titre),
    h(
      'div.lignes',
      h(
        'button.ligne',
        {
          'data-nom': 'choisir-mode',
          on: {
            click: () =>
              panneau(X.titre, fermer => [
                reponses(m, k => {
                  fermer();
                  if (k !== m) ceQuiChange(k, ici);
                }),
                h('p.petit', { style: 'margin:0' }, X.aide)
              ])
          }
        },
        h('span.lib', EN.estMode(m) ? X.modes[m][0] : X.pasDit, h('span.petit', X.aideCourte)),
        h('span.fleche', { 'aria-hidden': 'true' }, '›')
      ),
      inter('seances'),
      h(
        'button.ligne',
        {
          'data-depart': 'exercices',
          on: {
            click: () =>
              panneau(X.departs.exercices, fermer => [
                h(
                  'div.lignes',
                  .../** @type {const} */ (['debutant', 'niveau', 'tous']).map(k =>
                    h(
                      'button.ligne',
                      {
                        'aria-pressed': String(d.exercices === k),
                        'data-ordre': k,
                        on: {
                          click: async () => {
                            fermer();
                            await ecrire({ departs: { ...d, exercices: k } });
                            ici();
                          }
                        }
                      },
                      h('span.lib', X.ordres[k]),
                      d.exercices === k && h('span.val.choisie', '✓')
                    )
                  )
                )
              ])
          }
        },
        h('span.lib', X.departs.exercices),
        h('span.val', X.ordres[d.exercices]),
        h('span.fleche', { 'aria-hidden': 'true' }, '›')
      ),
      inter('kilos')
    )
  );
}

/**
 * Changer de réponse : la liste, puis « Appliquer » ou « Garder mes réglages ».
 * @param {Mode} m
 * @param {() => void} apres
 */
function ceQuiChange(m, apres) {
  const l = EN.changements(mesDeparts(), m);
  const garder = async (/** @type {boolean} */ appliquer) => {
    await ecrire({ entrainement: m, ...(appliquer ? { departs: EN.DEPARTS[m] } : {}) });
    apres();
    if (m === 'coach') proposer(apres);
  };
  if (!l.length) {
    void garder(false);
    return;
  }
  panneau(X.modes[m][0], fermer => [
    h('p', { style: 'margin:0;line-height:1.5' }, X.ceQuiChange),
    h(
      'div.liste-changes',
      { 'data-nom': 'changements' },
      ...l.map(c => h('div.un-change', h('span', X.departs[c.k]), h('b', X.vers(dire(c.k, c.avant), dire(c.k, c.apres)))))
    ),
    h('p.petit', { style: 'margin:0' }, X.rienEfface),
    h(
      'div.rangee.deux',
      h(
        'button.btn',
        {
          'data-nom': 'garder-reglages',
          on: {
            click: async () => {
              fermer();
              await garder(false);
            }
          }
        },
        X.garder
      ),
      h(
        'button.btn.principal',
        {
          'data-nom': 'appliquer-mode',
          on: {
            click: async () => {
              fermer();
              await garder(true);
            }
          }
        },
        X.appliquer
      )
    )
  ]);
}

/** Avec un coach ou un programme : ce que l'app propose d'allumer, rien d'office. @param {() => void} apres */
export function proposer(apres) {
  const t = mesTests().find(x => x.cle === 'suspension-max'),
    doigts = ceQueJaffiche().doigts;
  if ((!t || t.relatif) && doigts) return;
  panneau(X.siTuVeux, fermer => [
    h('p.petit', { style: 'margin:0' }, X.siTuVeuxAide),
    h(
      'div.lignes',
      t &&
        !t.relatif &&
        h(
          'button.ligne',
          {
            'data-nom': 'proposer-poids',
            on: {
              click: async () => {
                fermer();
                await ensemble(async () => {
                  const e = versionDe(elementsTests(), t.cle);
                  if (e) await changer(e, { relatif: true });
                  else await ajouter('test', { base: t.cle, actif: t.actif, relatif: true });
                });
                message(X.allume);
                apres();
                proposer(apres);
              }
            }
          },
          h('span.lib', X.poids, h('span.petit', X.poidsAide)),
          h('span.val', '+')
        ),
      !doigts &&
        h(
          'button.ligne',
          {
            'data-nom': 'proposer-doigts',
            on: {
              click: () => {
                fermer();
                allumerDoigts(() => {
                  message(X.allume);
                  apres();
                  proposer(apres);
                });
              }
            }
          },
          h('span.lib', X.doigts, h('span.petit', X.doigtsAide)),
          h('span.val', '+')
        )
    ),
    h('p.petit', { style: 'margin:0' }, X.cotes),
    h('button.btn', { on: { click: fermer } }, X.plusTard)
  ]);
}
