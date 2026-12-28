// « Encore mal ? » : la suite d'une douleur.

import { lire } from '../../noyau/modele.js';
import { ajouter, changer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { h, panneau } from '../commun/dom.js';
import { zoneCote } from './jourcommun.js';
import { choixDetail, nomPrecis } from './zones.js';

const J = T.jour;

/** @param {string} id d'une douleur @param {() => void} apres */
export function panneauEncoreMal(id, apres) {
  const d = coffre.trouver(id);
  if (!d) return;
  const z = String(lire(d, 'zone', 'autre')),
    v = { zone: z, detail: String(lire(d, 'detail', '')) },
    zone = nomPrecis(z, v.detail);
  // 1.9 (PR13) : dire maintenant quel doigt ; la douleur continue, elle ne repart pas de zéro
  const detail = h('div'),
    dessiner = () => detail.replaceChildren(choixDetail(v, dessiner) ?? '');
  if (!v.detail) dessiner();
  panneau(J.encoreMal(zone.toLowerCase()), fermer => [
    h('p.aide', J.encoreMalAide(zoneCote(d), Number(lire(d, 'intensite', 0)))),
    h(
      'button.btn',
      {
        on: {
          click: async () => {
            await changer(d, { passee: true });
            fermer();
            apres();
          }
        }
      },
      J.cestPasse
    ),
    detail,
    h('span.etiquette', J.ouiCombien),
    h(
      'div.boites.intensite',
      { style: 'grid-template-columns:repeat(11,1fr);gap:3px' },
      ...Array.from({ length: 11 }, (_, i) =>
        h(
          'button.boite',
          {
            style: 'padding:0',
            on: {
              click: async () => {
                await ajouter('douleur', {
                  seance: '',
                  zone: lire(d, 'zone', 'autre'),
                  cote: lire(d, 'cote', ''),
                  ...(v.detail ? { detail: v.detail } : {}),
                  intensite: i,
                  heure: Date.now(),
                  suiviDe: d.id
                });
                fermer();
                apres();
              }
            }
          },
          String(i)
        )
      )
    )
  ]);
}
