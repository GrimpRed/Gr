// Les secteurs d'une salle : ajouter, renommer, retirer en disant où vont les blocs (1.17, B57).

import { lire } from '../../noyau/modele.js';
import { ajouter, changer, ensemble } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { afficher, h, message, panneau } from '../commun/dom.js';
import { listeUn } from '../commun/filtres.js';
import { choixDiscipline } from './cotessalle.js';
import { blocsDe, disciplinesDe, repereDe, secteursDe } from './sallecommun.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('../../noyau/echelles.js').Discipline} Discipline */

const S = T.salles;

/** « S1 · Gauche », ou « S1 » seul. @param {Element} x */
export const nomSecteur = x => {
  const r = repereDe(x),
    n = String(lire(x, 'nom', ''));
  return n && n !== r ? `${r} · ${n}` : r;
};

/** @param {string} salle @param {Element} x */
const blocsDuSecteur = (salle, x) => blocsDe(salle).filter(b => lire(b, 'secteur', '') === x.id);

/** @param {HTMLElement} racine @param {string} id @param {() => void} retour @param {Discipline} [voulue] */
export function ecranSecteurs(racine, id, retour, voulue) {
  const salle = /** @type {Element} */ (coffre.trouver(id)),
    ds = disciplinesDe(salle),
    d = voulue && ds.includes(voulue) ? voulue : ds[0],
    secteurs = secteursDe(id, d),
    ici = () => ecranSecteurs(racine, id, retour, d);

  /** Ajouter ou renommer. @param {Element} [x] */
  const editer = x =>
    panneau(x ? S.secteur : S.ajouterSecteur, fermer => {
      const propose = `S${secteurs.length + 1}`,
        nom = x ? String(lire(x, 'nom', '')) : '';
      const r = /** @type {HTMLInputElement} */ (h('input', { type: 'text', maxlength: 4, value: x ? repereDe(x) : propose })),
        c = /** @type {HTMLInputElement} */ (
          h('input', { type: 'text', maxlength: 30, placeholder: S.nomSecteurExemple, value: x && nom !== repereDe(x) ? nom : '' })
        );
      return [
        h('label.champ', S.repere, r),
        h('label.champ', S.nomSecteur, c),
        !x && h('p.petit', { style: 'margin:0' }, S.repereAide),
        h(
          'button.btn.principal',
          {
            on: {
              click: async () => {
                const v = { repere: r.value.trim() || (x ? repereDe(x) : propose), nom: c.value.trim() };
                if (x) await changer(x, v);
                else await ajouter('secteur', { salle: id, discipline: d, ordre: secteurs.length, ...v });
                fermer();
                ici();
              }
            }
          },
          x ? T.enregistrer : S.creer
        ),
        x &&
          h(
            'button.btn.danger',
            {
              'data-nom': 'retirer-secteur',
              on: {
                click: () => {
                  fermer();
                  retirer(x);
                }
              }
            },
            S.retirerSecteur
          )
      ];
    });

  const retirer = (/** @type {Element} */ x) => {
    const siens = blocsDuSecteur(id, x),
      autres = secteurs.filter(y => y.id !== x.id);
    let vers = '';
    panneau(S.retirerSecteurTitre(nomSecteur(x)), fermer => {
      const zone = h('div');
      const dessiner = () =>
        zone.replaceChildren(
          listeUn({
            nom: 'ou-vont-les-blocs',
            aria: S.ouVontLesBlocs,
            choix: [{ k: '', lib: S.sansSecteur }, ...autres.map(y => ({ k: y.id, lib: nomSecteur(y) }))],
            choisi: vers,
            choisir: k => {
              vers = k;
              dessiner();
            }
          })
        );
      dessiner();
      return [
        h('p', { style: 'margin:0' }, siens.length ? S.blocsRestent(siens.length, d) : S.secteurVide),
        siens.length > 0 && autres.length > 0 && h('div.groupe', h('span.titre', S.ouVontLesBlocs), zone),
        h(
          'button.btn.danger',
          {
            on: {
              click: async () => {
                await ensemble(async () => {
                  for (const b of siens) await changer(b, { secteur: vers });
                  await changer(x, { supprime: true });
                });
                fermer();
                ici();
                message(S.secteurRetire, {
                  annuler: async () => {
                    await ensemble(async () => {
                      await changer(x, { supprime: false });
                      for (const b of siens) await changer(b, { secteur: x.id });
                    });
                    ici();
                  }
                });
              }
            }
          },
          S.retirerSecteur
        ),
        h('button.btn', { on: { click: () => fermer() } }, S.rienChanger)
      ];
    });
  };

  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-ecran': `secteurs:${id}:${d}` },
      h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('h1', S.secteurs)),
      h(
        'div.contenu',
        ds.length > 1 && choixDiscipline(ds, d, x => ecranSecteurs(racine, id, retour, x)),
        h(
          'section.carte',
          ...(secteurs.length
            ? secteurs.map(x =>
                h(
                  'button.ligne-signe',
                  { on: { click: () => editer(x) } },
                  h(
                    'span.lib',
                    h('b', nomSecteur(x)),
                    h('span.petit', S.nbBlocs(blocsDuSecteur(id, x).filter(b => !lire(b, 'archive', false)).length, d === 'voie'))
                  ),
                  h('span.fleche', { 'aria-hidden': 'true' }, '›')
                )
              )
            : [h('p', { style: 'margin:0' }, S.secteursAide)])
        ),
        h('button.btn.principal', { 'data-nom': 'plus-secteur', on: { click: () => editer() } }, S.plusSecteur)
      )
    )
  );
}
