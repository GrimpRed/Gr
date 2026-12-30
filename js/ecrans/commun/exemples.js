// Un exemple qui s'accepte d'un toucher (1.14, R73) : il remplit le champ, qu'on peut encore changer.

import { h } from './dom.js';

/**
 * Des propositions sous un champ, rangées par origine ; rien si toutes sont vides.
 * @param {HTMLInputElement|HTMLTextAreaElement} champ
 * @param {Array<{titre: string, l: readonly string[]}>} groupes
 * @param {string} [unite] écrite sur le bouton, pas dans le champ
 */
export function exemples(champ, groupes, unite = '') {
  const vus = new Set();
  const g = groupes
    .map(x => ({ titre: x.titre, l: x.l.filter(t => t && !vus.has(t) && vus.add(t)) }))
    .filter(x => x.l.length);
  return (
    g.length > 0 &&
    h(
      'div.exemples',
      { 'data-nom': 'exemples' },
      ...g.flatMap(x => [
        h('span.petit', x.titre),
        ...x.l.map(t =>
          h(
            'button.exemple',
            {
              type: 'button',
              on: {
                click: () => {
                  champ.value = t;
                  champ.dispatchEvent(new Event('input', { bubbles: true }));
                }
              }
            },
            `${t}${unite}`
          )
        )
      ])
    )
  );
}
