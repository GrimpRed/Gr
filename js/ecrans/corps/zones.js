// Où ça fait mal (Gᴿ 1.9, PR13) : la zone, et, si on veut, quel doigt ou quel côté du coude ; des zones à soi. Le nom d'une zone à
// soi est gardé tel quel dans la douleur : elle se lit encore dans 20 ans, même si on l'a retirée de sa liste.

import { lire } from '../../noyau/modele.js';
import { ajouter, changer } from '../../session.js';
import { T } from '../../textes.js';
import { h, panneau } from '../commun/dom.js';
import { listeUn } from '../commun/filtres.js';
import { monProfil } from '../commun/mesdonnees.js';

const X = T.seance;

const Z = T.zones;

/** @returns {string[]} */
export const mesZones = () => {
  const p = monProfil(),
    l = p ? lire(p, 'zonesPerso', /** @type {any} */ ([])) : [];
  return Array.isArray(l) ? l.filter(x => typeof x === 'string' && x.trim()) : [];
};

/** Toutes les zones proposées : celles de l'app, puis les miennes. @returns {Array<[string, string]>} */
export const zonesProposees = () => [
  ...Object.entries(X.zones).filter(([k]) => k !== 'autre'),
  ...mesZones().map(z => /** @type {[string, string]} */ ([z, z])),
  ['autre', X.zones.autre]
];

/** Les zones qui n'ont ni gauche ni droite, ou dont l'app ne le sait pas. */
const SANS_COTE = ['', 'dos', 'autre'];

/** 1.11 (RS22) : une zone de l'app qui existe des deux côtés ; le côté se demande, il ne se devine plus. @param {string} zone */
export const aDeuxCotes = zone => !SANS_COTE.includes(zone) && zone in X.zones;

/** @param {string} zone */
export const nomZone = zone => X.zones[/** @type {'doigts'} */ (zone)] ?? (zone || X.zones.autre);

/** « Index », « Coude intérieur », ou la zone seule. @param {string} zone @param {string} detail */
export function nomPrecis(zone, detail) {
  const d = Z.details[/** @type {'doigts'} */ (zone)]?.[/** @type {'index'} */ (detail)];
  return !d ? nomZone(zone) : zone === 'doigts' ? d : `${nomZone(zone)} ${d.toLowerCase()}`;
}

/**
 * Les précisions d'une zone, à toucher ; null si elle n'en a pas.
 * @param {{zone: string, detail: string}} v
 * @param {() => void} change
 */
export function choixDetail(v, change) {
  const l = Z.details[/** @type {'doigts'} */ (v.zone)];
  const choix = Object.entries(l ?? {});
  return l
    ? h(
        'div',
        { style: 'display:flex;flex-direction:column;gap:8px', 'data-nom': 'detail-zone' },
        h(
          'span.etiquette',
          v.zone === 'doigts' ? Z.quelDoigt : Z.ouCoude,
          h('span.petit', { style: 'font-weight:400;margin-left:6px' }, Z.facultatif)
        ),
        choix.length > 4
          ? listeUn({
              nom: 'detail',
              aria: v.zone === 'doigts' ? Z.quelDoigt : Z.ouCoude,
              vide: Z.sansPrecision,
              choix: [{ k: '', lib: Z.sansPrecision }, ...choix.map(([k, lib]) => ({ k, lib }))],
              choisi: v.detail,
              choisir: k => {
                v.detail = k;
                change();
              }
            })
          : h(
              'div.segments',
              { role: 'group', 'aria-label': v.zone === 'doigts' ? Z.quelDoigt : Z.ouCoude },
              ...choix.map(([k, lib]) =>
                h(
                  'button',
                  {
                    'aria-pressed': String(v.detail === k),
                    'data-detail': k,
                    on: {
                      click: () => {
                        v.detail = v.detail === k ? '' : k;
                        change();
                      }
                    }
                  },
                  lib
                )
              )
            )
      )
    : null;
}

/**
 * La zone et sa précision, dans un panneau ou un écran.
 * @param {{zone: string, detail: string}} v
 * @param {() => void} [apres]
 */
export function choixZone(v, apres) {
  const zone = h('div', { style: 'display:flex;flex-direction:column;gap:10px' });
  const maj = () => {
    dessiner();
    apres?.();
  };
  const nouvelle = () =>
    panneau(Z.ajouter, fermer => {
      const c = /** @type {HTMLInputElement} */ (
          h('input.texte', { type: 'text', maxlength: 30, placeholder: Z.exemple, 'aria-label': Z.nom })
        ),
        err = h('p.erreur', { role: 'alert' });
      return [
        h('label.champ', Z.nom, c),
        err,
        h(
          'button.btn.principal',
          {
            'data-nom': 'garder-zone',
            on: {
              click: async () => {
                const n = c.value.trim().replace(/[|]/g, ' ');
                if (!n) {
                  err.textContent = Z.manque;
                  return;
                }
                const deja = zonesProposees().find(([, lib]) => lib.toLocaleLowerCase('fr') === n.toLocaleLowerCase('fr'));
                if (!deja) {
                  const p = monProfil(),
                    l = [...mesZones(), n];
                  if (p) await changer(p, { zonesPerso: l });
                  else await ajouter('profil', { zonesPerso: l });
                }
                v.zone = deja?.[0] ?? n;
                v.detail = '';
                fermer();
                maj();
              }
            }
          },
          T.enregistrer
        ),
        mesZones().length > 0 &&
          h(
            'div.lignes',
            ...mesZones().map(z =>
              h(
                'button.ligne',
                {
                  on: {
                    click: async () => {
                      const p = monProfil();
                      if (p) await changer(p, { zonesPerso: mesZones().filter(x => x !== z) });
                      if (v.zone === z) v.zone = '';
                      fermer();
                      maj();
                    }
                  }
                },
                h('span.lib', z, h('span.petit', Z.retirer)),
                h('span.val', '✕')
              )
            )
          )
      ];
    });
  const dessiner = () =>
    zone.replaceChildren(
      ...[
        listeUn({
          nom: 'zone',
          aria: X.ou,
          vide: Z.choisir,
          choix: [...zonesProposees().map(([k, lib]) => ({ k, lib })), { k: '+', lib: Z.plus }],
          choisi: v.zone,
          choisir: k => {
            if (k === '+') {
              nouvelle();
              return;
            }
            v.zone = k;
            v.detail = '';
            maj();
          }
        }),
        choixDetail(v, maj)
      ].filter(x => x instanceof Node)
    );
  dessiner();
  return zone;
}
