// La journée en falaise : temps, rocher, avec qui, peau, et ses styles (Q358).

import { auPremierEssai, METEOS, PEAUX, ROCHERS } from '../../noyau/falaise.js';
import { lire } from '../../noyau/modele.js';
import { monCarnet } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { h, picto, PICTOS } from '../commun/dom.js';
import { listeChoix } from '../commun/listechoix.js';
import { nombres, roue } from '../commun/roue.js';
import { nomLigne, passagesLigne, pastilleCote, sorteDe } from './falaisecommun.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('./falaisecommun.js').Sorte} Sorte */
/**
 * @typedef {{meteo: string[], temperature: number|null, humidite: number|null, rocher: string, avec: string[], confiance: number, peau: string}} Journee   1.9 (PR6) : null = pas dit
 */

const F = T.falaise;

// ---------- Le bilan de la journée (Q358) ----------
/** @param {Element} s @returns {Journee} */
export const journeeDe = s => ({
  meteo: [...lire(s, 'meteo', /** @type {string[]} */ ([]))],
  temperature: lire(s, 'temperature', /** @type {number|null} */ (null)),
  humidite: lire(s, 'humidite', /** @type {number|null} */ (null)),
  rocher: String(lire(s, 'rocher', '')),
  avec: [...lire(s, 'avec', /** @type {string[]} */ ([]))],
  confiance: Number(lire(s, 'confiance', 0)),
  peau: String(lire(s, 'peau', ''))
});

/** « Soleil, vent · rocher sec · avec Sam ». @param {Element} s @returns {string[]} */
export function phrasesJournee(s) {
  const j = journeeDe(s);
  return [
    [
      ...j.meteo.map(m => F.meteos[/** @type {'vent'} */ (m)]),
      j.temperature === null ? '' : F.degres(j.temperature),
      j.humidite === null ? '' : F.humide(j.humidite),
      j.rocher ? `${F.rocher.toLowerCase()} ${F.rochers[/** @type {'sec'} */ (j.rocher)]?.toLowerCase()}` : ''
    ]
      .filter(Boolean)
      .join(', '),
    j.avec.length ? `${F.avec} : ${j.avec.join(', ')}` : '',
    j.confiance ? `${F.confiance} : ${j.confiance} / 5` : '',
    j.peau ? `${F.peau} : ${F.peaux[/** @type {'usee'} */ (j.peau)]?.toLowerCase()}` : ''
  ].filter(Boolean);
}

/**
 * La carte « La journée » du bilan ; ce qu'on y choisit est écrit dans `j`, gardé avec le bilan.
 * @param {Journee} j
 * @param {Sorte} act
 */
export function carteJournee(j, act) {
  /**
   * @param {string} lib
   * @param {Record<string, string>} choix
   * @param {(k: string) => boolean} oui
   * @param {(k: string) => void} f
   */
  const puces = (lib, choix, oui, f) =>
    h(
      'div',
      { style: 'display:flex;flex-direction:column;gap:6px' },
      h('span.etiquette', lib),
      h(
        'div.filtres',
        { role: 'group', 'aria-label': lib },
        ...Object.entries(choix).map(([k, t]) =>
          h(
            'button.puce',
            {
              'aria-pressed': String(oui(k)),
              on: {
                click: () => {
                  f(k);
                  dessiner();
                }
              }
            },
            t
          )
        )
      )
    );
  /** Les partenaires déjà notés, les plus fréquents d'abord. @type {Map<string, number>} */
  const vus = new Map();
  for (const s of coffre.liste('seance'))
    if (s.carnet === monCarnet()) for (const n of lire(s, 'avec', /** @type {string[]} */ ([]))) vus.set(n, (vus.get(n) ?? 0) + 1);
  const carte = h('section.carte', { 'data-nom': 'journee', style: 'gap:12px' });
  const parmi = (/** @type {readonly string[]} */ l, /** @type {Record<string, string>} */ t) => Object.fromEntries(l.map(k => [k, t[k]]));
  const dessiner = () => {
    const noms = [
      ...new Set([
        ...j.avec,
        ...[...vus]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 8)
          .map(([n]) => n)
      ])
    ];
    const champ = /** @type {HTMLInputElement} */ (
      h('input.texte', {
        type: 'text',
        maxlength: 40,
        autocomplete: 'off',
        placeholder: F.avecAide,
        'aria-label': F.avec,
        style: 'flex:1;min-width:0'
      })
    );
    const plus = () => {
      const n = champ.value.trim();
      if (n && !j.avec.some(x => x.toLowerCase() === n.toLowerCase())) j.avec.push(n);
      dessiner();
    };
    carte.replaceChildren(
      ...[
        h('h2', F.journee, h('span.petit', T.bilan.facultatif)),
        h(
          'div',
          { style: 'display:flex;flex-direction:column;gap:6px' },
          h('span.etiquette', F.meteo),
          listeChoix({
            titre: F.meteo,
            aria: F.meteo,
            vide: T.zones.choisir,
            nom: 'meteo',
            choix: METEOS.map(k => ({ k, t: F.meteos[k] })),
            choisis: j.meteo,
            fini: l => {
              j.meteo = l;
              dessiner();
            }
          })
        ),
        h(
          'div.lignes',
          .../** @type {const} */ ([
            ['temperature', -20, 45, F.degres, 15],
            ['humidite', 5, 100, F.pourcent, 50]
          ]).map(([k, de, a, dire, depart]) =>
            h(
              'button.ligne',
              {
                'data-nom': k,
                on: {
                  click: () =>
                    roue(
                      F[k],
                      [{ valeurs: nombres(de, a, k === 'humidite' ? 5 : 1, dire), choix: j[k] ?? depart }],
                      ([v]) => {
                        j[k] = Number(v);
                        dessiner();
                      },
                      {
                        effacer: () => {
                          j[k] = null;
                          dessiner();
                        }
                      }
                    )
                }
              },
              h('span.lib', F[k]),
              h('span.val', j[k] === null ? F.nonDit : dire(Number(j[k]))),
              h('span.fleche', { 'aria-hidden': 'true' }, '›')
            )
          )
        ),
        puces(
          F.rocher,
          parmi(ROCHERS, F.rochers),
          k => j.rocher === k,
          k => {
            j.rocher = j.rocher === k ? '' : k;
          }
        ),
        h('span.etiquette', F.avec),
        noms.length > 0 &&
          listeChoix({
            titre: F.avec,
            aria: F.avec,
            vide: F.personne,
            nom: 'avec',
            choix: noms.map(n => ({ k: n, t: n })),
            choisis: j.avec,
            fini: l => {
              j.avec = l;
              dessiner();
            }
          }),

        h(
          'div',
          { style: 'display:flex;gap:8px' },
          champ,
          h('button.btn.ajout.petit-btn', { 'aria-label': F.ajouterPrenom, style: 'min-height:48px', on: { click: plus } }, '+')
        ),
        act === 'voie' &&
          h(
            'div',
            { style: 'display:flex;flex-direction:column;gap:6px' },
            h('span.etiquette', F.confiance),
            h(
              'div.boites',
              { role: 'group', 'aria-label': F.confiance, style: 'grid-template-columns:repeat(5,1fr)' },
              ...[1, 2, 3, 4, 5].map(n =>
                h(
                  'button.boite',
                  {
                    'aria-pressed': String(j.confiance === n),
                    'aria-label': F.confianceN(n),
                    style: 'min-height:44px',
                    on: {
                      click: () => {
                        j.confiance = j.confiance === n ? 0 : n;
                        dessiner();
                      }
                    }
                  },
                  String(n)
                )
              )
            ),
            h('div.petit', { style: 'display:flex;justify-content:space-between' }, h('span', F.peu), h('span', F.beaucoup))
          ),
        puces(
          F.peau,
          parmi(PEAUX, F.peaux),
          k => j.peau === k,
          k => {
            j.peau = j.peau === k ? '' : k;
          }
        ),
        h('span.petit', { style: 'display:flex;align-items:center;gap:4px' }, picto(PICTOS.cadenas, { taille: 12 }), F.prive)
      ].filter(x => x instanceof Node)
    );
  };
  dessiner();
  return carte;
}

/**
 * Bilan : les réussites au premier essai dont le style n'a pas été dit (Q353).
 * @param {Element[]} ps passages de la séance
 * @param {Record<string, string>} styles ce qu'on choisit, gardé avec le bilan
 */
export function carteStyles(ps, styles) {
  const l = ps.flatMap(p => {
    const li = coffre.trouver(String(lire(p, 'bloc', '')));
    return li?.type === 'ligne' && !lire(p, 'style', '') && auPremierEssai(p, passagesLigne(li.id), sorteDe(li)) ? [{ p, li }] : [];
  });
  if (!l.length) return null;
  return h(
    'section.carte',
    { 'data-nom': 'styles', style: 'gap:10px' },
    h('h2', F.stylesAPreciser),
    h('p.petit', { style: 'margin:0' }, F.vueOuFlashAide),
    ...l.map(({ p, li }) => {
      const seg = h('div.segments', { role: 'group', 'aria-label': `${F.vueOuFlash} ${nomLigne(li)}` });
      const d = () =>
        seg.replaceChildren(
          .../** @type {const} */ ([
            ['a-vue', F.aVue],
            ['flash', F.flash]
          ]).map(([k, t]) =>
            h(
              'button',
              {
                'aria-pressed': String(styles[p.id] === k),
                on: {
                  click: () => {
                    styles[p.id] = styles[p.id] === k ? '' : k;
                    d();
                  }
                }
              },
              t
            )
          )
        );
      d();
      return h(
        'div',
        { style: 'display:flex;flex-direction:column;gap:6px' },
        h('span', { style: 'display:flex;align-items:center;gap:10px;font-weight:600' }, pastilleCote(li), nomLigne(li)),
        seg
      );
    })
  );
}
