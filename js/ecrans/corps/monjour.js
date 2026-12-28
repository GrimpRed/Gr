// Mon jour (D3 modifiée du 20/12, Q238, K2) : la première ligne de Plan.
// Nuit (qualité 1 à 5, heures facultatives), forme en 5 niveaux à batterie, douleur.
// Noté une fois par jour, repris par ▶ et le bilan. Tout est facultatif (santé, D3).

import { lirePresse } from '../../adaptateurs/presse.js';
import { douleursActuelles } from '../../noyau/calculs.js';
import { date } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import { lireSommeil } from '../../noyau/sommeil.js';
import { monCarnet } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { h, panneau, picto, PICTOS } from '../commun/dom.js';
import { affiche } from '../commun/mesdonnees.js';
import { ICO } from '../commun/tuiles.js';
import { panneauDouleur } from '../seance/douleur.js';
import { batterie, cleDuJour, jourDe, noterJour, panneauForme, rondForme, zoneCote } from './jourcommun.js';
import { ligneOption, optionsJour, panneauOptions } from './optionsjour.js';

const J = T.jour;

/**
 * Panneau « Nuit » d'un jour : qualité 1 à 5, heures facultatives.
 * @param {string} cle
 * @param {() => void} apres
 */
export function panneauNuit(cle, apres) {
  const j = jourDe(cle);
  let q = j ? Number(lire(j, 'nuit', 0)) : 0;
  const heures = /** @type {HTMLInputElement} */ (
    h('input.texte', {
      type: 'text',
      inputmode: 'decimal',
      maxlength: 5,
      placeholder: '7,5',
      value: j && lire(j, 'heures', '') ? String(lire(j, 'heures', '')).replace('.', ',') : '',
      'aria-label': J.heures
    })
  );
  const boites = h('div.boites', { role: 'radiogroup', 'aria-label': J.qualite, style: 'grid-template-columns:repeat(5,1fr)' });
  const dessiner = () =>
    boites.replaceChildren(
      ...[1, 2, 3, 4, 5].map(n =>
        h(
          'button.boite',
          {
            role: 'radio',
            'aria-checked': String(q === n),
            'aria-pressed': String(q === n),
            'aria-label': J.qualites[n - 1],
            style: 'flex-direction:column;min-height:56px;gap:2px',
            on: {
              click: () => {
                q = q === n ? 0 : n;
                dessiner();
              }
            }
          },
          h('b', { style: 'font-size:calc(18px*var(--t))' }, String(n)),
          h('span', { style: 'font-size:calc(13px*var(--t));font-weight:600' }, J.qualitesCourt[n - 1])
        )
      )
    );
  dessiner();
  const err = h('p.erreur', { role: 'alert' }),
    suite = h('div', { role: 'status', style: 'display:flex;flex-direction:column;gap:8px' });
  // 1.5 (Q431) : le sommeil copié par le raccourci « Sommeil » ; il remplit la case, rien n'est gardé avant « Enregistrer »
  const poser = (/** @type {string} */ texte) => {
    const s = lireSommeil(texte);
    if (!s) {
      suite.replaceChildren(h('p.petit', { style: 'margin:0' }, T.coller.pasSommeil));
      return;
    }
    heures.value = String(s.heures).replace('.', ',');
    err.textContent = '';
    suite.replaceChildren(
      h('p.petit', { style: 'margin:0' }, T.coller.lu(s.texte)),
      ...(s.date && s.date !== cle
        ? [
            h(
              'div.rappel',
              { style: 'padding:10px 12px' },
              h('span', T.coller.autreJour(date(`${s.date}T12:00`, { weekday: 'long', day: 'numeric', month: 'long' })))
            )
          ]
        : [])
    );
  };
  const coller = async () => {
    const t = await lirePresse();
    if (t !== null) {
      poser(t);
      return;
    }
    const champ = /** @type {HTMLInputElement} */ (
      h('input.texte', {
        type: 'text',
        maxlength: 200,
        'aria-label': T.coller.champ,
        autocomplete: 'off',
        on: { input: () => poser(champ.value) }
      })
    );
    suite.replaceChildren();
    suite.before(h('label.champ', T.coller.refuse, champ));
    champ.focus();
  };
  panneau(J.nuit, fermer => [
    h('span.etiquette', J.qualite),
    boites,
    h('label.champ', J.heuresFacultatif, heures),
    affiche('sante') && h('button.btn.moyen', { 'data-nom': 'coller-sante', on: { click: coller } }, T.coller.bouton),
    suite,
    err,
    h(
      'button.btn.principal',
      {
        on: {
          click: async () => {
            const t = heures.value.trim().replace(',', '.');
            const n = t ? Number(t) : 0;
            if (t && (!Number.isFinite(n) || n < 0 || n > 24)) {
              err.textContent = J.heuresFausses;
              return;
            }
            await noterJour(cle, { nuit: q, heures: n || 0 });
            fermer();
            apres();
          }
        }
      },
      T.enregistrer
    )
  ]);
}

/**
 * « Mon jour » sur une ligne (1.5.2, R27, Red) : Nuit et Forme, notées d'un toucher ; ⋯ pour la douleur et ce qu'on suit en plus.
 * @param {() => void} redessiner
 */
export function carteMonJour(redessiner) {
  const cle = cleDuJour();
  const j = jourDe(cle);
  const nuit = j ? Number(lire(j, 'nuit', 0)) : 0;
  const heures = j ? Number(lire(j, 'heures', 0)) : 0;
  const forme = j ? Number(lire(j, 'forme', 0)) : 0;
  const case_ = (/** @type {() => void} */ f, /** @type {string} */ aria, /** @type {Array<Node|string|false>} */ ...dedans) =>
    h('button.case-jour', { 'aria-label': aria, on: { click: f } }, ...dedans);
  return h(
    'section.mon-jour',
    { 'aria-label': J.titre },
    case_(
      () => panneauNuit(cle, redessiner),
      nuit || heures ? J.nuitNotee(nuit, heures) : J.noterNuit,
      picto(PICTOS.lune, { taille: 18 }),
      ...(heures
        ? [h('b', `${String(heures).replace('.', ',')} h`), nuit > 0 && h('span', `${nuit}/5`)]
        : nuit
          ? [h('span', J.nuit), h('b', `${nuit}/5`)]
          : [h('span', J.nuit), h('b', '+')])
    ),
    case_(
      () => panneauForme(cle, redessiner),
      forme ? `${J.forme} : ${J.formes[/** @type {'1'} */ (String(forme))]}` : J.noterForme,
      ...(forme ? [rondForme(forme), h('b', J.formes[/** @type {'1'} */ (String(forme))])] : [batterie(9), h('span', J.forme), h('b', '+')])
    ),
    h('button.case-jour.plus', { 'aria-label': J.plus, 'data-nom': 'plus-jour', on: { click: () => panneauPlus(redessiner) } }, '⋯')
  );
}

/** Le ⋯ de Mon jour : la douleur, puis les options allumées. @param {() => void} redessiner */
function panneauPlus(redessiner) {
  const cle = cleDuJour();
  const douleurs = douleursActuelles(coffre.liste('douleur').filter(d => d.carnet === monCarnet()));
  const rouvrir = () => {
    redessiner();
    panneauPlus(redessiner);
  };
  panneau(J.plusTitre, fermer => [
    h(
      'div.lignes.options-jour',
      h(
        'button.ligne',
        {
          'data-nom': 'douleur-jour',
          'aria-label': T.seance.noterDouleur,
          on: {
            click: () => {
              fermer();
              panneauDouleur('', redessiner);
            }
          }
        },
        picto(ICO.eclair, { taille: 20 }),
        h(
          'span.lib',
          J.douleur,
          douleurs.length > 0 && h('span.petit', douleurs.map(d => `${zoneCote(d)} ${Number(lire(d, 'intensite', 0))}/10`).join(' · '))
        ),
        h('span.val', '+')
      ),
      ...optionsJour().map(k => ligneOption(k, cle, fermer, rouvrir))
    ),
    h(
      'button.btn',
      {
        'data-nom': 'choisir-options',
        on: {
          click: () => {
            fermer();
            panneauOptions(rouvrir);
          }
        }
      },
      J.choisirOptions
    )
  ]);
}
