// « Mon mur » (Gᴿ 1.11, RS35) : une salle en bref. Par cote, un petit carré par bloc, à la couleur de ses prises : vif quand il est
// réussi, pâle sinon. Une seule forme partout : jusqu'à neuf cotes par rangée ; au-delà, celles autour de son niveau, puis toutes.
// Q106 : toucher une cote, ou « réussis · essayés · jamais », montre seulement ces blocs dessous.

import { estCommune, plageUtile, priseConfondue } from '../../noyau/echelles.js';
import { lire } from '../../noyau/modele.js';
import { T } from '../../textes.js';
import { h, picto, PICTOS } from '../commun/dom.js';
import { couleurDe } from '../commun/tuile.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('../../noyau/echelles.js').Discipline} Discipline */
/** @typedef {import('../../noyau/echelles.js').Niveau} Niveau */
/** @typedef {{d: Discipline, echelle: Niveau[], blocs: Element[]}} Groupe */

const S = T.salles;

/** Combien de cotes tiennent sur une rangée. */
export const COTES_RANGEE = 9;

/**
 * Les cotes à montrer quand il y en a trop : autour de la plus dure réussie, ou les plus faciles si rien n'est encore réussi.
 * @param {number} de
 * @param {number} a
 * @param {number} dur rang de la plus dure réussie, −1 si aucune
 * @returns {[number, number]}
 */
export function fenetre(de, a, dur) {
  if (a - de + 1 <= COTES_RANGEE) return [de, a];
  const debut = Math.max(de, Math.min(dur < 0 ? de : dur - 5, a - COTES_RANGEE + 1));
  return [debut, debut + COTES_RANGEE - 1];
}

/**
 * @param {Groupe} g
 * @param {(b: Element) => string} etat 'ok', 'essaye' ou 'jamais'
 * @param {string[]} cotes les cotes choisies, « bloc:4 »
 * @param {boolean} toutes
 * @param {(v: {cotes?: string[], toutes?: boolean}) => void} ici
 */
function unMur(g, etat, cotes, toutes, ici) {
  const parCote = g.echelle.map(x => {
    const l = g.blocs.filter(b => lire(b, 'niveau') === x.n);
    return { x, l: l.sort((a, b) => Number(etat(b) === 'ok') - Number(etat(a) === 'ok')), ok: l.filter(b => etat(b) === 'ok').length };
  });
  let dur = -1;
  parCote.forEach((p, i) => {
    if (p.ok) dur = i;
  });
  const [de, a] = plageUtile(parCote.map(p => p.l.length)),
    n = a - de + 1,
    [d1, a1] = toutes ? [de, a] : fenetre(de, a, dur);
  const colonne = (/** @type {(typeof parCote)[number]} */ p) => {
    const cle = `${g.d}:${p.x.n}`,
      choisie = cotes.includes(cle);
    return h(
      'button.col-mur',
      {
        class: p.x.n.length > 3 ? 'longue' : '',
        'aria-pressed': String(choisie),
        'aria-label': S.coteSur(p.x.n, p.ok, p.l.length),
        on: { click: () => ici({ cotes: choisie ? cotes.filter(c => c !== cle) : [...cotes, cle] }) }
      },
      h('b.nb-mur', p.l.length ? String(p.ok) : ''),
      h(
        'span.carres-mur',
        ...p.l.map(b => {
          const c = couleurDe(b).fond;
          return h('i', { class: `${etat(b) === 'ok' ? 'ok' : ''} ${priseConfondue(c)}`, style: `background:${c}` });
        })
      ),
      h('b.cote-mur', p.x.n),
      !estCommune(g.echelle) && h('span.eq-mur', p.x.eq)
    );
  };
  const rangees = [];
  for (let i = d1; i <= a1; i += COTES_RANGEE) rangees.push(parCote.slice(i, Math.min(a1 + 1, i + COTES_RANGEE)));
  return [
    ...rangees.map(r => h('div.rangee-mur', { role: 'group', 'aria-label': S.parCote }, ...r.map(colonne))),
    n > COTES_RANGEE &&
      h(
        'button.btn',
        { 'data-nom': 'toutes-cotes', 'aria-expanded': String(toutes), on: { click: () => ici({ toutes: !toutes }) } },
        toutes ? S.moinsDeCotes : S.toutesLesCotes(n),
        picto(PICTOS.chevron, { taille: 16, trait: 2.6, classe: toutes ? 'retourne' : '' })
      )
  ];
}

/**
 * La carte, en tête de la fiche d'une salle ; rien tant qu'elle n'a pas de bloc.
 * @param {Groupe[]} groupes
 * @param {(b: Element) => string} etat
 * @param {{filtre?: string, cotes?: string[], toutes?: boolean}} vue
 * @param {(v: {filtre?: string, cotes?: string[], toutes?: boolean}) => void} ici
 * @param {string} [couleur] la classe de couleur de la salle (1.17, R93)
 */
export function carteMur(groupes, etat, vue, ici, couleur = '') {
  const tous = groupes.flatMap(g => g.blocs);
  if (!tous.length) return null;
  const n = (/** @type {string} */ e) => tous.filter(b => etat(b) === e).length,
    voie = groupes.every(g => g.d === 'voie'),
    deux = groupes.length > 1;
  return h(
    'section.carte.carte-mur',
    { 'data-nom': 'mon-mur' },
    h('div.ligne-titre-carte', h('b', S.monMur), h('span.petit', h('b.grand-mur', String(n('ok'))), ` ${S.reussisSur(tous.length, voie)}`)),
    ...groupes.flatMap(g => [
      deux && h('b.titre-mur', g.d === 'bloc' ? S.blocsTitre : S.voiesTitre),
      ...unMur(g, etat, vue.cotes ?? [], !!vue.toutes, ici)
    ]),
    h(
      'div.trois-etats',
      { class: couleur, role: 'group', 'aria-label': S.enBref },
      .../** @type {const} */ ([
        ['ok', '✓ ', S.reussisCourt],
        ['essaye', '✗ ', S.essayesCourt],
        ['jamais', '', S.jamaisTres]
      ]).map(([k, signe, lib]) =>
        h(
          'button',
          { 'aria-pressed': String(vue.filtre === k), 'data-etat': k, on: { click: () => ici({ filtre: vue.filtre === k ? '' : k }) } },
          h('b', String(n(k))),
          h('span', `${signe}${lib.toLowerCase()}`)
        )
      )
    ),
    h('p.petit.legende-mur', S.legendeMur)
  );
}
