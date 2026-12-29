// La fiche d'une entrée du journal de vie.

import * as M from '../../noyau/memoire.js';
import { lire } from '../../noyau/modele.js';
import { changer, supprimer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { afficher, h, message, panneau, picto } from '../commun/dom.js';
import { ecrans } from '../registre.js';
import { lienNomme, quand, sorteDe } from './entrees.js';

const X = T.memoire;

/** Relire une entrée. @param {HTMLElement} racine @param {string} id @param {() => void} retour */
export function ficheEntree(racine, id, retour) {
  const e = coffre.trouver(id);
  if (!e || lire(e, 'supprime', false)) {
    retour();
    return;
  }
  const ici = () => ficheEntree(racine, id, retour),
    s = sorteDe(e),
    t = (/** @type {string} */ k) => String(lire(e, k, ''));
  const menu = () =>
    panneau(X.options, fermer => [
      h(
        'div.lignes',
        h(
          'button.ligne',
          {
            on: {
              click: () => {
                fermer();
                ecrans.editeurEntree(racine, s, ici, { existante: e });
              }
            }
          },
          h('span.lib', X.modifier),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        ),
        h(
          'button.ligne',
          {
            role: 'switch',
            'aria-checked': String(Boolean(lire(e, 'etoile', false))),
            on: {
              click: async () => {
                fermer();
                await changer(coffre.trouver(id) ?? e, { etoile: !lire(e, 'etoile', false) });
                ici();
              }
            }
          },
          h('span.lib', X.momentFort, h('span.petit', X.momentFortAide)),
          h('span.val', lire(e, 'etoile', false) ? '★' : '☆')
        ),
        h(
          'button.ligne',
          {
            on: {
              click: async () => {
                fermer();
                const r = await supprimer([e]);
                retour();
                message(X.supprimee, {
                  annuler: async () => {
                    await r();
                    retour();
                  }
                });
              }
            }
          },
          h('span.lib', { style: 'color:var(--echec-texte)' }, X.supprimer)
        )
      )
    ]);
  const liens = M.liensDe(e)
    .map(lienNomme)
    .filter(Boolean)
    .map(l => /** @type {NonNullable<ReturnType<typeof lienNomme>>} */ (l));
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-ecran': `entree:${id}` },
      h(
        'header.entete',
        h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'),
        h('h1', X.sortes[s]),
        h('button.icone', { 'aria-label': X.options, on: { click: menu } }, '⋯')
      ),
      h(
        'div.contenu',
        h(
          'section.entete-act.vie',
          { class: s },
          h(
            'span.petit',
            [quand(e, { day: 'numeric', month: 'long', year: 'numeric' }), lire(e, 'etoile', false) ? `★ ${T.carnet.momentFort}` : '']
              .filter(Boolean)
              .join(' · ')
          ),
          t('titre') && h('b.titre-act', t('titre')),
          [t('livreDe'), t('avec'), t('lieu')].some(Boolean) &&
            h('span.petit', [t('livreDe'), t('avec'), t('lieu')].filter(Boolean).join(' · '))
        ),
        t('garde') && h('section.carte', h('span.etiquette', X.garde), h('span.garde', `« ${t('garde')} »`)),
        t('texte') && h('section.carte', h('span', { style: 'white-space:pre-line;line-height:1.5;overflow-wrap:anywhere' }, t('texte'))),
        t('photo') &&
          h(
            'div.lignes',
            h(
              'div.ligne',
              picto('M4 8h3l2-3h6l2 3h3v11H4zM12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z', { taille: 20 }),
              h('span.lib', t('photo'), h('span.petit', X.photo.replace(' (facultatif)', '')))
            )
          ),
        liens.length > 0 &&
          h(
            'div.groupe',
            h('span.titre', X.liens),
            h(
              'div.lignes',
              ...liens.map(l =>
                l.ouvrir
                  ? h('button.ligne', { on: { click: () => l.ouvrir?.(racine, ici) } }, h('span.lib', l.nom), h('span.fleche', { 'aria-hidden': 'true' }, '›'))
                  : h('div.ligne', h('span.lib', l.nom))
              )
            )
          ),
        h('button.btn.tonal', { on: { click: () => ecrans.editeurEntree(racine, s, ici, { existante: e }) } }, X.modifier)
      )
    )
  );
}
