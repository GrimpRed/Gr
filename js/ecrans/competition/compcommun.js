// Une compétition en mots, son classement, et la file qui écrit ses essais dans l'ordre.

import { phraseTour } from '../../mots/tours.js';
import * as K from '../../noyau/competition.js';
import { lire } from '../../noyau/modele.js';
import { changer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { h, panneau } from '../commun/dom.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('../../noyau/competition.js').Tour} Tour */

const X = T.competition;

/** Les écritures passent l'une après l'autre : deux touchers rapides comptent deux essais. */
let file = Promise.resolve();

/** @param {() => Promise<void>} f */
export const enFile = f => (file = file.then(f, f));

/** « Open de Namur ». @param {Element} s */
export const nomCompetition = s => String(lire(s, 'titre', '')).trim() || X.sansNom;

/** « · 84,6 points », s'il y a un barème (1.9, PR7). @param {Tour} t @param {K.Bareme} b */
export const pts = (t, b) => (b.type === 'simple' || !K.compteTour(t, 'bloc').notees ? '' : ` · ${X.points(K.pointsTour(t, b))}`);

/** « 2 tops · 3 zones · 4e sur 32 », pour une ligne du Carnet ou du Plan. @param {Element} s */
export function detailCompetition(s) {
  const f = K.formatDe(s),
    rempli = K.toursDe(s).filter(K.tourRempli),
    dernier = rempli[rempli.length - 1];
  const r =
    dernier && f !== 'autre'
      ? f === 'bloc'
        ? (() => {
            const c = K.compteTour(dernier, f);
            return c.notees ? X.compteCourt(c.tops, c.zones) + pts(dernier, K.baremeDe(s)) : '';
          })()
        : phraseTour(dernier, f)
      : '';
  return [
    String(lire(s, 'lieu', '')),
    dernier && r ? `${X.toursCourt[dernier.cle]} ${r}` : '',
    Number(lire(s, 'rang', 0)) ? X.rang(Number(lire(s, 'rang', 0)), Number(lire(s, 'sur', 0))) : ''
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Le tour regardé, gardé tant que l'app tourne. @param {string} id */
export const cleVue = id => 'tour-' + id;

/** Classement : ma place, sur combien. @param {string} id @param {() => void} apres */
function panneauClassement(id, apres) {
  const s = coffre.trouver(id);
  if (!s) return;
  panneau(X.classement, fermer => {
    const n = (/** @type {string} */ k, /** @type {string} */ lib) =>
      /** @type {HTMLInputElement} */ (
        h('input.texte', {
          type: 'text',
          inputmode: 'numeric',
          maxlength: 5,
          value: Number(lire(s, k, 0)) ? String(lire(s, k, 0)) : '',
          'aria-label': lib
        })
      );
    const r = n('rang', X.maPlace),
      sur = n('sur', X.surCombien),
      err = h('p.erreur', { role: 'alert' });
    return [
      h('div.rangee', h('label.champ', { style: 'flex:1' }, X.maPlace, r), h('label.champ', { style: 'flex:1' }, X.surCombien, sur)),
      err,
      h(
        'button.btn.principal',
        {
          on: {
            click: async () => {
              const a = r.value.trim() ? Number(r.value) : 0,
                b = sur.value.trim() ? Number(sur.value) : 0;
              if (![a, b].every(x => Number.isInteger(x) && x >= 0) || (r.value.trim() && a < 1) || (b && a > b)) {
                err.textContent = X.placeFausse;
                return;
              }
              await changer(coffre.trouver(id) ?? s, { rang: a, sur: b });
              fermer();
              apres();
            }
          }
        },
        T.enregistrer
      )
    ];
  });
}

/** La ligne « Classement ». @param {string} id */
export function ligneClassement(id) {
  const boite = h('div.lignes');
  const dessiner = () => {
    const s = coffre.trouver(id),
      r = s ? Number(lire(s, 'rang', 0)) : 0;
    boite.replaceChildren(
      h(
        'button.ligne',
        { 'data-nom': 'classement', on: { click: () => panneauClassement(id, dessiner) } },
        h('span.num-comp.prog', { 'aria-hidden': 'true' }, '#'),
        h('span.lib', X.classement),
        h('span.val', r && s ? X.rang(r, Number(lire(s, 'sur', 0))) : X.classementAide),
        h('span.fleche', { 'aria-hidden': 'true' }, '›')
      )
    );
  };
  dessiner();
  return boite;
}

/** Les résultats dans le bilan : une ligne par tour. @param {string} id */
export function carteResultatsComp(id) {
  const s = coffre.trouver(id);
  const l = s
    ? K.toursDe(s)
        .filter(K.tourRempli)
        .map(t => [X.tours[t.cle], phraseTour(t, K.formatDe(s), K.baremeDe(s))])
        .filter(x => x[1])
    : [];
  return h(
    'section.carte',
    { 'data-nom': 'resultats-comp', style: 'gap:6px' },
    h('h2', X.resultats),
    ...(l.length
      ? l.map(([a, b]) => h('div', { style: 'font-size:calc(15px*var(--t));line-height:1.4' }, h('b', `${a} : `), b))
      : [h('span.petit', X.aucunResultat)])
  );
}
