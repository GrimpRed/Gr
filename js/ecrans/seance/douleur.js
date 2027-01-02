// Noter une douleur, pendant une séance ou à part.

import { zonesFrequentes } from '../../noyau/barres.js';
import { ajouter } from '../../session.js';
import { T } from '../../textes.js';
import { h, panneau, picto, PICTOS } from '../commun/dom.js';
import { douleursDites } from '../commun/mesdonnees.js';
import { coteDit } from '../corps/jourcommun.js';
import { aDeuxCotes, choixDetail, choixZone, nomZone } from '../corps/zones.js';

const X = T.seance;

/**
 * Panneau « Douleur » (décision du 8/12/2026) : zone, côté, intensité 0 à 10 ; conseil à 7 ou plus.
 * Sans séance (Mon jour), la douleur est notée seule, à son heure.
 * @param {string} idSeance
 * @param {(d: import('../../noyau/modele.js').Element) => void} [apres]
 * @param {number} [heure] heure de la douleur (séance passée : celle de la séance, R19)
 * @param {string} [zoneDepart] une zone déjà choisie (1.5 : les doigts)
 */
export function panneauDouleur(idSeance, apres, heure, zoneDepart = '') {
  const etat = { zone: zoneDepart, detail: '', cote: '', intensite: -1 };
  const conseil = h('div');
  const err = h('p.erreur', { role: 'alert' });
  const choisir = (/** @type {number} */ v) => (/** @type {Event} */ e) => {
    etat.intensite = v;
    intens.querySelectorAll('[aria-pressed]').forEach(x => x.setAttribute('aria-pressed', String(x === e.currentTarget)));
    conseil.replaceChildren(
      v >= 7 ? h('div.rappel', { style: 'padding:10px 12px' }, h('span', h('b', X.douleurForte), ' ', X.douleurConseil)) : ''
    );
  };
  // 1.16 (N34) : ses endroits habituels sur une ligne, puis « Autre » ; le côté ne se demande que si on ne le sait pas déjà
  const connues = zoneDepart ? [] : zonesFrequentes(douleursDites());
  let autre = !connues.length;
  const zones = h('div', { style: 'display:flex;flex-direction:column;gap:10px' });
  const cotes = h('div.segments', { role: 'group', 'aria-label': X.cote });
  const blocCote = h('div', { style: 'display:flex;flex-direction:column;gap:8px' }, h('span.etiquette', X.cote), cotes);
  const majCote = () => {
    blocCote.hidden = !autre || (Boolean(etat.zone) && !aDeuxCotes(etat.zone));
    cotes.replaceChildren(
      ...Object.entries(X.cotes).map(([k, lib]) =>
        h(
          'button',
          {
            'aria-pressed': String(etat.cote === k),
            on: {
              click: () => {
                etat.cote = k;
                majCote();
              }
            }
          },
          lib
        )
      )
    );
  };
  const dessinerZones = () => {
    zones.replaceChildren(
      ...[
        connues.length > 0 &&
          h(
            'div.zones-connues',
            { role: 'group', 'aria-label': X.ou },
            ...connues.map(z =>
              h(
                'button.boite',
                {
                  'aria-pressed': String(!autre && etat.zone === z.zone && etat.cote === z.cote),
                  'data-zone': `${z.zone}|${z.cote}`,
                  on: {
                    click: () => {
                      autre = false;
                      Object.assign(etat, { ...z, detail: '' });
                      dessinerZones();
                    }
                  }
                },
                h('b', nomZone(z.zone)),
                coteDit(z.zone, z.cote) && h('span', coteDit(z.zone, z.cote))
              )
            ),
            h(
              'button.boite',
              {
                'aria-pressed': String(autre),
                'data-zone': 'autre',
                on: {
                  click: () => {
                    autre = true;
                    Object.assign(etat, { zone: '', cote: '', detail: '' });
                    dessinerZones();
                  }
                }
              },
              h('b', X.zones.autre),
              h('span', { 'aria-hidden': 'true' }, '▾')
            )
          ),
        autre ? choixZone(etat, majCote) : choixDetail(etat, dessinerZones) // 1.9 (PR13) : quel doigt, quel côté du coude
      ].filter(x => x instanceof Node)
    );
    majCote();
  };
  dessinerZones();
  const intens = h('div.boites.echelle-mal', { role: 'group', 'aria-label': X.combien });
  intens.append(
    ...Array.from({ length: 11 }, (_, i) => h(`button.boite.m${i}`, { 'aria-pressed': 'false', on: { click: choisir(i) } }, String(i)))
  );
  panneau(X.douleur, fermer => [
    h('div', { style: 'display:flex;flex-direction:column;gap:8px' }, h('span.etiquette', X.ou), zones),
    blocCote,
    h(
      'div',
      { style: 'display:flex;flex-direction:column;gap:8px' },
      h('span.etiquette', X.combien),
      intens,
      h('div', { style: 'display:flex;justify-content:space-between', class: 'petit' }, h('span', X.rien), h('span', X.insupportable))
    ),
    conseil,
    err,
    h(
      'button.btn.principal',
      {
        on: {
          click: async () => {
            if (!etat.zone || etat.intensite < 0) {
              err.textContent = X.douleurManque;
              return;
            }
            // 1.11 (RS22) : aucun côté n'est choisi d'avance ; il se demande, sauf pour une zone qui n'en a pas
            if (!etat.cote && aDeuxCotes(etat.zone)) {
              err.textContent = X.coteManque;
              return;
            }
            const d = await ajouter('douleur', {
              seance: idSeance,
              zone: etat.zone,
              ...(etat.detail ? { detail: etat.detail } : {}),
              cote: etat.cote,
              intensite: etat.intensite,
              heure: heure ?? Date.now()
            });
            fermer();
            apres?.(d);
          }
        }
      },
      X.noterDouleur
    ),
    h(
      'span.petit',
      { style: 'text-align:center;display:flex;align-items:center;justify-content:center;gap:4px' },
      picto(PICTOS.cadenas, { taille: 12 }),
      X.douleurPrive
    )
  ]);
}
