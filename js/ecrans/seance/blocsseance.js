// Les blocs d'une salle pendant la séance : une tuile dit ce qui a été essayé aujourd'hui et avant.

import { lire } from '../../noyau/modele.js';
import { T } from '../../textes.js';
import { h, panneau } from '../commun/dom.js';
import { tuile } from '../commun/tuile.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('./seance.js').SeanceOuverte} SeanceOuverte */

const X = T.seance;

/**
 * Marque d'un bloc pour cette séance : ✓ / ✓3, s, ✗ / ✗2, ou ✓ « Enfin ! » (premier ✓ après au moins 2 ✗).
 * @param {Element[]} ici  passages de la séance sur ce bloc
 * @param {Element[]} tous passages de toujours sur ce bloc
 * @returns {HTMLElement|null}
 */
export function marque(ici, tous) {
  if (!ici.length) return null;
  const ok = ici.filter(p => lire(p, 'resultat') === 'ok').length;
  const ech = ici.filter(p => lire(p, 'resultat') === 'echec').length;
  if (ok) {
    const premierOk = tous
      .filter(p => lire(p, 'resultat') === 'ok')
      .sort((a, b) => Number(lire(a, 'heure', 0)) - Number(lire(b, 'heure', 0)))[0];
    const avant = tous.filter(
      p => lire(p, 'resultat') === 'echec' && Number(lire(p, 'heure', 0)) < Number(lire(premierOk, 'heure', 0))
    ).length;
    const enfin = ici.includes(premierOk) && avant >= 2;
    return h('span.marque.ok', { class: enfin ? 'enfin' : '', 'aria-hidden': 'true' }, ok > 1 ? `✓${ok}` : '✓');
  }
  if (ici.some(p => lire(p, 'resultat') === 'sec')) return h('span.marque.sec', { 'aria-hidden': 'true' }, 's');
  return h('span.marque.echec', { 'aria-hidden': 'true' }, ech > 1 ? `✗${ech}` : '✗');
}

export const coteSansBloc = (/** @type {SeanceOuverte} */ O) =>
  panneau(X.coteSansBloc, fermer => [
    h(
      'div.boites',
      { style: `grid-template-columns:repeat(${Math.min(O.echelle.length, 5)},1fr)` },
      ...O.echelle.map(x =>
        h(
          'button.boite',
          {
            style: 'min-height:48px;font-size:calc(18px*var(--t))',
            on: {
              click: () => {
                fermer();
                O.ici({ cote: x.n });
              }
            }
          },
          x.n
        )
      )
    )
  ]);

/** @param {SeanceOuverte} O @param {{cle: string, titre: string, blocs: Element[]}} g */
export const groupe = (O, g) => {
  const ouvert = !O.replies.has(g.cle);
  const tentes = g.blocs.filter(b => O.essaisDe(b).length > 0).length;
  return h(
    'section.groupe-blocs',
    { class: ouvert ? 'ouvert' : '' },
    h(
      'button.tete-groupe',
      { 'aria-expanded': String(ouvert), on: { click: () => O.basculer(g.cle) } },
      h('b', { style: 'flex:1;text-align:left' }, g.titre),
      h('span.petit', X.blocsTentes(g.blocs.length, tentes, O.act)),
      h('span', { 'aria-hidden': 'true', style: 'width:14px' }, ouvert ? '▾' : '▸')
    ),
    ouvert &&
      h(
        'div.grille.grande',
        ...g.blocs.map(b =>
          tuile(b, O.echelle, {
            taille: 'grande',
            etoile: O.etoiles.has(b.id),
            choisie: b.id === O.vue.choisi,
            marque: marque(O.essaisIci(b), O.essaisDe(b)),
            onclick: () => O.ici({ choisi: b.id })
          })
        )
      )
  );
};
