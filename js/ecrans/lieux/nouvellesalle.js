// Ajouter une salle : son nom, ce qu'on y trouve, et comment ses cotes sont écrites, avec un exemple (1.17, R91).

import { estCommune, niveauxDuModele } from '../../noyau/echelles.js';
import { ajouter } from '../../session.js';
import { T } from '../../textes.js';
import { afficher, h } from '../commun/dom.js';
import { ecrans } from '../registre.js';
import { modelesDe } from './cotessalle.js';
import { ligneInclinaison } from './modifiersalle.js';
import { nomPris } from './sallecommun.js';

/** @typedef {import('../../noyau/echelles.js').Discipline} Discipline */
/** @typedef {import('../../noyau/echelles.js').Niveau} Niveau */

const S = T.salles;

/**
 * @param {HTMLElement} racine
 * @param {() => void} retour
 */
export function nouvelleSalle(racine, retour) {
  /** @type {{disciplines: Discipline[], modele: Record<Discipline, import('../../noyau/echelles.js').Modele>, pan: boolean}} */
  const etat = { disciplines: ['bloc'], modele: { bloc: 'niveaux', voie: 'francaise' }, pan: false };
  let insiste = '';
  const err = h('p.erreur', { role: 'alert' });
  const champNom = /** @type {HTMLInputElement} */ (h('input', { type: 'text', maxlength: 40, autocomplete: 'off' }));
  const zone = h('div.zone-parties', { 'data-nom': 'cotes-nouvelle' });

  /** Les cotes de chaque discipline, et un exemple de ce que le choix veut dire. */
  const dessiner = () =>
    zone.replaceChildren(
      .../** @type {Discipline[]} */ (['bloc', 'voie'])
        .filter(d => etat.disciplines.includes(d))
        .map(d => {
          const l = niveauxDuModele(etat.modele[d], d),
            milieu = l[Math.floor(l.length / 2)];
          return h(
            'section.carte',
            h('h2', S.cotesDe(d)),
            h(
              'div.boites',
              { role: 'group', 'aria-label': S.cotesDe(d), style: 'grid-template-columns:repeat(3,1fr)' },
              ...modelesDe(d).map(k =>
                h(
                  'button.boite',
                  {
                    'aria-pressed': String(etat.modele[d] === k),
                    on: {
                      click: () => {
                        etat.modele[d] = k;
                        dessiner();
                      }
                    }
                  },
                  S.modeleCourt[k]
                )
              )
            ),
            h('p.petit', { style: 'margin:0' }, estCommune(l) ? S.exempleModele('', '') : S.exempleModele(milieu.n, milieu.eq))
          );
        })
    );
  /** @param {Discipline} d @param {string} lib */
  const ligne = (d, lib) =>
    h(
      'button.ligne',
      {
        role: 'switch',
        'data-nom': `trouve-${d}`,
        'aria-checked': String(etat.disciplines.includes(d)),
        on: {
          click: (/** @type {Event} */ e) => {
            if (!etat.disciplines.includes(d)) etat.disciplines.push(d);
            else if (etat.disciplines.length > 1) etat.disciplines = etat.disciplines.filter(x => x !== d);
            /** @type {HTMLElement} */ (e.currentTarget).setAttribute('aria-checked', String(etat.disciplines.includes(d)));
            dessiner();
          }
        }
      },
      h('span.lib', lib),
      h('span.interrupteur', { 'aria-hidden': 'true' })
    );
  const creer = async () => {
    const nom = champNom.value.trim();
    if (!nom) {
      err.textContent = S.nomManquant;
      champNom.focus();
      return;
    }
    if (nomPris(nom) && insiste !== nom) {
      insiste = nom; // B60 : on prévient une fois, l'athlète décide
      err.textContent = S.nomDeja;
      return;
    }
    /** @type {Record<string, Niveau[]>} */
    const echelles = {},
      disciplines = /** @type {Discipline[]} */ (['bloc', 'voie']).filter(d => etat.disciplines.includes(d));
    for (const d of disciplines) echelles[d] = niveauxDuModele(etat.modele[d], d);
    const s = await ajouter('salle', { nom, disciplines, echelles, ...(etat.pan ? { pan: true } : {}) });
    ecrans.ficheSalle(racine, s.id, retour);
  };

  dessiner();
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-ecran': 'nouvelle-salle' },
      h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('h1', S.nouvelle)),
      h(
        'div.contenu',
        h('label.champ', S.nom, champNom),
        err,
        h(
          'section.carte',
          h('h2', S.quoiDedans),
          h('div.lignes', ligne('bloc', S.desBlocs), ligne('voie', S.desVoies)),
          ligneInclinaison(etat)
        ),
        zone,
        h('p.petit', { style: 'margin:0' }, S.secteursApres)
      ),
      h('div.bas', h('button.btn.principal', { on: { click: creer } }, S.creer))
    )
  );
  champNom.focus();
}
