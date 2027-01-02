// « Comment c'était ? » (Gᴿ 1.16, R87, Q555) : en tête du bilan, l'effort, puis la forme et la douleur si on veut. Il n'y a qu'une forme
// par jour : déjà notée, elle se lit en une ligne ; sinon, la question est posée ici.

import { lire } from '../../noyau/modele.js';
import { changer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { h, picto } from '../commun/dom.js';
import { ICO } from '../commun/tuiles.js';
import { boutonsForme, cleDuJour, jourDe, noterJour, panneauForme, rondForme, zoneCote } from '../corps/jourcommun.js';
import { panneauDouleur } from './douleur.js';

/** @typedef {import('./bilan.js').BilanOuvert} BilanOuvert */

const B = T.bilan;

/** La forme était-elle notée avant d'ouvrir ce bilan ? Gardé tant que l'app tourne, pour ne pas changer de dessin en la choisissant. */
const dejaNotee = { seance: '', oui: false };

const eclair = () => picto(ICO.eclair, { taille: 16, plein: true, trait: 1.5 });

/**
 * @param {BilanOuvert} O
 * @param {() => void} redessiner garde le bilan et le redessine
 */
export function carteComment(O, redessiner) {
  const quand = Number(lire(O.seance, 'fin', 0)) || Number(lire(O.seance, 'debut', Date.now())),
    cle = cleDuJour(Number(lire(O.seance, 'debut', Date.now())));
  const forme = () => {
    const j = jourDe(cle);
    return j ? Number(lire(j, 'forme', 0)) : 0;
  };
  if (dejaNotee.seance !== O.id) Object.assign(dejaNotee, { seance: O.id, oui: forme() > 0 });
  const zoneForme = h('div.zone-comment', { 'data-nom': 'forme' }),
    zoneMal = h('div.zone-comment', { 'data-nom': 'douleur' });
  const dessinerForme = () => {
    const f = forme();
    zoneForme.replaceChildren(
      ...(dejaNotee.oui && f
        ? [
            h(
              'button.ligne',
              { on: { click: () => panneauForme(cle, dessinerForme) } },
              rondForme(f),
              h('span.lib', T.jour.formes[/** @type {'1'} */ (String(f))], h('span.petit', B.formeDeja)),
              h('b.val', B.changer)
            )
          ]
        : [
            h('b', T.jour.forme),
            boutonsForme(f, async n => {
              await noterJour(cle, { forme: n });
              dessinerForme();
            })
          ])
    );
  };
  const dessinerMal = () => {
    const l = coffre.liste('douleur').filter(d => lire(d, 'seance') === O.id),
      la = coffre.trouver(O.id) ?? O.seance,
      aucune = String(lire(la, 'douleurDepart', '')) === 'aucune',
      noter = () => panneauDouleur(O.id, redessiner, quand);
    zoneMal.replaceChildren(
      ...(l.length
        ? [
            h(
              'button.ligne.a-mal',
              { on: { click: noter } },
              eclair(),
              h(
                'span.lib',
                T.jour.douleur,
                h('span.petit', l.map(d => `${zoneCote(d)} ${T.jour.surDix(Number(lire(d, 'intensite', 0)))}`).join(', '))
              ),
              h('b.val', B.noterAutre)
            )
          ]
        : [
            h('b', T.jour.douleur),
            h(
              'div.rangee.deux',
              h(
                'button.btn',
                {
                  'data-nom': 'douleur-aucune',
                  'aria-pressed': String(aucune),
                  on: {
                    click: async () => {
                      await changer(la, { douleurDepart: aucune ? '' : 'aucune' });
                      dessinerMal();
                    }
                  }
                },
                B.aucune
              ),
              h('button.btn.douleur', { 'data-nom': 'douleur-noter', on: { click: noter } }, eclair(), B.douleurPoints)
            )
          ])
    );
  };
  dessinerForme();
  dessinerMal();
  return h(
    'section.carte',
    { 'data-nom': 'comment-cetait' },
    h('h2', B.comment),
    h('b', B.effortMot),
    O.jauge,
    h('div', { style: 'display:flex;justify-content:space-between', class: 'petit' }, h('span', B.tresFacile), h('span', B.maximal)),
    zoneForme,
    zoneMal
  );
}
