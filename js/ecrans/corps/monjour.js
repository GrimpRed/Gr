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
import { roueEnLigne } from '../commun/roue.js';
import { ICO } from '../commun/tuiles.js';
import { panneauDouleur } from '../seance/douleur.js';
import { enHeures } from './barresjour.js';
import { panneauEncoreMal } from './encoremal.js';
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
  let heures = j ? Number(lire(j, 'heures', 0)) : 0;
  // 1.16 (N35) : les heures à la roue, par demi-heure ; une valeur lue dans Santé garde sa place
  const roue = h('div');
  const poserRoue = () => {
    const l = [...new Set([...Array.from({ length: 27 }, (_, i) => 1 + i / 2), ...(heures ? [heures] : [])])].sort((a, b) => a - b);
    roue.replaceChildren(
      roueEnLigne(
        J.heures,
        [{ valeurs: [{ v: 0, t: J.sansHeures }, ...l.map(v => ({ v, t: enHeures(v) }))], choix: heures }],
        ([v]) => {
          heures = Number(v);
        },
        { nom: 'heures-nuit' }
      )
    );
  };
  poserRoue();
  const boites = h('div.boites.nuits5', { role: 'radiogroup', 'aria-label': J.qualite });
  const dessiner = () =>
    boites.replaceChildren(
      ...[1, 2, 3, 4, 5].map(n =>
        h(
          `button.boite.n${n}`,
          {
            role: 'radio',
            'aria-checked': String(q === n),
            'aria-pressed': String(q === n),
            'aria-label': J.qualites[n - 1],
            on: {
              click: () => {
                q = q === n ? 0 : n;
                dessiner();
              }
            }
          },
          h('b', String(n)),
          h('span', J.qualitesCourt[n - 1])
        )
      )
    );
  dessiner();
  const suite = h('div', { role: 'status', style: 'display:flex;flex-direction:column;gap:8px' });
  // 1.5 (Q431) : le sommeil copié par le raccourci « Sommeil » ; il remplit la case, rien n'est gardé avant « Enregistrer »
  const poser = (/** @type {string} */ texte) => {
    const s = lireSommeil(texte);
    if (!s) {
      suite.replaceChildren(h('p.petit', { style: 'margin:0' }, T.coller.pasSommeil));
      return;
    }
    heures = s.heures;
    poserRoue();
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
    h('span.etiquette', J.heuresFacultatif),
    roue,
    affiche('sante') && h('button.btn', { 'data-nom': 'coller-sante', on: { click: coller } }, T.coller.bouton),
    suite,
    h(
      'button.btn.principal',
      {
        on: {
          click: async () => {
            await noterJour(cle, { nuit: q, heures });
            fermer();
            apres();
          }
        }
      },
      T.enregistrer
    )
  ]);
}

/** Les douleurs en cours. */
const enCours = () => douleursActuelles(coffre.liste('douleur').filter(d => d.carnet === monCarnet()));

/**
 * « Mon jour » : Nuit, Forme et Douleur côte à côte, le nom dessus, la valeur dessous (1.12) ; ⋯ pour ce qu'on suit en plus.
 * @param {() => void} redessiner
 */
export function carteMonJour(redessiner) {
  const cle = cleDuJour(),
    j = jourDe(cle),
    nuit = j ? Number(lire(j, 'nuit', 0)) : 0,
    heures = j ? Number(lire(j, 'heures', 0)) : 0,
    forme = j ? Number(lire(j, 'forme', 0)) : 0,
    nomForme = forme ? J.formes[/** @type {'1'} */ (String(forme))] : '';
  const mal = enCours(),
    max = Math.max(0, ...mal.map(d => Number(lire(d, 'intensite', 0))));
  /**
   * @param {string} nom
   * @param {string} aria
   * @param {Node} signe
   * @param {string} lib
   * @param {string} val vide : « + »
   * @param {() => void} f
   */
  const une = (nom, aria, signe, lib, val, f) =>
    h(
      'button.case-jour.deux-lignes',
      {
        class: nom === 'douleur-case' ? `mal-plein${mal.length ? ' a-mal' : ''}` : '',
        'data-nom': nom,
        'aria-label': aria,
        on: { click: f }
      },
      h('span.haut-case', signe, lib),
      h('b', val || '+')
    );
  return h(
    'section.mon-jour.trois',
    { 'aria-label': J.titre },
    une(
      'nuit-jour',
      nuit || heures ? J.nuitNotee(nuit, heures) : J.noterNuit,
      picto(PICTOS.lune, { taille: 15 }),
      J.nuit,
      [heures ? J.nHeures(heures) : '', nuit ? `${nuit}/5` : ''].filter(Boolean).join(' · '),
      () => panneauNuit(cle, redessiner)
    ),
    une('forme-jour', forme ? J.formeDite(nomForme) : J.noterForme, forme ? rondForme(forme) : batterie(9), J.forme, nomForme, () =>
      panneauForme(cle, redessiner)
    ),
    une(
      'douleur-case',
      mal.length ? J.douleurDite(String(max)) : T.seance.noterDouleur,
      picto(ICO.eclair, { taille: 15, plein: true, trait: 1.5 }),
      J.douleur,
      mal.length ? J.surDix(max) + (mal.length > 1 ? ` · ${mal.length}` : '') : '',
      () => toucherDouleur(redessiner)
    ),
    h('button.case-jour.plus', { 'aria-label': J.plus, 'data-nom': 'plus-jour', on: { click: () => panneauPlus(redessiner) } }, '⋯')
  );
}

/** Les douleurs en cours s'il y en a, sinon en noter une. @param {() => void} redessiner */
export const toucherDouleur = redessiner => (enCours().length ? panneauMesDouleurs(redessiner) : panneauDouleur('', redessiner));

/** La plus forte des douleurs en cours, 0 s'il n'y en a pas. */
export const douleurMax = () => Math.max(0, ...enCours().map(d => Number(lire(d, 'intensite', 0))));

/** Le ⋯ de Mon jour : les options allumées. @param {() => void} redessiner */
function panneauPlus(redessiner) {
  const cle = cleDuJour();
  const rouvrir = () => {
    redessiner();
    panneauPlus(redessiner);
  };
  panneau(J.plusTitre, fermer => [
    h('div.lignes.options-jour', ...optionsJour().map(k => ligneOption(k, cle, fermer, rouvrir))),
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

/** Les douleurs en cours : chacune ouvre « Encore mal ? », ou on en note une autre. @param {() => void} redessiner */
function panneauMesDouleurs(redessiner) {
  panneau(J.douleur, fermer => [
    h(
      'div.lignes.options-jour',
      ...enCours().map(d =>
        h(
          'button.ligne',
          {
            'data-nom': 'une-douleur',
            on: {
              click: () => {
                fermer();
                panneauEncoreMal(d.id, redessiner);
              }
            }
          },
          picto(ICO.eclair, { taille: 20 }),
          h('span.lib', zoneCote(d), h('span.petit', J.encoreMalCourt)),
          h('span.val', J.surDix(Number(lire(d, 'intensite', 0)))),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        )
      )
    ),
    h(
      'button.btn',
      {
        'data-nom': 'autre-douleur',
        on: {
          click: () => {
            fermer();
            panneauDouleur('', redessiner);
          }
        }
      },
      J.autreDouleur
    )
  ]);
}
