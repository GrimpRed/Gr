// Exercices (Gᴿ 1.1, Q244, Q111, Q112) : la bibliothèque en familles et catégories repliables, avec ses
// filtres, le suivi de chaque fiche, les favoris, les routines, et les exercices à soi. Une fiche citée entre
// « » dans une étape s'ouvre depuis la séance ; cocher l'étape compte l'exercice comme fait.

import { ROUTINES } from '../../noyau/bibliotheque.js';
import { QUALITES } from '../../noyau/capacites.js';
import { FAMILLES } from '../../noyau/fiches.js';
import { T } from '../../textes.js';
import { afficher, h, ligneSigne } from '../commun/dom.js';
import { barreFiltres } from '../commun/filtres.js';
import { mesExercices } from '../commun/mesdonnees.js';
import { roue } from '../commun/roue.js';
import { section } from '../commun/tuiles.js';
import { ecrans } from '../registre.js';
import { f0, filtrer, ligneFiche, rangees, ranger } from './choisirexercice.js';

const B = T.biblio;

let filtre = f0();

/**
 * Une famille et ses catégories.
 * @param {HTMLElement} racine
 * @param {string} fam
 * @param {() => void} retour
 */
function ecranFamille(racine, fam, retour) {
  const ici = () => ecranFamille(racine, fam, retour),
    l = mesExercices().filter(x => x.famille === fam);
  if (!l.length) {
    retour();
    return;
  }
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-nom': 'famille', 'data-ecran': `famille:${fam}` },
      h(
        'header.entete',
        h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'),
        h('h1', B.familles[/** @type {'force'} */ (fam)])
      ),
      h('div.contenu', ...rangees(fam, l, f => ligneFiche(f, racine, ici)))
    )
  );
}

/** Les routines, par genre. @param {HTMLElement} racine @param {() => void} retour */
function ecranRoutines(racine, retour) {
  const ici = () => ecranRoutines(racine, retour);
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-nom': 'routines', 'data-ecran': 'routines' },
      h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('h1', B.routines)),
      h(
        'div.contenu',
        ...Object.entries(B.genres).map(([g, lib]) => {
          const r = ROUTINES.filter(x => x.genre === g);
          return section(`biblio:routines:${g}`, lib, String(r.length), () =>
            r.map(x =>
              h(
                'button.ligne',
                { on: { click: () => ecrans.ecranRoutine(racine, x.id, ici) } },
                h('span.lib', x.nom),
                h('span.fleche', { 'aria-hidden': 'true' }, '›')
              )
            )
          );
        })
      )
    )
  );
}

const SIGNE_FAMILLE = {
  technique: 'M4 19l3-9 5-4 6 3 2 10z',
  force: 'M4 9v6M7 6v12M17 6v12M20 9v6M7 12h10',
  methode: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l2 2M10 2h4',
  prevention: 'M12 21c0-6 2-10 8-12 0 7-3 11-8 12zM12 21c0-4-2-7-7-8 0 5 3 7 7 8z',
  tests: 'M4 20V11M10 20V4M16 20v-6M22 20H2',
  amoi: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-5 4-7 8-7s8 2 8 7'
};

/**
 * Exercices (1.7, R49, toile page 33, Y27) : chercher, filtrer (Tout, ★ Favoris, et le reste derrière « Plus »), mon suivi en trois
 * cases qui filtrent aussi, puis les familles. @param {HTMLElement} racine @param {() => void} retour @param {{qualite?: string}} [o]
 */
export function ecranBibliotheque(racine, retour, o = {}) {
  if (o.qualite) filtre = { ...f0(), qualite: o.qualite };
  const ici = () => ecranBibliotheque(racine, retour);
  const toutes = mesExercices();
  const zone = h('div', { style: 'display:flex;flex-direction:column;gap:11px' });
  const actif = () => Object.values(filtre).some(Boolean);
  const dessiner = () => {
    const l = filtrer(toutes, filtre),
      n = (/** @type {string[]} */ ...e) => toutes.filter(x => e.includes(x.etat)).length;
    const mettre = (/** @type {Partial<typeof filtre>} */ v) => {
      filtre = { ...f0(), texte: filtre.texte, ...v };
      dessiner();
    };
    const nb = (/** @type {Partial<typeof filtre>} */ v) => filtrer(toutes, { ...f0(), ...v }).length;
    const plus = [
      ...Object.entries(B.disciplines).map(([k, lib]) => ({ k: `d:${k}`, lib, n: nb({ discipline: k }) })),
      ...B.niveaux.map((lib, i) => ({ k: `n:${i + 1}`, lib, n: nb({ niveau: i + 1 }) })),
      { k: 'q', lib: filtre.qualite ? T.capacites.qualites[/** @type {'doigts'} */ (filtre.qualite)] : B.uneQualite }
    ];
    const choisi = filtre.semaine
      ? 'sem'
      : filtre.favori
        ? 'fav'
        : filtre.discipline
          ? `d:${filtre.discipline}`
          : filtre.niveau
            ? `n:${filtre.niveau}`
            : filtre.qualite
              ? 'q'
              : filtre.etat
                ? '-'
                : '';
    const choisir = (/** @type {string} */ k) => {
      const [t, v] = k.split(':');
      if (k === 'q')
        roue(
          B.qualites,
          [{ valeurs: QUALITES.map(q => ({ v: q, t: T.capacites.qualites[q] })), choix: filtre.qualite || QUALITES[0] }],
          ([q]) => mettre({ qualite: String(q) })
        );
      else
        mettre(
          k === 'sem'
            ? { semaine: true }
            : k === 'fav'
              ? { favori: true }
              : t === 'd'
                ? { discipline: v }
                : t === 'n'
                  ? { niveau: Number(v) }
                  : {}
        );
    };
    const case_ = (/** @type {string} */ k, /** @type {string} */ lib, /** @type {number} */ v) =>
      h(
        'button.etat-suivi',
        { class: k, 'aria-pressed': String(filtre.etat === k), on: { click: () => mettre({ etat: filtre.etat === k ? '' : k }) } },
        h('b', String(v)),
        lib
      );
    const part = (/** @type {number} */ v) => `width:${((v / Math.max(1, toutes.length)) * 100).toFixed(1)}%`;
    zone.replaceChildren(
      ...[
        barreFiltres({
          aria: B.filtrer,
          choix: [
            { k: '', lib: T.carnet.tout },
            ...[{ k: 'sem', lib: 'Cette semaine', n: nb({ semaine: true }) }],
            { k: 'fav', lib: `★ ${B.favoris}` },
            ...plus
          ],
          choisi,
          choisir
        }),
        h(
          'section.carte',
          { 'data-nom': 'mon-suivi' },
          h('h2', B.monSuivi, h('span.petit', B.nFiches(toutes.length))),
          h(
            'div.barre-suivi',
            { 'aria-hidden': 'true' },
            h('span.maitrise', { style: part(n('maitrise')) }),
            h('span.essaye', { style: part(n('essaye', 'reussi')) })
          ),
          h(
            'div.etats-suivi',
            case_('maitrise', B.maitrises, n('maitrise')),
            case_('essaye', B.essayes, n('essaye', 'reussi')),
            case_('decouvrir', B.aDecouvrir, n('decouvrir'))
          )
        ),
        ...(actif()
          ? [
              h(
                'div.ligne-titre-carte',
                h('span.petit', B.nFiches(l.length)),
                h(
                  'button.btn.petit-btn',
                  {
                    on: {
                      click: () => {
                        filtre = f0();
                        champ.value = '';
                        dessiner();
                      }
                    }
                  },
                  B.toutEffacer
                )
              ),
              l.length ? h('div.lignes', ...ranger(l).map(f => ligneFiche(f, racine, ici))) : h('p.aide', B.aucun)
            ]
          : [
              h(
                'section.carte',
                { 'data-nom': 'familles' },
                h('h2', B.lesFamilles),
                ...FAMILLES.map(fam => {
                  const m = toutes.filter(x => x.famille === fam).length;
                  return m
                    ? ligneSigne(SIGNE_FAMILLE[fam], B.familles[fam], B.nFiches(m), () => ecranFamille(racine, fam, ici), {
                        nom: `famille-${fam}`
                      })
                    : null;
                }),
                ligneSigne(
                  'M4 6l1.500 1.500L8 5M4 12l1.500 1.500L8 11M4 18l1.500 1.500L8 17M11 6h9M11 12h9M11 18h9',
                  B.routines,
                  B.nRoutines(ROUTINES.length),
                  () => ecranRoutines(racine, ici),
                  { nom: 'routines' }
                )
              )
            ])
      ].filter(x => x instanceof Node)
    );
  };
  const champ = /** @type {HTMLInputElement} */ (
    h('input.texte', {
      type: 'search',
      placeholder: B.chercher,
      value: filtre.texte,
      'aria-label': B.chercher,
      on: {
        input: () => {
          filtre = { ...filtre, texte: champ.value };
          dessiner();
        }
      }
    })
  );
  dessiner();
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-nom': 'bibliotheque', 'data-ecran': 'exercices' },
      h(
        'header.entete',
        h(
          'button.icone',
          {
            'aria-label': T.retour,
            on: {
              click: () => {
                if (o.qualite) filtre = f0();
                retour();
              }
            }
          },
          '‹'
        ),
        h('h1', B.titre),
        h('button.icone', { 'aria-label': B.plus, on: { click: () => ecrans.editeurFiche(racine, ici) } }, '+')
      ),
      h('div.contenu', champ, zone)
    )
  );
}
