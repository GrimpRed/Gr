// Ma batterie : les tests de l'app et les miens, cochés ou non.

import { autoActive, CLE_AUTO, QUALITES, versionDe } from '../../noyau/capacites.js';
import { ajouter, changer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { afficher, h, panneau } from '../commun/dom.js';
import { elementsTests, mesTests } from '../commun/mesdonnees.js';
import { ecrans } from '../registre.js';

/** @typedef {import('../../noyau/capacites.js').Test} Test */

const C = T.capacites;
const B = T.batterie;

/** La batterie (Out2). @param {HTMLElement} racine @param {() => void} retour */
export function ecranBatterie(racine, retour) {
  const ici = () => ecranBatterie(racine, retour);
  const tests = mesTests();
  const cocher = async (/** @type {Test} */ t) => {
    const suite = async () => {
      const e = t.amoi ? coffre.trouver(t.cle) : versionDe(elementsTests(), t.cle);
      if (e) await changer(e, { actif: !t.actif });
      else await ajouter('test', { base: t.cle, actif: !t.actif });
      ici();
    };
    if (t.doigts && !t.actif) {
      panneau(B.doigtsTitre, fermer => [
        h('p', { style: 'margin:0;line-height:1.5' }, B.doigtsAide),
        h(
          'button.btn',
          {
            'data-nom': 'doigts-oui',
            on: {
              click: async () => {
                fermer();
                await suite();
              }
            }
          },
          B.doigtsOui
        )
      ]);
      return;
    }
    await suite();
  };
  const boite = (/** @type {boolean} */ oui, /** @type {string} */ nom, /** @type {() => void} */ f) =>
    h(
      'button.coche-batterie',
      { role: 'checkbox', 'aria-checked': String(oui), 'aria-label': B.cocher(nom), on: { click: f } },
      h('span.case-cochee', { class: oui ? 'oui' : '', 'aria-hidden': 'true' }, oui ? '✓' : '')
    );
  const auto = autoActive(elementsTests());
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-nom': 'batterie' },
      h(
        'header.entete',
        h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'),
        h('div.titres', h('h1', B.titre)),
        h('button.icone', { 'aria-label': B.nouveau, on: { click: () => ecrans.editeurTest(racine, ici) } }, '+')
      ),
      h(
        'div.contenu',
        ...QUALITES.map(q => {
          const l = tests.filter(t => t.qualite === q);
          return l.length
            ? h(
                'div.groupe',
                h('span.titre', C.qualites[q]),
                h(
                  'div.lignes',
                  ...l.map(t =>
                    h(
                      'div.ligne-batterie',
                      boite(t.actif, t.nom, () => cocher(t)),
                      h(
                        'button.ligne',
                        { on: { click: () => ecrans.ficheTest(racine, t.cle, ici) } },
                        h(
                          'span.lib',
                          t.nom,
                          h(
                            'span.petit',
                            [t.unite, t.sens === 'bas' ? B.moins : B.plus, t.amoi ? B.amoi : t.change ? B.change : '']
                              .filter(Boolean)
                              .join(' · ')
                          )
                        ),
                        h('span.fleche', { 'aria-hidden': 'true' }, '›')
                      )
                    )
                  )
                )
              )
            : null;
        }),
        h(
          'div.groupe',
          h('span.titre', B.technique),
          h(
            'div.lignes',
            h(
              'div.ligne-batterie',
              boite(auto, B.auto, async () => {
                const e = versionDe(elementsTests(), CLE_AUTO);
                if (e) await changer(e, { actif: !auto });
                else await ajouter('test', { base: CLE_AUTO, actif: !auto });
                ici();
              }),
              h('div.ligne', h('span.lib', B.auto, h('span.petit', B.autoAide)))
            )
          )
        ),
        h('p.petit', { style: 'margin:0' }, B.aide)
      )
    )
  );
}
