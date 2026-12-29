// La carte de l'athlète à son image (Gᴿ 1.11, RS42) : sa couleur, sa photo, sa phrase. Rien d'autre que ce qu'il choisit, et tout reste
// dans son profil, chiffré.

import { choisirPhoto } from '../../adaptateurs/photo.js';
import { lire } from '../../noyau/modele.js';
import { ajouter, changer } from '../../session.js';
import { T } from '../../textes.js';
import { h, message, panneau, picto } from '../commun/dom.js';
import { monProfil } from '../commun/mesdonnees.js';
import { ICO } from '../commun/tuiles.js';

const M = T.moi;

/** Combien de couleurs (--moi-1 à --moi-8). */
const COULEURS = 8;

/** Le rang de la couleur choisie ; la première tant que rien n'est choisi. */
export const maCouleur = () => {
  const p = monProfil(),
    n = p ? Number(lire(p, 'carteCouleur', 1)) : 1;
  return Number.isInteger(n) && n >= 1 && n <= COULEURS ? n : 1;
};

export const maPhrase = () => {
  const p = monProfil();
  return p ? String(lire(p, 'cartePhrase', '')).trim() : '';
};

/** @param {Record<string, unknown>} v */
const garder = async v => {
  const p = monProfil();
  if (p) await changer(p, v);
  else await ajouter('profil', v);
};

/** Choisir une photo dans le téléphone. @param {() => void} apres */
export async function mettrePhoto(apres) {
  const v = await choisirPhoto();
  if (v === null) return;
  if (!v) {
    message(M.photoRefusee);
    return;
  }
  await garder({ photo: v });
  apres();
}

/**
 * « Ma carte ».
 * @param {() => void} apres
 * @param {() => void} infos ouvre les informations (prénom, depuis quand…)
 */
export function panneauMaCarte(apres, infos) {
  const p = monProfil(),
    photo = p ? String(lire(p, 'photo', '')) : '';
  panneau(M.maCarte, fermer => {
    const phrase = /** @type {HTMLInputElement} */ (
      h('input.texte', { type: 'text', maxlength: 60, value: maPhrase(), placeholder: M.phraseExemple, autocomplete: 'off' })
    );
    const couleurs = h('div.couleurs-moi', { role: 'radiogroup', 'aria-label': M.couleur });
    const dessiner = () =>
      couleurs.replaceChildren(
        ...Array.from({ length: COULEURS }, (_, i) =>
          h('button', {
            role: 'radio',
            class: `moi-${i + 1}`,
            'aria-checked': String(maCouleur() === i + 1),
            'aria-label': M.couleurN(i + 1),
            on: {
              click: async () => {
                await garder({ carteCouleur: i + 1 });
                dessiner();
                apres();
              }
            }
          })
        )
      );
    dessiner();
    return [
      h('span.etiquette', M.couleur),
      couleurs,
      h('label.champ', M.phrase, phrase),
      h(
        'div.lignes',
        h(
          'button.ligne',
          {
            'data-nom': photo ? 'photo-changer' : 'photo-mettre',
            on: {
              click: () => {
                fermer();
                void mettrePhoto(apres);
              }
            }
          },
          picto(ICO.photo, { taille: 20 }),
          h('span.lib', photo ? M.photoChanger : M.photoMettre, h('span.petit', M.photoAide)),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        ),
        photo &&
          h(
            'button.ligne',
            {
              'data-nom': 'photo-retirer',
              on: {
                click: async () => {
                  fermer();
                  await garder({ photo: '' });
                  apres();
                }
              }
            },
            h('span.lib', { style: 'color:var(--echec-texte)' }, M.photoRetirer)
          ),
        h(
          'button.ligne',
          {
            'data-nom': 'mes-infos',
            on: {
              click: () => {
                fermer();
                infos();
              }
            }
          },
          picto(ICO.profil, { taille: 20 }),
          h('span.lib', M.mesInfos),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        )
      ),
      h(
        'button.btn.principal',
        {
          'data-nom': 'garder-carte',
          on: {
            click: async () => {
              if (phrase.value.trim() !== maPhrase()) await garder({ cartePhrase: phrase.value.trim() });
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
