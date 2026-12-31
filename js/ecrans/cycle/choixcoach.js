// Choisir un coach, ou « moi », ou en ajouter un sans quitter l'écran.

import { lire } from '../../noyau/modele.js';
import { ajouter } from '../../session.js';
import { T } from '../../textes.js';
import { C } from '../commun/activite.js';
import { h, panneau } from '../commun/dom.js';
import { mesCoachs } from '../commun/mesdonnees.js';

/**
 * Choisir un coach (ou « Moi ») ; « + Nouveau coach » le crée. Les coachs sont une donnée de
 * l'athlète (Q231) ; leurs périodes et leur fiche sont dans Moi › Coachs (1.4).
 * @param {string} choisi id du coach, ou 'moi' @param {(id: string) => void} fini @param {boolean} [avecMoi]
 */
export function choisirCoach(choisi, fini, avecMoi = false) {
  panneau(C.choisirCoach, fermer => {
    const zone = h('div', { style: 'display:flex;flex-direction:column;gap:10px' });
    const liste = () =>
      zone.replaceChildren(
        h(
          'div.lignes',
          avecMoi &&
            h(
              'button.ligne',
              {
                'aria-pressed': String(choisi === 'moi'),
                on: {
                  click: () => {
                    fermer();
                    fini('moi');
                  }
                }
              },
              h('span.rond-source.moi', 'M'),
              h('span.lib', T.prevue.moi),
              choisi === 'moi' && h('span.val.choisie', '✓')
            ),
          ...mesCoachs().map(c =>
            h(
              'button.ligne',
              {
                'aria-pressed': String(choisi === c.id),
                on: {
                  click: () => {
                    fermer();
                    fini(c.id);
                  }
                }
              },
              h(
                'span.rond-source.coach',
                String(lire(c, 'nom', '?'))
                  .slice(0, 1)
                  .toUpperCase()
              ),
              h('span.lib', String(lire(c, 'nom', ''))),
              choisi === c.id && h('span.val.choisie', '✓')
            )
          ),
          h('button.ligne', { on: { click: nouveau } }, h('span.lib', C.nouveauCoach), h('span.fleche', { 'aria-hidden': 'true' }, '›'))
        )
      );
    const nouveau = () => {
      const nom = /** @type {HTMLInputElement} */ (
        h('input.texte', { type: 'text', maxlength: 60, 'aria-label': C.nomCoach, autocomplete: 'off' })
      );
      zone.replaceChildren(
        h('label.champ', C.nomCoach, nom),
        h(
          'div.rangee',
          h('button.btn', { on: { click: liste } }, C.annuler),
          h(
            'button.btn.principal',
            {
              on: {
                click: async () => {
                  if (!nom.value.trim()) return;
                  const c = await ajouter('coach', { nom: nom.value.trim(), depuis: Date.now() });
                  fermer();
                  fini(c.id);
                }
              }
            },
            C.ajouterCoach
          )
        )
      );
      nom.focus();
    };
    liste();
    return [zone];
  });
}
