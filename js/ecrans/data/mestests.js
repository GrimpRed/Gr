// Progrès › « Mes tests » : les trois derniers faits, toutes mes mesures, et refaire mes tests.

import { ecrire, valeurs } from '../../noyau/capacites.js';
import { date } from '../../noyau/dates.js';
import { T } from '../../textes.js';
import { h, ligneSigne, picto, PICTOS } from '../commun/dom.js';
import { courbe } from '../commun/graphes.js';
import { mesMesures, mesTests } from '../commun/mesdonnees.js';
import { ecrans } from '../registre.js';
import { avantTests } from './journeetests.js';

/** @typedef {import('./data.js').Nav} Nav */

const D = T.data;

/**
 * Tout relire, puis refaire (1.12) : mesurer ne se confond plus avec lire.
 * @param {HTMLElement} racine
 * @param {Nav} nav
 * @param {boolean} aMesures
 */
const gestes = (racine, nav, aMesures) =>
  h(
    'div.gestes-tests',
    aMesures &&
      ligneSigne(PICTOS.progres, D.toutesMesures, D.toutesMesuresAide, () => ecrans.ecranCapacites(racine, nav.revenir, nav.ouvrirSeance), {
        nom: 'voir-capacites'
      }),
    h(
      'button.btn.principal',
      { 'data-nom': 'faire-tests', on: { click: () => avantTests(nav.revenir, nav.ouvrirSeance) } },
      picto(PICTOS.lancer, { taille: 16, plein: true, trait: 1.5 }),
      aMesures ? D.refaireTests : D.faireTests
    )
  );

/** « Mes tests » : les trois derniers faits. @param {HTMLElement} racine @param {Nav} nav */
export function carteMesTests(racine, nav) {
  const mesures = mesMesures(),
    l = mesTests()
      .map(t => ({ t, vs: valeurs(t.nom, mesures) }))
      .filter(y => y.vs.length && y.t.cle !== 'fc')
      .sort((a, b) => b.vs[b.vs.length - 1].date - a.vs[a.vs.length - 1].date)
      .slice(0, 3);
  if (!l.length)
    return h('section.carte', { 'data-nom': 'mes-tests' }, h('h2', D.mesTests), h('span', D.testsVide), gestes(racine, nav, false));
  const der = l[0].vs[l[0].vs.length - 1].date;
  return h(
    'section.carte',
    { 'data-nom': 'mes-tests' },
    h('h2', D.mesTests, h('span.petit', date(der, { day: 'numeric', month: 'long' }))),
    h(
      'div.tuiles-tests',
      ...l.map(({ t, vs }) => {
        const v = vs.map(y => y.v);
        return h(
          'button.tuile-test',
          { on: { click: () => ecrans.ficheTest(racine, t.cle, nav.revenir) } },
          h('b.nom', t.nom),
          vs.length > 1
            ? courbe(
                vs.map(y => ({ t: y.date, v: y.v })),
                { min: Math.min(...v), max: Math.max(...v), classe: 'tests', haut: 60, aria: t.nom }
              )
            : h('span.sans-courbe'),
          h('b.v', ecrire(v[v.length - 1], t.unite)),
          h('span.petit', vs.length > 1 ? T.capacites.avant(ecrire(v[v.length - 2], t.unite)) : D.premiereFois)
        );
      })
    ),
    gestes(racine, nav, true)
  );
}
