// Un essai en falaise : résultat, point haut, tête ou moulinette, à vue ou flash (Q353).

import { iso } from '../../noyau/dates.js';
import { auPremierEssai, bilanLigne, estGrandeVoie, numeroDe } from '../../noyau/falaise.js';
import { lire } from '../../noyau/modele.js';
import { seNote } from '../../noyau/projet.js';
import { ajouter, changer, monCarnet, supprimer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { h, message, panneau } from '../commun/dom.js';
import { nomLigne, passagesLigne, sorteDe } from './falaisecommun.js';
import { notesLongueur, panneauCordee } from './grandevoie.js';
import { lignePhrase, phraseHaut as direPointHaut, rangeeMouvements } from './projet.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('./falaisecommun.js').Sorte} Sorte */
/** @typedef {import('./falaisecommun.js').Resultat} Resultat */

const F = T.falaise;
const X = T.seance;

/**
 * Ce qu'un passage dit de plus : style, point haut, assurage, ressenti ou cause.
 * @param {Element} p
 * @param {Element} l
 */
export function notesEssai(p, l) {
  if (numeroDe(p)) return notesLongueur(p, l);
  const r = String(lire(p, 'resultat', '')),
    haut = lire(p, 'pointHaut', /** @type {number|string} */ (0));
  const st = auPremierEssai(p, passagesLigne(l.id), sorteDe(l)) ? String(lire(p, 'style', '')) : '';
  return [
    st === 'a-vue' ? F.aVue.toLowerCase() : st === 'flash' ? F.flash.toLowerCase() : '',
    r === 'echec' && haut ? (haut === 'top' ? F.enHaut.toLowerCase() : direPointHaut(Number(haut), l)) : '',
    sorteDe(l) === 'voie' ? (F.assurages[/** @type {'tete'} */ (lire(p, 'assurage', ''))]?.toLowerCase() ?? '') : '',
    r === 'echec'
      ? (T.bilan.causes[/** @type {'bras'} */ (lire(p, 'cause', ''))] ?? '')
      : (X.ressentis[/** @type {'facile'} */ (lire(p, 'ressenti', ''))] ?? '')
  ]
    .filter(Boolean)
    .join(' · ');
}

/**
 * Une ligne d'essai (fiche d'une voie, séance passée).
 * @param {Element} p
 * @param {Element} l
 * @param {string} titre
 * @param {() => void} f
 */
export function ligneEssai(p, l, titre, f) {
  const r = String(lire(p, 'resultat', ''));
  return h(
    'button.ligne',
    { on: { click: f } },
    h('span.lib', titre, h('span.petit', notesEssai(p, l)), lire(p, 'phrase', '') && h('span.phrase-essai', String(lire(p, 'phrase', '')))),
    h('span.marque-ligne', { class: r === 'ok' ? 'ok' : r === 'echec' ? 'echec' : 'sec' }, r === 'ok' ? '✓' : r === 'sec' ? 's' : '✗')
  );
}

/**
 * La rangée du point haut : une pastille par dégaine, puis « top ».
 * @param {Element} l
 * @param {number|string} choisi
 * @param {(v: number|string) => void} f
 */
export function rangeePoint(l, choisi, f) {
  if (sorteDe(l) === 'bloc') return rangeeMouvements(l, choisi, f, bilanLigne(l, passagesLigne(l.id)).pointHaut || 0); // 1.9 (PR5)
  const n = Number(lire(l, 'degaines', 0)) || 15;
  const el = h(
    'div.point-haut',
    { role: 'group', 'aria-label': F.pointHaut },
    ...[...Array.from({ length: n }, (_, i) => i + 1), 'top'].map(k =>
      h(
        'button',
        {
          'aria-pressed': String(choisi === k),
          'aria-label': k === 'top' ? F.enHaut : F.degaineN(Number(k)),
          'data-k': String(k),
          on: { click: () => f(k) }
        },
        String(k)
      )
    )
  );
  // la rangée s'ouvre près du dernier point haut
  const b = bilanLigne(l, passagesLigne(l.id)).pointHaut;
  const vers = choisi || (b === 'top' ? n : b);
  requestAnimationFrame(() => {
    const c = /** @type {HTMLElement|null} */ (el.querySelector(`[data-k="${vers}"]`));
    if (c) el.scrollLeft = c.offsetLeft - el.offsetLeft - el.clientWidth / 2 + 20;
  });
  return el;
}

/** Tête ou moulinette. @param {string} choisi @param {(v: 'tete'|'moulinette') => void} f */
export const segAssurage = (choisi, f) =>
  h(
    'div.segments',
    { role: 'group', 'aria-label': F.assurage },
    .../** @type {const} */ (['tete', 'moulinette']).map(k =>
      h('button', { 'aria-pressed': String(choisi === k), on: { click: () => f(k) } }, F.assurages[k])
    )
  );

/**
 * Noter un essai après coup, ou le corriger. Un nouvel essai rejoint la séance de ce jour-là sur ce site, s'il y en a une.
 * @param {Element} l @param {{passage?: Element, seance?: Element}} o @param {() => void} apres
 */
export function panneauEssai(l, o, apres) {
  if (estGrandeVoie(l) && (!o.passage || numeroDe(o.passage))) {
    panneauCordee(l, o, apres);
    return;
  } // 1.5
  const p = o.passage,
    d = sorteDe(l);
  const v = {
    assurage: p ? String(lire(p, 'assurage', '')) : 'tete',
    pointHaut: p ? lire(p, 'pointHaut', /** @type {number|string} */ (0)) : /** @type {number|string} */ (0),
    style: p ? String(lire(p, 'style', '')) : ''
  };
  const auj = iso(Date.now());
  const jour = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'date', value: auj, max: auj }));
  panneau(nomLigne(l), fermer => {
    const zone = h('div', { style: 'display:flex;flex-direction:column;gap:12px' });
    const garder = async (/** @type {Resultat} */ r) => {
      const val = {
        resultat: r,
        assurage: d === 'voie' ? v.assurage : '',
        pointHaut: seNote(l) && r !== 'ok' ? v.pointHaut || (r === 'sec' ? 'top' : 0) : 0
      };
      if (p) {
        await changer(p, { ...val, style: r === 'ok' ? v.style : '' });
        fermer();
        apres();
        return;
      }
      let s = o.seance,
        heure = s ? Number(lire(s, 'fin', 0)) || Date.now() : Date.now();
      if (!s) {
        if (jour.value && jour.value !== auj) {
          const [a, m, j] = jour.value.split('-').map(Number);
          heure = new Date(a, m - 1, j, 12).getTime();
        }
        s = coffre
          .liste('seance')
          .find(
            x =>
              x.carnet === monCarnet() && lire(x, 'salle', '') === lire(l, 'salle', '') && iso(Number(lire(x, 'debut', 0))) === iso(heure)
          );
        if (s && iso(heure) !== auj) heure = Number(lire(s, 'fin', 0)) || heure;
      }
      const n = await ajouter('passage', {
        seance: s?.id ?? '',
        bloc: l.id,
        salle: String(lire(l, 'salle', '')),
        falaise: true,
        discipline: d,
        heure,
        ...val
      });
      fermer();
      apres();
      message(F.essaiNote);
      if (auPremierEssai(n, passagesLigne(l.id), d)) panneauStyle(n, apres);
    };
    const res = p ? String(lire(p, 'resultat', '')) : '';
    const dessiner = () =>
      zone.replaceChildren(
        ...[
          d === 'voie' &&
            segAssurage(v.assurage, k => {
              v.assurage = k;
              dessiner();
            }),
          seNote(l) &&
            h(
              'div',
              { style: 'display:flex;flex-direction:column;gap:6px' },
              h('span.etiquette', F.pointHautAide),
              rangeePoint(l, v.pointHaut, k => {
                v.pointHaut = v.pointHaut === k ? 0 : k;
                dessiner();
              })
            ),
          p &&
            auPremierEssai(p, passagesLigne(l.id), d) &&
            h(
              'div.segments',
              { role: 'group', 'aria-label': F.vueOuFlash },
              .../** @type {const} */ ([
                ['a-vue', F.aVue],
                ['flash', F.flash]
              ]).map(([k, t]) =>
                h(
                  'button',
                  {
                    'aria-pressed': String(v.style === k),
                    on: {
                      click: () => {
                        v.style = v.style === k ? '' : k;
                        dessiner();
                      }
                    }
                  },
                  t
                )
              )
            ),
          h('div.rangee', { style: 'flex-wrap:nowrap' }, ...boutonsResultat(d, garder, res))
        ].filter(x => x instanceof Node)
      );
    dessiner();
    return [
      !p && !o.seance && h('label.champ', F.quand, jour),
      zone,
      p &&
        h(
          'div.lignes',
          lignePhrase(p, () => {
            fermer();
            apres();
          })
        ),
      p && h('button.btn.principal', { on: { click: () => garder(/** @type {Resultat} */ (res)) } }, T.enregistrer),
      p &&
        h(
          'button.btn.danger.moyen',
          {
            on: {
              click: async () => {
                const r = await supprimer([p]);
                fermer();
                apres();
                message(T.journal.passageSupprime, {
                  annuler: async () => {
                    await r();
                    apres();
                  }
                });
              }
            }
          },
          T.journal.supprimerPassage
        )
    ];
  });
}

/**
 * ✓ · sec · ✗ (« sec » en voie seulement, R23).
 * @param {Sorte} d
 * @param {(r: Resultat) => void} f
 * @param {string} [choisi]
 */
export const boutonsResultat = (d, f, choisi) =>
  /** @type {Array<[Resultat, string, string]>} */ ([
    ['ok', '✓', X.reussi],
    ...(d === 'voie' ? [['sec', 'sec', X.sec]] : []),
    ['echec', '✗', X.echoue]
  ]).map(([k, sym, lib]) =>
    h(
      'button.btn.resultat',
      {
        class: k === 'sec' ? 'a-contour' : k,
        'aria-label': lib,
        'aria-pressed': choisi ? String(choisi === k) : undefined,
        on: { click: () => f(k) }
      },
      sym
    )
  );

/**
 * « À vue ou flash ? » en panneau, après coup (Q353).
 * @param {Element} p
 * @param {() => void} apres
 */
function panneauStyle(p, apres) {
  const f = (/** @type {'a-vue'|'flash'} */ k, /** @type {() => void} */ fermer) => async () => {
    await changer(coffre.trouver(p.id) ?? p, { style: k });
    fermer();
    apres();
  };
  panneau(F.vueOuFlash, fermer => [
    h('p', { style: 'margin:0;line-height:1.45' }, F.vueOuFlashAide),
    h(
      'div.rangee',
      { style: 'flex-wrap:nowrap' },
      h('button.btn', { style: 'flex:1', on: { click: f('a-vue', fermer) } }, F.aVue),
      h('button.btn', { style: 'flex:1', on: { click: f('flash', fermer) } }, F.flash)
    ),
    h('button.btn.moyen', { on: { click: fermer } }, F.plusTard)
  ]);
}
