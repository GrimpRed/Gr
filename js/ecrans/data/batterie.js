// Ma batterie : les tests de l'app et les miens, cochés ou non.

import { autoActive, CLE_AUTO, ecrire, QUALITES, valeurs, versionDe } from '../../noyau/capacites.js';
import { date } from '../../noyau/dates.js';
import { ajouter, changer, seanceEnCours } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { afficher, h, panneau, picto, PICTOS } from '../commun/dom.js';
import { el as svg } from '../commun/graphes.js';
import { elementsTests, mesMesures, mesTests } from '../commun/mesdonnees.js';
import { ecrans } from '../registre.js';
import { avantTests } from './journeetests.js';

/** @typedef {import('../../noyau/capacites.js').Test} Test */

const C = T.capacites;
const B = T.batterie;

/** Une courbe de la taille d'un mot ; les chiffres à côté disent le reste. @param {number[]} v */
function petiteLigne(v) {
  const min = Math.min(...v),
    d = Math.max(...v) - min || 1,
    l = v.slice(-8),
    p = l.map((x, i) => [4 + (i * 60) / (l.length - 1), 20 - ((x - min) / d) * 15]);
  const s = svg('svg', { class: 'petite-ligne', viewBox: '0 0 70 26', width: 70, height: 26, 'aria-hidden': 'true' });
  s.append(
    svg('path', { d: `M${p.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}` }),
    svg('circle', { cx: p[p.length - 1][0], cy: p[p.length - 1][1], r: 4 })
  );
  return s;
}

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
  const auto = autoActive(elementsTests()),
    mesures = mesMesures(),
    der = Math.max(0, ...tests.map(t => valeurs(t.nom, mesures).at(-1)?.date ?? 0));
  /** 1.17 (N42) : la dernière valeur, son écart depuis la première, et la petite courbe. @param {Test} t */
  const progression = t => {
    const vs = valeurs(t.nom, mesures);
    if (!vs.length) return [h('span.petit', t.actif ? B.pasFait : B.pasChoisi)];
    const v = vs[vs.length - 1].v,
      e = Math.round((v - vs[0].v) * 10) / 10;
    return [
      vs.length > 1 && petiteLigne(vs.map(x => x.v)),
      h(
        'span.valeur-test-liste',
        h('b', ecrire(v, t.unite)),
        vs.length > 1 &&
          h(
            'span.petit',
            { class: e && e > 0 === (t.sens !== 'bas') ? 'mieux' : '' },
            e ? `${e > 0 ? '+' : '−'}\u00A0${ecrire(Math.abs(e), t.unite)}` : '='
          )
      )
    ];
  };
  const ouvrirSeance = (/** @type {string} */ id) =>
    ecrans.ecranSeance(racine, id, { retour: ici, bilan: (/** @type {string} */ i) => ecrans.ecranBilan(racine, i, ici) });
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
        h(
          'section.carte',
          { 'data-nom': 'derniere-journee' },
          h('p.petit', { style: 'margin:0' }, der ? B.derniere(date(der, { day: 'numeric', month: 'long' })) : B.jamais),
          !seanceEnCours() &&
            h(
              'button.btn.principal',
              { 'data-nom': 'faire-tests', on: { click: () => avantTests(ici, ouvrirSeance) } },
              picto(PICTOS.lancer, { taille: 16, plein: true, trait: 1.5 }),
              B.faire
            )
        ),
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
                        h('span.lib', t.nom, (t.amoi || t.change) && h('span.petit', t.amoi ? B.amoi : B.change)),
                        ...progression(t),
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
