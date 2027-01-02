// Forme et nuit dans le temps.

import { JOUR, minuit } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import { T } from '../../textes.js';
import { afficher, h } from '../commun/dom.js';
import { courbe } from '../commun/graphes.js';
import { mesJours, touteLaCarriere } from '../commun/mesdonnees.js';
import { barresMoyennes, calendrierBarres, moyenneDite } from './barresjour.js';
import { debutDeCycle } from './jourcommun.js';
import { optionsJour, panneauOptions } from './optionsjour.js';

const E = T.etat;

/** Les points d'une valeur de Mon jour depuis n jours. @param {string} k @param {number} jours */
export function pointsJour(k, jours) {
  const de = minuit(Date.now()) - (jours - 1) * JOUR;
  return mesJours()
    .map(j => ({ t: new Date(`${lire(j, 'date', '')}T12:00`).getTime(), v: Number(lire(j, k, 0)) }))
    .filter(p => p.v > 0 && p.t >= de && p.t <= Date.now() + JOUR)
    .sort((a, b) => a.t - b.t);
}

const periode = { i: 0 };

/**
 * État : la nuit, la forme et ce qu'on suit en plus.
 * @param {HTMLElement} racine
 * @param {() => void} retour
 */
export function ecranEtat(racine, retour) {
  const ici = () => ecranEtat(racine, retour);
  touteLaCarriere('[data-nom="etat"]', ici);
  const jours = [28, 98, 370][periode.i];
  const de = Date.now() - jours * JOUR;
  const opts = optionsJour();
  /**
   * @param {string} k
   * @param {string} titre
   * @param {string} classe
   * @param {[number, number]|null} bornes
   * @param {(v: number) => string} ec
   */
  const carte = (k, titre, classe, bornes, ec) => {
    const p = pointsJour(k, jours);
    const moy = p.length ? p.reduce((n, x) => n + x.v, 0) / p.length : 0;
    const v = p.map(x => x.v);
    return h(
      'section.carte',
      { class: p.length < 3 ? 'grise' : '' },
      h('div.ligne-titre-carte', h('b', titre), h('span.petit', p.length < 3 ? E.pasAssez : E.moyenne(ec(moy)))),
      p.length > 1 &&
        courbe(p, {
          min: bornes ? bornes[0] : Math.min(...v),
          max: bornes ? bornes[1] : Math.max(...v),
          de,
          a: Date.now(),
          classe,
          haut: 80,
          aria: `${titre} : ${E.notes(p.length)}`
        }),
      h('span.petit', [E.notes(p.length), p.length ? E.derniere(ec(v[v.length - 1])) : ''].filter(Boolean).join(' · '))
    );
  };
  // 1.16 (N36) : les mêmes barres que Corps ; sur 3 mois une par semaine, sur un an une par mois
  const barres = (/** @type {'forme'|'nuit'|'heures'} */ k, /** @type {string} */ titre) => {
    const p = pointsJour(k, jours);
    return h(
      'section.carte',
      { 'data-nom': `barres-${k}` },
      h('div.ligne-titre-carte', h('b', titre), h('span.petit', moyenneDite(k, p))),
      periode.i === 0 ? calendrierBarres(k, p, titre) : barresMoyennes(k, p, periode.i === 1 ? 'semaine' : 'mois', titre)
    );
  };
  const dec = (/** @type {string} */ u) => (/** @type {number} */ v) => `${String(Math.round(v * 10) / 10).replace('.', ',')}${u}`;
  const cycle = opts.includes('cycle') ? debutDeCycle() : 0;
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-nom': 'etat', 'data-ecran': `etat|${periode.i}` },
      h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('div.titres', h('h1', E.titre))),
      h(
        'div.contenu',
        h(
          'div.segments',
          { role: 'group', 'aria-label': E.titre },
          ...E.semaines.map((l, i) =>
            h(
              'button',
              {
                'aria-pressed': String(periode.i === i),
                on: {
                  click: () => {
                    periode.i = i;
                    ici();
                  }
                }
              },
              l
            )
          )
        ),
        barres('forme', E.forme),
        barres('nuit', E.nuitQualite),
        pointsJour('heures', jours).length > 0 && barres('heures', E.nuitHeures),
        opts.includes('fc') && carte('fc', T.jour.opts.fc[0], 'tests', null, dec(' bpm')),
        opts.includes('poids') && carte('poids', T.jour.opts.poids[0], 'tests', null, dec(' kg')),
        opts.includes('motivation') && carte('motivation', T.jour.opts.motivation[0], 'forme', [1, 5], dec(' / 5')),
        opts.includes('stress') && carte('stress', T.jour.opts.stress[0], 'nuit', [1, 5], dec(' / 5')),
        cycle > 0 && h('section.carte', h('h2', E.cycle), h('span', E.jourDuCycle(cycle))),
        h(
          'div.lignes',
          h(
            'button.ligne',
            { 'data-nom': 'options-jour', on: { click: () => panneauOptions(ici) } },
            h('span.lib', E.options, h('span.petit', E.optionsAide)),
            h('span.fleche', { 'aria-hidden': 'true' }, '›')
          )
        )
      )
    )
  );
}
