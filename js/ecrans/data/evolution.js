// Progrès, « En ce moment » : mon niveau, ce qui a changé, ma régularité, ce qu'il y a à travailler, mes projets, mes tests.

import { ecrire, valeurs } from '../../noyau/capacites.js';
import { date, JOUR } from '../../noyau/dates.js';
import { COMMUNE, INCLINAISONS } from '../../noyau/echelles.js';
import * as EV from '../../noyau/evolution.js';
import * as N from '../../noyau/stats.js';
import { T } from '../../textes.js';
import { classeAct } from '../commun/activite.js';
import { h, ligneSigne, PICTOS } from '../commun/dom.js';
import { petiteListe } from '../commun/filtres.js';
import { affiche, mesActivites, mesMesures, mesPrevues, mesTests, nomAct } from '../commun/mesdonnees.js';
import { ecrans } from '../registre.js';
import { analyse, maRegle, un } from './analyse.js';
import { carteMesProjets } from './mesprojets.js';
import { carteMesTests } from './mestests.js';
import { cartePaliers } from './parcote.js';
import { carteMonNiveau, connues, principale, series, serieVue } from './niveau.js';
import { phraseRegle } from './regleniveau.js';
import { carteTravailler } from './travailler.js';

/** @typedef {import('./data.js').Nav} Nav */

const D = T.data;
const S = T.stats;

/** La page de Progrès et les choix, gardés tant que l'app tourne. */
export const etat = {
  vue: 'evolution',
  change: /** @type {import('../../noyau/stats.js').Raccourci} */ ('3m')
};

/** @param {HTMLElement} racine @param {Nav} nav @returns {Array<Node|false|null>} */
export function pageEvolution(racine, nav) {
  const x = analyse(),
    connus = connues(x);
  return [
    connus.length ? carteMonNiveau(racine, x, nav.revenir) : premierNiveau(x, series(x)),
    connus.length > 0 && cartePaliers(x, serieVue(connus), nav.revenir),
    ceQuiAChange(x, connus, nav.revenir),
    maRegularite(x),
    carteTravailler(racine, x, connus, nav.revenir),
    carteMesProjets(racine, nav.revenir),
    carteMesTests(racine, nav),
    affiche('stats') &&
      h(
        'section.carte',
        { 'data-nom': 'savoir-plus' },
        h('h2', D.savoirPlus),
        ligneSigne(PICTOS.progres, D.toutesStats, D.toutesStatsAide, () => ecrans.ecranStats(racine, nav.revenir), { nom: 'carte-stats' })
      )
  ];
}

/**
 * Le niveau n'est pas encore connu (Y4) : ce qu'il manque pour l'afficher.
 * @param {ReturnType<typeof analyse>} x
 * @param {ReturnType<typeof series>} l
 */
function premierNiveau(x, l) {
  const k = l[0] ?? { d: /** @type {'bloc'} */ ('bloc'), lieu: /** @type {'salle'} */ ('salle'), lib: S.bloc, classe: 'bloc' },
    r = maRegle(k.d);
  const e = N.etatNiveau(x.chrono(k.d, k.lieu), Date.now() - 90 * JOUR, Date.now(), 8),
    n = e.manque?.n ?? 0;
  return h(
    'section.carte',
    { 'data-nom': 'premier-niveau' },
    h('h2', D.niveauEn(k.lib.toLowerCase())),
    h('b', D.encore(r.n - n, k.d === 'voie')),
    h('span.barre-obj.epaisse', { 'aria-hidden': 'true' }, h('span', { class: k.classe, style: `width:${Math.round((n / r.n) * 100)}%` })),
    h('span', D.encoreAide(n, r.n, k.d === 'voie'))
  );
}

/**
 * « Ce qui a changé » : du mieux au moins bien, en gris ce qui n'est ni l'un ni l'autre.
 * @param {ReturnType<typeof analyse>} x
 * @param {ReturnType<typeof series>} connus
 * @param {() => void} ici
 */
function ceQuiAChange(x, connus, ici) {
  if (!x.faits.length) return null;
  const { de, a } = N.periodeDe(etat.change, x.faits[0].t),
    mesures = mesMesures(),
    nomI = (/** @type {string} */ k) => INCLINAISONS[/** @type {'dalle'} */ (k)]?.nom.toLowerCase() ?? k;
  const salle = connus.filter(k => k.lieu === 'salle'),
    p = principale(x, de, a);
  const l = [
    ...connus
      .map(k => ({ k, c: EV.changeNiveau(x.chrono(k.d, k.lieu), de, a) }))
      .filter(y => y.c)
      .map(({ k, c }) => ({
        .../** @type {EV.Changement} */ (c),
        titre: D.niveauEn(k.lib.toLowerCase()),
        sous: phraseRegle(maRegle(k.d, k.lieu), k.d === 'voie'),
        v: (/** @type {number} */ r) => COMMUNE[k.d][r]
      })),
    ...EV.changePratique(x.faits, N.essaisDe(x.notes, p, 'salle'), x.chrono(p, 'salle'), de, a).map(c => ({
      ...c,
      titre: c.code === 'seances' ? D.seancesSemaine : D.reussiteEn(nomI(c.quoi)),
      sous: c.code === 'seances' ? '' : p === 'voie' ? D.enVoie : D.enBloc,
      v: (/** @type {number} */ v) => (c.code === 'seances' ? un(v).padEnd(3, ' ').trim() : `${v}\u00A0%`)
    })),
    ...EV.changeTests(
      mesTests().map(t => ({ nom: t.nom, unite: t.unite, sens: t.sens, vs: valeurs(t.nom, mesures) })),
      de,
      a
    )
      .slice(0, 3)
      .map(c => ({
        ...c,
        titre: c.quoi,
        sous: D.testDu(date(c.t, { day: 'numeric', month: 'long' })),
        v: (/** @type {number} */ v) => ecrire(v, c.unite ?? '')
      })),
    ...salle
      .map(k => EV.changeReussites(N.essaisDe(x.notes, k.d, 'salle'), x.faits, de, a, k.d))
      .filter(c => c !== null)
      .map(c => ({ .../** @type {EV.Changement} */ (c), titre: c?.quoi === 'voie' ? D.voiesMois : D.blocsMois, sous: '', v: String }))
  ];
  l.sort((m, n) => n.sens - m.sens);
  const mots = { 1: ['▲', 'mieux', D.mieux], 0: ['▼', 'neutre', D.moins], '-1': ['▼', 'moins', D.moinsBien] };
  return h(
    'section.carte.deuxieme',
    { 'data-nom': 'change' },
    h(
      'div.ligne-titre-carte',
      h('b', D.change),
      petiteListe(
        'periode-change',
        D.changeAria,
        /** @type {const} */ (['4s', '3m', '1a']).map(k => ({ k, lib: D.periodes[k] })),
        etat.change,
        k => {
          etat.change = /** @type {'3m'} */ (k);
          ici();
        }
      )
    ),
    l.length
      ? h(
          'div.lignes-diff',
          ...l.map(c => {
            const [f, cl, dit] = mots[/** @type {'1'} */ (String(c.sens))];
            return h(
              'div.ligne-diff',
              { 'data-change': c.code },
              h('span.fleche-diff', { class: cl, role: 'img', 'aria-label': dit }, f),
              h('span.lib', h('b', c.titre), c.sous && h('span.petit', c.sous)),
              h('span.de-a', h('span', c.v(c.avant)), h('span', { 'aria-label': D.puis }, '→'), h('b', c.v(c.apres)))
            );
          })
        )
      : h('p.phrase-stat', N.avant(x.faits, de, a) ? D.rienChange : D.pasAvant)
  );
}

const SEMAINES = 12;

/** « Ma régularité » : un carré par séance, par semaine. @param {ReturnType<typeof analyse>} x */
function maRegularite(x) {
  const auj = Date.now(),
    s = EV.semainesDeSeances(x.faits, SEMAINES, auj),
    total = s.reduce((n, y) => n + y.actes.length, 0);
  if (!x.faits.length) return h('section.carte', { 'data-nom': 'regularite' }, h('h2', D.regularite), h('span', D.regulariteVide));
  const debut = s[0].de,
    ordre = [...mesActivites().map(a => a.cle), 'tests', 'competition'],
    presentes = ordre.filter(q => s.some(y => y.actes.includes(q)));
  const peu = s.length < 6,
    r = N.respect(mesPrevues(), x.faits, debut, auj),
    suite = EV.plusLongueSuite(s);
  return h(
    'section.carte',
    { 'data-nom': 'regularite' },
    h('h2', D.regularite, h('span.petit', S.semaines(s.length))),
    peu
      ? h('b', D.dontCetteSemaine(total, s[s.length - 1].actes.length))
      : h(
          'div.carres-semaines',
          { role: 'img', 'aria-label': s.map(y => `${date(y.de, { day: 'numeric', month: 'short' })} : ${y.actes.length}`).join(' ; ') },
          ...s.map(y =>
            h('span.col-carres', ...ordre.flatMap(q => y.actes.filter(z => z === q)).map(q => h('span', { class: classeAct(q) })))
          )
        ),
    !peu &&
      h('div.axe-stat', { 'aria-hidden': 'true' }, h('span', date(debut, { day: 'numeric', month: 'short' })), h('span', D.cetteSemaine)),
    !peu && h('div.legende-stat', ...presentes.map(q => h('span', h('span.carre', { class: classeAct(q) }), nomAct(q)))),
    peu
      ? h('span', D.bonDebut)
      : h(
          'b.phrase-forte',
          [r.total ? D.surPrevues(total, r.faites, r.total) : D.nSeances(total), suite >= 2 ? D.suite(suite) : ''].filter(Boolean).join(' ')
        )
  );
}
