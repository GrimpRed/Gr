// « C'était la séance prévue ? » (1.12, CV1 et CV3) : au bilan d'une séance libre et dans « Séance passée », seulement si la même
// activité était prévue ce jour-là. Sans ce lien, la prévue resterait « pas faite » et fausserait le plan suivi.

import { minuit } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import * as PL from '../../noyau/plan.js';
import { changer } from '../../session.js';
import { T } from '../../textes.js';
import { titrePrevue } from '../commun/activite.js';
import { h } from '../commun/dom.js';
import { mesPrevues, mesSeances } from '../commun/mesdonnees.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */

const B = T.bilan;

/**
 * Les séances prévues ce jour-là, dans cette activité, ni faites ni sautées.
 * @param {string} act
 * @param {number} t
 */
export function prevuesDuJour(act, t) {
  if (act === 'tests' || act === 'competition') return [];
  const seances = mesSeances();
  return mesPrevues().filter(
    p =>
      minuit(Number(lire(p, 'jour', 0))) === minuit(t) &&
      lire(p, 'activite', '') === act &&
      ['aujourdhui', 'passee'].includes(PL.statut(p, seances))
  );
}

/**
 * La question, en carte.
 * @param {Element[]} l les séances prévues possibles
 * @param {string|undefined} choisi undefined : pas répondu ; '' : non ; sinon la prévue
 * @param {(k: string) => void|Promise<void>} choisir
 */
export function questionPrevue(l, choisi, choisir) {
  if (!l.length) return null;
  const bouton = (/** @type {string} */ lib, /** @type {string} */ k) =>
    h(
      'button.btn',
      {
        'aria-pressed': choisi === undefined ? undefined : String(choisi === k),
        'data-rep': k ? 'oui' : 'non',
        on: { click: () => choisir(k) }
      },
      lib
    );
  return h(
    'section.carte',
    { style: 'gap:8px', 'data-nom': 'etait-prevue' },
    h('h2', B.etaitPrevue),
    l.length === 1 && h('span', titrePrevue(l[0])),
    h(
      'div.rangee.choix-prevue',
      ...(l.length === 1 ? [bouton(B.oui, l[0].id)] : l.map(p => bouton(titrePrevue(p), p.id))),
      bouton(B.non, '')
    )
  );
}

/**
 * Au bilan d'une séance libre ; « Non » ne se demande qu'une fois.
 * @param {Element|undefined} s
 * @param {() => void|Promise<void>} apres
 */
export function questionBilan(s, apres) {
  if (!s || lire(s, 'prevue', '') || lire(s, 'pasPrevue', false)) return null;
  const l = prevuesDuJour(String(lire(s, 'activite', '')), Number(lire(s, 'debut', 0)));
  return questionPrevue(l, undefined, async k => {
    const p = l.find(x => x.id === k);
    await changer(s, p ? PL.reprendrePrevue(p, PL.etapesDe(s).length > 0) : { pasPrevue: true });
    await apres();
  });
}
