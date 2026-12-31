// Écrire une entrée : lecture, rencontre, stage ou réflexion.

import { QUALITES } from '../../noyau/capacites.js';
import { iso } from '../../noyau/dates.js';
import * as M from '../../noyau/memoire.js';
import { lire } from '../../noyau/modele.js';
import { ajouter, changer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { afficher, h, message, panneau, picto, PICTOS } from '../commun/dom.js';
import { mesObjectifs } from '../commun/mesdonnees.js';
import { choisirExercice } from '../outils/choisirexercice.js';
import { lienNomme } from './entrees.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('../../noyau/memoire.js').SorteEntree} SorteEntree */

const X = T.memoire;

/** Midi, heure locale : une entrée a un jour, pas une heure. @param {string} v AAAA-MM-JJ */
const midi = v => {
  const [a, m, j] = v.split('-').map(Number);
  return new Date(a, m - 1, j, 12).getTime();
};

/**
 * Écrire une entrée : seuls un titre ou un texte sont demandés.
 * @param {HTMLElement} racine @param {SorteEntree} sorte @param {() => void} retour @param {{existante?: Element, jour?: number}} [o]
 */
export function editeurEntree(racine, sorte, retour, o = {}) {
  const e = o.existante,
    t = (/** @type {string} */ k) => (e ? String(lire(e, k, '')) : '');
  let liens = e ? [...M.liensDe(e)] : /** @type {M.Lien[]} */ ([]);
  let etoile = Boolean(e && lire(e, 'etoile', false));
  const ligne = (/** @type {string} */ lib, /** @type {string} */ k, max = 120) =>
    /** @type {HTMLInputElement} */ (
      h('input.texte', { type: 'text', maxlength: max, value: t(k), autocomplete: 'off', 'aria-label': lib })
    );
  const jour = (/** @type {string} */ lib, /** @type {number} */ v) =>
    /** @type {HTMLInputElement} */ (h('input.texte', { type: 'date', value: v ? iso(v) : '', 'aria-label': lib }));
  const stage = sorte === 'stage';
  const titre = ligne(X.titreChamp[sorte], 'titre'),
    auteur = ligne(X.auteur, 'livreDe'),
    avec = ligne(X.avec, 'avec'),
    lieu = ligne(X.lieu, 'lieu'),
    garde = ligne(X.garde, 'garde', 240),
    photo = ligne(X.photo, 'photo');
  garde.placeholder = X.gardeAide;
  photo.placeholder = X.photoAide;
  const d = jour(stage ? X.dateDebut : X.date, e ? Number(lire(e, 'date', 0)) : (o.jour ?? Date.now())),
    fin = jour(X.dateFin, e ? Number(lire(e, 'fin', 0)) : 0);
  const texte = /** @type {HTMLTextAreaElement} */ (h('textarea.texte', { rows: 6, maxlength: 20000, 'aria-label': X.texte[sorte] }));
  texte.value = t('texte');
  const err = h('p.erreur', { role: 'alert' });
  const zone = h('div', { style: 'display:flex;flex-direction:column;gap:12px' });
  const relier = () =>
    panneau(X.relierA, fermer => {
      const mettre = (/** @type {M.Lien['type']} */ type, /** @type {string} */ id) => {
        if (!liens.some(l => l.type === type && l.id === id)) liens = [...liens, { type, id }];
        dessiner();
      };
      const liste = (/** @type {string} */ tit, /** @type {Array<[string, string]>} */ l, /** @type {M.Lien['type']} */ type) => {
        fermer();
        panneau(tit, f2 => [
          l.length
            ? h(
                'div.lignes',
                ...l.map(([id, nom]) =>
                  h(
                    'button.ligne',
                    {
                      on: {
                        click: () => {
                          f2();
                          mettre(type, id);
                        }
                      }
                    },
                    h('span.lib', nom)
                  )
                )
              )
            : h('p.aide', X.aucunObjectif)
        ]);
      };
      return [
        h(
          'div.lignes',
          h(
            'button.ligne',
            {
              on: {
                click: () =>
                  liste(
                    X.unObjectif,
                    mesObjectifs().map(k => [k.id, String(lire(k, 'titre', ''))]),
                    'objectif'
                  )
              }
            },
            h('span.lib', X.unObjectif),
            h('span.fleche', { 'aria-hidden': 'true' }, '›')
          ),
          h(
            'button.ligne',
            {
              on: {
                click: () =>
                  liste(
                    X.uneQualite,
                    QUALITES.map(q => [q, T.capacites.qualites[q]]),
                    'qualite'
                  )
              }
            },
            h('span.lib', X.uneQualite),
            h('span.fleche', { 'aria-hidden': 'true' }, '›')
          ),
          h(
            'button.ligne',
            {
              on: {
                click: () => {
                  fermer();
                  choisirExercice((_, id) => mettre('exercice', id));
                }
              }
            },
            h('span.lib', X.unExercice),
            h('span.fleche', { 'aria-hidden': 'true' }, '›')
          )
        )
      ];
    });
  const dessiner = () =>
    zone.replaceChildren(
      h(
        'div',
        { style: 'display:flex;flex-direction:column;gap:6px' },
        h('span.etiquette', X.liens),
        h(
          'div.filtres',
          ...liens
            .map(l => ({ l, n: lienNomme(l) }))
            .filter(x => x.n)
            .map(({ l, n }) =>
              h(
                'button.puce',
                {
                  'aria-label': X.delier(n?.nom ?? ''),
                  on: {
                    click: () => {
                      liens = liens.filter(y => y !== l);
                      dessiner();
                    }
                  }
                },
                `${n?.nom} ✕`
              )
            ),
          h('button.puce.plus-secteur', { 'data-nom': 'relier', on: { click: relier } }, X.relier)
        )
      ),
      h(
        'div.lignes',
        h(
          'button.ligne',
          {
            role: 'switch',
            'aria-checked': String(etoile),
            on: {
              click: () => {
                etoile = !etoile;
                dessiner();
              }
            }
          },
          h('span.lib', X.momentFort, h('span.petit', X.momentFortAide)),
          h('span.interrupteur', { 'aria-hidden': 'true' })
        )
      )
    );
  dessiner();
  const enregistrer = async () => {
    if (!d.value || !(titre.value.trim() || texte.value.trim())) {
      err.textContent = d.value ? X.manque : T.competition.dateManque;
      return;
    }
    const de = midi(d.value),
      a = stage && fin.value ? midi(fin.value) : 0;
    if (a && a < de) {
      err.textContent = X.dateFausse;
      return;
    }
    const v = {
      sorte,
      date: de,
      titre: titre.value.trim(),
      texte: texte.value.trim(),
      garde: garde.value.trim(),
      photo: photo.value.trim(),
      liens,
      etoile,
      ...(sorte === 'lecture' ? { livreDe: auteur.value.trim() } : {}),
      ...(sorte === 'rencontre' ? { avec: avec.value.trim() } : {}),
      ...(stage ? { lieu: lieu.value.trim(), fin: a > de ? a : 0 } : {})
    };
    if (e) await changer(coffre.trouver(e.id) ?? e, v);
    else await ajouter('entree', v);
    retour();
    message(X.enregistree);
  };
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-ecran': `editeur-entree:${e?.id ?? sorte}` },
      h(
        'header.entete',
        h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'),
        h('h1', e ? `${X.modifier} · ${X.sortes[sorte].toLowerCase()}` : X.nouvelle[sorte])
      ),
      h(
        'div.contenu',
        h('label.champ', X.titreChamp[sorte], titre),
        sorte === 'lecture' && h('label.champ', X.auteur, auteur),
        sorte === 'rencontre' && h('label.champ', X.avec, avec),
        stage
          ? h('div.rangee', h('label.champ', { style: 'flex:1' }, X.dateDebut, d), h('label.champ', { style: 'flex:1' }, X.dateFin, fin))
          : h('label.champ', X.date, d),
        stage && h('label.champ', X.lieu, lieu),
        err,
        h('label.champ', X.garde, garde),
        h('label.champ', X.texte[sorte], texte),
        zone,
        h('label.champ', X.photo, photo),
        h('p.petit', { style: 'margin:0' }, X.photoReste),
        h('p.petit.prive', picto(PICTOS.cadenas, { taille: 12 }), X.prive)
      ),
      h(
        'div.bas.rangee',
        h('button.btn', { on: { click: retour } }, T.cycle.annuler),
        h('button.btn.principal', { on: { click: enregistrer } }, T.enregistrer)
      )
    )
  );
}
