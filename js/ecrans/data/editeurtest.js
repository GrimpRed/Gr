// Écrire ou modifier un test. Le nom relie un test à ses valeurs : le changer demande si c'est le même.

import { AUTO, BATTERIE, ecrire, memeNom, QUALITES, versionDe } from '../../noyau/capacites.js';
import { jourMoisAn } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import { ajouter, changer, ensemble, monCarnet, supprimer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { afficher, h, message, panneau } from '../commun/dom.js';
import { elementsTests, mesObjectifs, mesTests } from '../commun/mesdonnees.js';
import { nombres, roue } from '../commun/roue.js';
import { ecrans } from '../registre.js';
import { conditions } from './testcommun.js';

/** @typedef {import('../../noyau/capacites.js').Test} Test */
/** @typedef {import('../../noyau/capacites.js').Qualite} Qualite */

const C = T.capacites;
const B = T.batterie;

/**
 * Créer un test à soi, ou changer un test (celui de l'app garde son original).
 * @param {HTMLElement} racine
 * @param {() => void} retour
 * @param {Test} [t]
 */
export function editeurTest(racine, retour, t) {
  const v = {
    qualite: /** @type {Qualite} */ (t?.qualite ?? 'tirage'),
    sens: t?.sens ?? 'haut',
    essais: t?.essais ?? 1,
    repos: t?.repos ?? 120,
    cotes: t?.cotes ?? false,
    relatif: t?.relatif ?? false,
    prise: t?.prise ?? 0,
    tenue: t?.tenue ?? 0
  };
  const nom = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'text', maxlength: 60, value: t?.nom ?? '', 'aria-label': B.nom }));
  const unite = /** @type {HTMLInputElement} */ (
    h('input.texte', {
      type: 'text',
      maxlength: 12,
      value: t?.uniteSaisie ?? '',
      placeholder: B.uniteAide,
      'aria-label': B.unite,
      on: { change: () => d() }
    })
  );
  const interrupteur = (/** @type {'cotes'|'relatif'} */ k) =>
    h(
      'button.ligne',
      {
        role: 'switch',
        'aria-checked': String(v[k]),
        'data-nom': `test-${k}`,
        on: {
          click: () => {
            v[k] = !v[k];
            d();
          }
        }
      },
      h('span.lib', B[k], h('span.petit', B.aides[k])),
      h('span.interrupteur', { 'aria-hidden': 'true' })
    );
  const condition = (/** @type {'prise'|'tenue'} */ k, /** @type {number[]} */ l, /** @type {(n: number) => string} */ dire) =>
    h(
      'button.ligne',
      {
        'data-nom': `test-${k}`,
        on: {
          click: () =>
            roue(
              B[k === 'prise' ? 'laPrise' : 'laTenue'],
              [{ valeurs: [...new Set([0, v[k], ...l])].sort((a, b) => a - b).map(n => ({ v: n, t: n ? dire(n) : '—' })), choix: v[k] }],
              ([x]) => {
                v[k] = Number(x);
                d();
              }
            )
        }
      },
      h('span.lib', B[k === 'prise' ? 'laPrise' : 'laTenue']),
      h('span.val', v[k] ? dire(v[k]) : '—'),
      h('span.fleche', { 'aria-hidden': 'true' }, '›')
    );
  const protocole = /** @type {HTMLTextAreaElement} */ (
    h('textarea.texte', { rows: 4, maxlength: 1000, placeholder: B.protocoleAide, 'aria-label': B.protocole })
  );
  protocole.value = t?.protocole ?? '';
  const err = h('p.erreur', { role: 'alert' });
  const zone = h('div', { style: 'display:flex;flex-direction:column;gap:12px' });
  const d = () =>
    zone.replaceChildren(
      h(
        'div.lignes',
        h(
          'button.ligne',
          {
            on: {
              click: () =>
                roue(B.qualite, [{ valeurs: QUALITES.map(q => ({ v: q, t: C.qualites[q] })), choix: v.qualite }], ([x]) => {
                  v.qualite = /** @type {Qualite} */ (x);
                  d();
                })
            }
          },
          h('span.lib', B.qualite),
          h('span.val', C.qualites[v.qualite]),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        ),
        h(
          'button.ligne',
          {
            on: {
              click: () =>
                roue(B.essais, [{ valeurs: nombres(1, 10), choix: v.essais }], ([x]) => {
                  v.essais = Number(x);
                  d();
                })
            }
          },
          h('span.lib', B.essais),
          h('span.val', String(v.essais)),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        ),
        h(
          'button.ligne',
          {
            on: {
              click: () =>
                roue(
                  B.repos,
                  [{ valeurs: [0, 30, 60, 90, 120, 180, 240, 300, 600].map(n => ({ v: n, t: n ? ecrire(n, 's') : '—' })), choix: v.repos }],
                  ([x]) => {
                    v.repos = Number(x);
                    d();
                  }
                )
            }
          },
          h('span.lib', B.repos),
          h('span.val', v.repos ? ecrire(v.repos, 's') : '—'),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        ),
        (v.qualite === 'doigts' || t?.doigts) &&
          condition(
            'prise',
            nombres(4, 60).map(x => Number(x.v)),
            n => `${n} mm`
          ),
        (v.qualite === 'doigts' || t?.doigts) &&
          unite.value.trim() !== 's' &&
          condition('tenue', [3, 5, 6, 7, 8, 10, 12, 15, 20, 30], n => ecrire(n, 's')),
        interrupteur('cotes'),
        unite.value.trim() === 'kg' && interrupteur('relatif')
      ),
      h(
        'div.groupe',
        h('span.titre', B.sens),
        h(
          'div.segments',
          { role: 'group', 'aria-label': B.sens },
          .../** @type {const} */ (['haut', 'bas']).map(k =>
            h(
              'button',
              {
                'aria-pressed': String(v.sens === k),
                on: {
                  click: () => {
                    v.sens = k;
                    d();
                  }
                }
              },
              B[k]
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
    if (mesTests().some(x => x.cle !== t?.cle && memeNom(x.nom, n)) || AUTO.some(a => memeNom(a.nom, n))) {
      err.textContent = B.nomPris;
      return;
    }
    const val = { nom: n, unite: unite.value.trim(), protocole: protocole.value.trim(), ...v };
    if (!t) await ajouter('test', { base: '', actif: true, ...val });
    else {
      const e = t.amoi ? coffre.trouver(t.cle) : versionDe(elementsTests(), t.cle);
      if (e) await changer(e, val);
      else await ajouter('test', { base: t.cle, actif: t.actif, ...val });
      if (t.nom !== n) {
        await demanderRenommer(t.nom, n, retour);
        return;
      }
      // 1.9 (PR3) : une autre prise ou une autre durée : le même test, ou un nouveau ?
      if (v.prise !== t.prise || v.tenue !== t.tenue) {
        await demanderConditions(t, retour);
        return;
      }
    }
    retour();
  };
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-nom': 'editeur-test' },
      h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('h1', t ? B.modifier : B.nouveau)),
      h(
        'div.contenu',
        h('label.champ', B.nom, nom),
        h('label.champ', B.unite, unite),
        zone,
        h('label.champ', B.protocole, protocole),
        err,
        t?.change &&
          h(
            'button.btn',
            {
              on: {
                click: async () => {
                  const e = versionDe(elementsTests(), t.cle);
                  if (!e) return;
                  const o = BATTERIE.find(b => b.cle === t.cle);
                  if (!o) return;
                  await changer(e, {
                    nom: o.nom,
                    qualite: o.qualite,
                    unite: o.unite,
                    sens: o.sens,
                    protocole: o.protocole,
                    essais: o.essais,
                    repos: o.repos,
                    prise: o.prise ?? 0,
                    tenue: o.tenue ?? 0,
                    cotes: false,
                    relatif: false
                  });
                  if (t.nom !== o.nom) await demanderRenommer(t.nom, o.nom, retour);
                  else retour();
                }
              }
            },
            B.original
          ),
        t?.amoi &&
          h(
            'button.btn.danger',
            {
              on: {
                click: async () => {
                  const e = coffre.trouver(t.cle);
                  if (!e) return;
                  const r = await supprimer([e]);
                  ecrans.ecranBatterie(racine, retour);
                  message(B.supprime, {
                    annuler: async () => {
                      await r();
                      ecrans.ecranBatterie(racine, retour);
                    }
                  });
                }
              }
            },
            B.supprimer
          ),
        t?.amoi && h('span.petit', B.supprimerAide)
      ),
      h(
        'div.bas.rangee',
        h('button.btn', { on: { click: retour } }, T.cycle.annuler),
        h('button.btn.principal', { on: { click: enregistrer } }, T.enregistrer)
      )
    )
  );
}

/**
 * Q344 (1.2, Red) : un test change de nom ; ses anciennes valeurs suivent-elles ? Demandé à chaque fois qu'il y en a.
 * « Le même test » : valeurs et critères de Cap prennent le nouveau nom ; « le test a changé » : ils gardent l'ancien.
 * @param {string} de @param {string} a @param {() => void} apres
 */
async function demanderRenommer(de, a, apres) {
  await coffre.toutOuvrir();
  const n = coffre.liste('mesure').filter(x => x.carnet === monCarnet() && memeNom(String(lire(x, 'test', '')), de)).length;
  const c = mesObjectifs().reduce(
    (k, o) => k + /** @type {any[]} */ (lire(o, 'criteres', [])).filter(x => x.type === 'test' && memeNom(x.test, de)).length,
    0
  );
  apres();
  // même nom à la casse près : rien ne se sépare, tout suit
  if ((!n && !c) || memeNom(de, a)) {
    if (n || c) await renommer(de, a);
    return;
  }
  panneau(B.renommer, fermer => [
    h('p', { style: 'margin:0;line-height:1.45' }, B.renommerAide(de, a, n, c)),
    h(
      'div.lignes.creuses',
      h(
        'button.ligne',
        {
          'data-nom': 'meme-test',
          on: {
            click: async () => {
              fermer();
              await renommer(de, a);
              apres();
            }
          }
        },
        h('span.lib', B.memeTest, h('span.petit', B.memeTestAide)),
        h('span.fleche', { 'aria-hidden': 'true' }, '›')
      ),
      h(
        'button.ligne',
        { 'data-nom': 'autre-test', on: { click: fermer } },
        h('span.lib', B.autreTest, h('span.petit', B.autreTestAide(de))),
        h('span.fleche', { 'aria-hidden': 'true' }, '›')
      )
    )
  ]);
}

/**
 * 1.9 (PR3) : la prise ou la durée a changé. « Le même test » : rien ne bouge ; « un nouveau test » : les anciennes valeurs
 * gardent le nom du test avec ses anciennes conditions ; les critères de Cap suivent le test d'aujourd'hui.
 * @param {Test} avant
 * @param {() => void} apres
 */
async function demanderConditions(avant, apres) {
  await coffre.toutOuvrir();
  const n = coffre.liste('mesure').filter(x => x.carnet === monCarnet() && memeNom(String(lire(x, 'test', '')), avant.nom)).length,
    ancien = `${avant.nom} (${conditions(avant) || B.avantLe(jourMoisAn(Date.now()))})`;
  apres();
  if (!n) return;
  panneau(B.renommer, fermer => [
    h('p', { style: 'margin:0;line-height:1.45' }, B.conditionsAide(n)),
    h(
      'div.lignes.creuses',
      h(
        'button.ligne',
        { 'data-nom': 'meme-test', on: { click: fermer } },
        h('span.lib', B.memeTest, h('span.petit', B.memeConditions)),
        h('span.fleche', { 'aria-hidden': 'true' }, '›')
      ),
      h(
        'button.ligne',
        {
          'data-nom': 'autre-test',
          on: {
            click: async () => {
              fermer();
              await renommer(avant.nom, ancien, true);
              apres();
            }
          }
        },
        h('span.lib', B.autreConditions, h('span.petit', B.autreTestAide(ancien))),
        h('span.fleche', { 'aria-hidden': 'true' }, '›')
      )
    )
  ]);
}

/**
 * Le nom relie un test à ses valeurs : le renommer renomme aussi ses mesures et les critères de Cap.
 * @param {string} de
 * @param {string} a
 * @param {boolean} [mesuresSeules] les critères de Cap gardent le nom d'aujourd'hui
 */
async function renommer(de, a, mesuresSeules = false) {
  await coffre.toutOuvrir();
  await ensemble(async () => {
    for (const m of coffre.liste('mesure').filter(x => x.carnet === monCarnet() && memeNom(String(lire(x, 'test', '')), de)))
      await changer(m, { test: a });
    if (!mesuresSeules)
      for (const o of mesObjectifs()) {
        /** @type {any[]} */
        const cr = lire(o, 'criteres', []);
        if (cr.some(c => c.type === 'test' && memeNom(c.test, de)))
          await changer(o, { criteres: cr.map(c => (c.type === 'test' && memeNom(c.test, de) ? { ...c, test: a } : c)) });
      }
  });
}
