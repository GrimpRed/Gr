// Chercher et choisir un exercice, et le bouton qui ouvre la fiche citée dans une étape.

import { ordreFiches, rangGrimpeur } from '../../noyau/entrainement.js';
import { FAMILLES, ficheCitee, mesFiches, normal, routineCitee } from '../../noyau/fiches.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { h, panneau } from '../commun/dom.js';
import { lundi, plusJours } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import { etapesDe, prevuesEntre } from '../../noyau/plan.js';
import { mesDeparts, mesExercices, mesPrevues } from '../commun/mesdonnees.js';
import { section } from '../commun/tuiles.js';
import { mesNiveaux } from '../cycle/gabarits.js';
import { ecrans } from '../registre.js';

/** @typedef {import('../../noyau/fiches.js').FicheSuivie} FicheSuivie */

const B = T.biblio;

const racineApp = () => /** @type {HTMLElement} */ (document.getElementById('app'));

/** Filtres, gardés tant que l'app tourne. */
export const f0 = () => ({ texte: '', discipline: '', niveau: 0, etat: '', favori: false, qualite: '', semaine: false });

/**
 * Une ligne « exercice ».
 * @param {FicheSuivie} f
 * @param {HTMLElement} racine
 * @param {() => void} retour
 * @param {() => void} [choisir]
 */
export const ligneFiche = (f, racine, retour, choisir) =>
  h(
    'button.ligne',
    { on: { click: choisir ?? (() => ecrans.ecranFiche(racine, f.id, retour)) } },
    h(
      'span.lib',
      `${f.favori ? '★ ' : ''}${f.nom}`,
      h(
        'span.petit',
        [B.niveaux[f.niveau - 1], f.minutes ? B.min(f.minutes) : '', f.amoi ? B.amoi : f.changee ? B.changee : '']
          .filter(Boolean)
          .join(' · ')
      )
    ),
    f.etat !== 'decouvrir' && h('span.mot', { class: `suivi-${f.etat}` }, B.etats[f.etat]),
    h('span.fleche', { 'aria-hidden': 'true' }, '›')
  );

/** 1.12 (CV10) : les fiches citées dans les séances prévues de cette semaine. */
export function deLaSemaine() {
  const l = lundi(Date.now()),
    legere = listeLegere();
  return new Set(
    prevuesEntre(mesPrevues(), l, plusJours(l, 7))
      .filter(p => !lire(p, 'sautee', false))
      .flatMap(p => etapesDe(p).map(e => ficheCitee(e, legere)?.id))
      .filter(Boolean)
  );
}

/** Les fiches qui passent les filtres. @param {FicheSuivie[]} l @param {ReturnType<typeof f0>} f */
export const filtrer = (l, f) =>
  l.filter(
    x =>
      (!f.texte ||
        normal(
          [x.nom, x.categorie, x.but, ...x.qualites.map(q => T.capacites.qualites[/** @type {'doigts'} */ (q)] ?? q)].join(' ')
        ).includes(normal(f.texte))) &&
      (!f.discipline || x.disciplines.includes(f.discipline) || (f.discipline === 'maison' && x.disciplines.includes('course'))) &&
      (!f.niveau || x.niveau === f.niveau) &&
      (!f.etat || x.etat === f.etat || (f.etat === 'essaye' && x.etat === 'reussi')) &&
      (!f.favori || x.favori) &&
      (!f.semaine || deLaSemaine().has(x.id)) &&
      (!f.qualite || x.qualites.includes(f.qualite))
  );

/** Une liste de fiches dans l'ordre choisi (PR12) ; « tous » : l'ordre de la bibliothèque. @param {FicheSuivie[]} l */
export const ranger = l => {
  const q = mesDeparts().exercices,
    rg = rangGrimpeur(mesNiveaux());
  return [...l].sort((a, b) => ordreFiches(a, b, q, rg));
};

/**
 * Les catégories d'une famille, repliables (une seule : ses fiches).
 * @param {string} cle
 * @param {FicheSuivie[]} l
 * @param {(f: FicheSuivie) => HTMLElement} ligne
 */
export function rangees(cle, l, ligne) {
  const quoi = mesDeparts().exercices,
    rg = rangGrimpeur(mesNiveaux()),
    cats = [...new Set(l.map(x => x.categorie))];
  // 1.9 (PR12) : « exercices montrés d'abord »
  const fiches = (/** @type {string} */ c) =>
    l
      .filter(x => x.categorie === c)
      .sort((a, b) => ordreFiches(a, b, quoi === 'tous' ? 'debutant' : quoi, rg))
      .map(ligne);
  return cats.length > 1
    ? cats.map(c => section(`biblio:${cle}:${c}`, c, String(l.filter(x => x.categorie === c).length), () => fiches(c)))
    : [h('div.lignes', ...fiches(cats[0]))];
}

/**
 * › d'une étape qui cite une fiche ou une routine (séance en cours, séance prévue).
 * @param {string} etape
 * @param {() => void} retour
 */
export function boutonFiche(etape, retour) {
  const f = ficheCitee(etape, listeLegere());
  const r = f ? undefined : routineCitee(etape);
  if (!f && !r) return null;
  return h(
    'button.btn.petit-btn.discret.vers-fiche',
    {
      'aria-label': B.voir(f?.nom ?? r?.nom ?? ''),
      on: {
        click: (/** @type {Event} */ e) => {
          e.stopPropagation();
          if (f) ecrans.ecranFiche(racineApp(), f.id, retour);
          else if (r) ecrans.ecranRoutine(racineApp(), r.id, retour);
        }
      }
    },
    '›'
  );
}

/** Les fiches sans relire les séances (pour reconnaître un nom). */
const listeLegere = () => mesFiches(coffre.liste('fiche'), []);

/** Choisir un exercice dans la bibliothèque. @param {(nom: string, id: string) => void|Promise<void>} choisir */
export function choisirExercice(choisir) {
  panneau(B.choisir, fermer => {
    const toutes = mesExercices();
    const zone = h('div', { style: 'display:flex;flex-direction:column;gap:8px' });
    const pris = (/** @type {FicheSuivie} */ f) => () => {
      fermer();
      void choisir(f.nom, f.id);
    };
    const dessiner = () => {
      const l = champ.value.trim() ? filtrer(toutes, { ...f0(), texte: champ.value }) : toutes;
      const fav = toutes.filter(x => x.favori);
      zone.replaceChildren(
        ...[
          !champ.value.trim() &&
            fav.length > 0 &&
            h('div.groupe', h('span.titre', B.favoris), h('div.lignes', ...fav.map(f => ligneFiche(f, racineApp(), () => {}, pris(f))))),
          ...(!l.length
            ? [h('p.aide', B.aucun)]
            : champ.value.trim()
              ? [h('div.lignes', ...l.map(f => ligneFiche(f, racineApp(), () => {}, pris(f))))]
              : FAMILLES.filter(fam => l.some(x => x.famille === fam)).map(fam => {
                  const m = l.filter(x => x.famille === fam);
                  return section(`biblio:${fam}`, B.familles[fam], String(m.length), () =>
                    rangees(fam, m, f => ligneFiche(f, racineApp(), () => {}, pris(f)))
                  );
                }))
        ].filter(x => x instanceof Node)
      );
    };
    const champ = /** @type {HTMLInputElement} */ (
      h('input.texte', { type: 'search', placeholder: B.chercher, 'aria-label': B.chercher, on: { input: () => dessiner() } })
    );
    dessiner();
    return [champ, zone];
  });
}
