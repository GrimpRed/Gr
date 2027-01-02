// Les cotes d'une salle : le nom des niveaux et leur équivalence. Ce qui change suit dans les blocs et les essais (1.17, B55).

import { COMMUNE, estCommune, MODELES, niveauxDuModele } from '../../noyau/echelles.js';
import { aReecrire, changements, defaut } from '../../noyau/cotessalle.js';
import { lire } from '../../noyau/modele.js';
import { changer, ensemble } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { afficher, h, message, panneau } from '../commun/dom.js';
import { disciplinesDe, echelleDe } from './sallecommun.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('../../noyau/echelles.js').Discipline} Discipline */
/** @typedef {import('../../noyau/cotessalle.js').Ligne} Ligne */
/** @typedef {import('../../noyau/cotessalle.js').Changement} Changement */

const S = T.salles;

/** « 1 à 9 », « Fontainebleau », « Française ». @param {Element} salle @param {Discipline} d */
export function echelleEnMots(salle, d) {
  const e = echelleDe(salle, d);
  return estCommune(e) ? (d === 'bloc' ? 'Fontainebleau' : 'Française') : `${e[0]?.n ?? ''} à ${e[e.length - 1]?.n ?? ''}`;
}

/** Les modèles d'une discipline. @param {Discipline} d */
export const modelesDe = d =>
  /** @type {Array<import('../../noyau/echelles.js').Modele>} */ (
    Object.entries(MODELES)
      .filter(([, m]) => /** @type {readonly string[]} */ (m.disciplines).includes(d))
      .map(([k]) => k)
  );

/** Ce que l'écran regarde : les blocs de la salle et tous les passages, de toutes les années. @param {string} salle */
const matiere = salle => ({ salle, blocs: coffre.liste('bloc'), passages: coffre.liste('passage') });

/**
 * @param {HTMLElement} racine
 * @param {string} id
 * @param {() => void} retour
 * @param {Discipline} [voulue]
 */
export function ecranCotes(racine, id, retour, voulue) {
  const salle = /** @type {Element} */ (coffre.trouver(id)),
    ds = disciplinesDe(salle),
    d = voulue && ds.includes(voulue) ? voulue : ds[0],
    avant = echelleDe(salle, d);
  /** @type {Ligne[]} */
  let niveaux = avant.map(x => ({ ...x, avant: x.n }));
  const err = h('p.erreur', { role: 'alert' }),
    zone = h('div', { 'data-nom': 'ce-qui-change', role: 'status', hidden: true });
  const propres = () => niveaux.map(x => ({ ...x, n: x.n.trim() })).filter(x => x.n);

  /** Ce qui changera, dit pendant qu'on écrit. */
  const dire = () => {
    const l = changements(avant, propres(), d, matiere(id));
    zone.hidden = !l.length;
    zone.replaceChildren(
      l.length
        ? h(
            'section.carte.ce-qui-change',
            ...l
              .slice(0, 3)
              .map(c => h('span', h('b', S.devient(c.de, c.vers, c.eqDe, c.eqVers)), ` · ${S.suivent(c.blocs, c.essais, d)}`)),
            l.length > 3 && h('span', S.autresCotes(l.length - 3)),
            h('span', l.every(c => c.eqDe === c.eqVers) ? S.niveauInchange : S.niveauPeutChanger)
          )
        : ''
    );
  };

  const ecrire = async () => {
    const apres = propres(),
      echelles = { ...lire(salle, 'echelles', {}) },
      l = aReecrire(avant, apres, d, matiere(id));
    await ensemble(async () => {
      await changer(salle, { echelles: { ...echelles, [d]: apres.map(({ n, eq }) => ({ n, eq })) } });
      for (const x of l) await changer(x.e, { [x.champ]: x.vers });
    });
    retour();
    message(S.cotesChangees, {
      annuler: async () => {
        await ensemble(async () => {
          await changer(salle, { echelles });
          for (const x of l) await changer(x.e, { [x.champ]: x.de });
        });
        retour();
      }
    });
  };

  const enregistrer = async () => {
    const mal = defaut(propres());
    if (mal) {
      err.textContent = mal === 'double' ? S.niveauDouble : S.niveauAucun;
      return;
    }
    await coffre.toutOuvrir(); // les essais des autres années suivent aussi
    const l = changements(avant, propres(), d, matiere(id));
    // un simple nom qui change se dit déjà sur la page ; une difficulté qui change, ou un nouveau modèle, se confirme
    if (l.every(c => c.eqDe === c.eqVers) && niveaux.some(x => x.avant !== undefined)) await ecrire();
    else if (!l.length) await ecrire();
    else confirmer(l);
  };

  const confirmer = (/** @type {Changement[]} */ l) =>
    panneau(S.changerCotes, fermer => [
      h('p', { style: 'margin:0' }, l.every(c => c.eqDe === c.eqVers) ? S.niveauInchange : S.niveauPeutChanger),
      h(
        'div.lignes.lignes-cotes',
        { 'data-nom': 'correspondance' },
        ...l.map(c =>
          h(
            'div.ligne',
            { class: c.eqDe === c.eqVers ? '' : 'change' },
            h('b', c.de, c.eqDe !== c.de && h('span.petit', ` ≈ ${c.eqDe}`)),
            h('span.petit', S.devientMot),
            h('b', c.vers, c.eqVers !== c.vers && h('span.petit', ` ≈ ${c.eqVers}`))
          )
        )
      ),
      h(
        'button.btn.principal',
        {
          'data-nom': 'changer-cotes',
          on: {
            click: async () => {
              fermer();
              await ecrire();
            }
          }
        },
        S.changerCotes
      ),
      h('button.btn', { on: { click: () => fermer() } }, S.garderCotes(echelleEnMots(salle, d)))
    ]);

  const liste = h('div.liste-niveaux');
  const dessiner = () => {
    liste.replaceChildren(
      ...niveaux.map((x, i) => {
        const n =
          x.avant === undefined
            ? 0
            : coffre
                .liste('bloc')
                .filter(b => lire(b, 'salle', '') === id && lire(b, 'discipline', 'bloc') === d && lire(b, 'niveau', '') === x.avant)
                .length;
        return h(
          'div.niveau-ligne',
          h('input.nom-niveau', {
            type: 'text',
            value: x.n,
            maxlength: 10,
            'aria-label': S.niveauN(i + 1),
            on: {
              input: (/** @type {Event} */ e) => {
                x.n = /** @type {HTMLInputElement} */ (e.target).value;
                dire();
              }
            }
          }),
          h('span', { style: 'color:var(--gris)' }, '≈'),
          h(
            'select.choix-liste',
            {
              'aria-label': S.equivalenceDe(x.n),
              on: {
                change: (/** @type {Event} */ e) => {
                  x.eq = /** @type {HTMLSelectElement} */ (e.target).value;
                  dire();
                }
              }
            },
            ...COMMUNE[d].map(c => h('option', { value: c, selected: c === x.eq }, c))
          ),
          h('span.petit.nb-blocs', n ? S.nbBlocs(n, d === 'voie') : ''),
          h(
            'button.btn.petit-btn',
            {
              'aria-label': S.retirerNiveau(x.n),
              on: {
                click: () => {
                  niveaux.splice(i, 1);
                  dessiner();
                  dire();
                }
              }
            },
            '✕'
          )
        );
      })
    );
  };
  const choisirModele = () =>
    panneau(S.partirModele, fermer => [
      h(
        'div.lignes',
        ...modelesDe(d).map(k =>
          h(
            'button.ligne',
            {
              on: {
                click: () => {
                  fermer();
                  niveaux = niveauxDuModele(k, d);
                  dessiner();
                  dire();
                }
              }
            },
            h('span.lib', MODELES[k].nom, h('span.petit', S.modeleExemple[k])),
            h('span.fleche', { 'aria-hidden': 'true' }, '›')
          )
        )
      )
    ]);
  dessiner();
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-ecran': `cotes:${id}:${d}` },
      h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('h1', S.cotes)),
      h(
        'div.contenu',
        ds.length > 1 && choixDiscipline(ds, d, x => ecranCotes(racine, id, retour, x)),
        h(
          'section.carte',
          h('h2', S.nomNiveaux),
          h('p.petit', { style: 'margin:0' }, S.echelleAide(d === 'bloc' ? 'Fontainebleau' : 'française')),
          liste
        ),
        zone,
        h(
          'button.btn',
          {
            on: {
              click: () => {
                niveaux.push({ n: '', eq: niveaux.at(-1)?.eq ?? COMMUNE[d][0] });
                dessiner();
                /** @type {HTMLInputElement|null} */ (liste.querySelector('.niveau-ligne:last-child input'))?.focus();
              }
            }
          },
          S.plusNiveau
        ),
        h('button.btn', { 'data-nom': 'autre-modele', on: { click: choisirModele } }, S.partirModele),
        err
      ),
      h('div.bas', h('button.btn.principal', { on: { click: enregistrer } }, T.enregistrer))
    )
  );
}

/** Blocs · Voies, en tête d'une page qui règle l'un ou l'autre. @param {Discipline[]} ds @param {Discipline} d @param {(d: Discipline) => void} f */
export const choixDiscipline = (ds, d, f) =>
  h(
    'div.segments',
    { role: 'group', 'aria-label': S.disciplines },
    ...ds.map(x => h('button', { 'aria-pressed': String(x === d), on: { click: () => f(x) } }, x === 'bloc' ? S.blocsTitre : S.voiesTitre))
  );
