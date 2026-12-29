// Une liste déroulante à plusieurs choix (Gᴿ 1.6, W9 et W13, demande de Red) : une ligne qui dit ce qui est choisi ; la toucher
// ouvre la liste, avec des coches et « Autre… » pour écrire le sien.

import { T } from '../../textes.js';
import { h, panneau, picto, PICTOS } from './dom.js';

/**
 * @param {{titre: string, aria: string, vide: string, nom: string, choix: Array<{k: string, t: string, sous?: string}>, choisis:
 * string[], autre?: {cle: string, texte: string, aide: string}, max?: number,
 *   fini: (choisis: string[], autre: string) => void}} o max : au plus tant de choix ; le plus ancien part
 */
export function listeChoix(o) {
  const nomDe = (/** @type {string} */ k) =>
    o.autre && k === o.autre.cle && o.autre.texte.trim() ? o.autre.texte.trim() : (o.choix.find(c => c.k === k)?.t ?? k);
  return h(
    'button.liste-choix',
    {
      'aria-haspopup': 'dialog',
      'aria-label': `${o.aria} ${o.choisis.map(nomDe).join(', ') || o.vide}`,
      'data-nom': o.nom,
      on: { click: () => ouvrir() }
    },
    h('span.lib', { class: o.choisis.length ? '' : 'rien' }, o.choisis.map(nomDe).join(', ') || o.vide),
    picto(PICTOS.chevron, { taille: 15, trait: 2.6, classe: 'chevron-bas' })
  );
  function ouvrir() {
    let l = [...o.choisis];
    panneau(o.titre, fermer => {
      const champ = o.autre
          ? /** @type {HTMLInputElement} */ (
              h('input.texte', {
                type: 'text',
                maxlength: 80,
                placeholder: o.autre.aide,
                'aria-label': T.apresPause.raisons.autre,
                value: o.autre.texte
              })
            )
          : null,
        zone = h('div', { style: 'display:flex;flex-direction:column;gap:10px' });
      const dessiner = () =>
        zone.replaceChildren(
          h(
            'div.lignes',
            { role: 'group', 'aria-label': o.aria },
            ...o.choix.map(c => {
              const on = l.includes(c.k);
              return h(
                'button.ligne',
                {
                  role: 'checkbox',
                  'aria-checked': String(on),
                  'data-choix': c.k,
                  on: {
                    click: () => {
                      l = on ? l.filter(k => k !== c.k) : [...l, c.k];
                      if (o.max && l.length > o.max) l = l.slice(-o.max);
                      dessiner();
                      if (!on && c.k === o.autre?.cle) champ?.focus();
                    }
                  }
                },
                h('span.coche', { class: on ? 'oui' : '', 'aria-hidden': 'true' }, on ? '✓' : ''),
                h('span.lib', c.t, c.sous && h('span.petit', c.sous))
              );
            })
          ),
          ...(champ && o.autre && l.includes(o.autre.cle) ? [champ] : [])
        );
      dessiner();
      return [
        zone,
        h(
          'button.btn.principal',
          {
            'data-nom': 'ok-liste',
            on: {
              click: () => {
                fermer();
                o.fini(
                  o.choix.map(c => c.k).filter(k => l.includes(k)),
                  champ?.value.trim() ?? ''
                );
              }
            }
          },
          T.enregistrer
        )
      ];
    });
  }
}
