// Les cartes des stats : chiffres, semaines, plan, grimpe.

import { hm } from '../../noyau/calculs.js';
import { date, jm, jma, JOUR, minuit, moisAnnee, premierDuMois } from '../../noyau/dates.js';
import { COMMUNE, INCLINAISONS } from '../../noyau/echelles.js';
import { lire } from '../../noyau/modele.js';
import * as N from '../../noyau/stats.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { classeAct, pastilleMot } from '../commun/activite.js';
import { h } from '../commun/dom.js';
import { mesActivites, mesPrevues, mesReussites, nomAct } from '../commun/mesdonnees.js';
import { limitesDuMoment } from '../plan/conseils.js';
import { info, un } from './analyse.js';

/** @typedef {import('./stats.js').Quoi} Quoi */

const S = T.stats;

/** L'ordre des couleurs dans une barre : celui de Mes activités (1.4.1), puis tests et compétitions. */
const ordre = () => [...mesActivites().map(a => a.cle), 'tests', 'competition'];

/** Ce qu'on regarde, gardé tant que l'app tourne. */
export const etat = {
  sorte: /** @type {import('../../noyau/stats.js').Raccourci|'choisir'} */ ('3m'),
  choix: /** @type {{de: number, a: number, nom: string}|null} */ (null),
  mesure: /** @type {'temps'|'charge'} */ ('temps'),
  quoi: /** @type {Quoi|''} */ (''),
  dehors: /** @type {'voie'|'bloc'} */ ('voie'),
  barre: -1
};

/** « 28 sept. – 24 déc. 2026 ». @param {number} de @param {number} a fin exclue */
export const dates = (de, a) => {
  const f = a - 1;
  return S.dates(new Date(de).getFullYear() === new Date(f).getFullYear() ? jm(de) : jma(de), jma(f));
};

/** 1290 → « 1 290 ». @param {number} v */
const milliers = v => String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, '\u00A0');

const tete = (/** @type {string} */ titre, /** @type {Node|null|false} */ mot, /** @type {Array<string|false|null>} */ aide) =>
  h('div.tete-stat', h('b', titre), mot, info(titre, aide));

const mot = (/** @type {string} */ texte, classe = '') => h('span.mot', { class: classe }, texte);

// ---- Les 4 chiffres ----
/**
 * @param {ReturnType<typeof import('./analyse.js').analyse>} x
 * @param {number} de
 * @param {number} a
 * @param {Quoi} quoi
 */
export function cartesChiffres(x, de, a, quoi) {
  const l = x.notes.filter(n => !n.comp && (quoi === 'falaise' ? n.falaise : !n.falaise && n.d === quoi));
  const c = N.chiffres(x.faits, l, de, a),
    p = N.avant(x.faits, de, a),
    av = p && etat.sorte !== 'tout' ? N.chiffres(x.faits, l, p.de, p.a) : null;
  /**
   * @param {string} nom
   * @param {string} v
   * @param {string} lib
   * @param {string|false|null} delta
   * @param {boolean} [gris]
   * @param {boolean} [mieux]
   */
  const tuile = (nom, v, lib, delta, gris, mieux) =>
    h(
      'div.tuile-chiffre',
      { 'data-chiffre': nom, class: gris ? 'grise' : '' },
      h('b', v),
      h('span', lib),
      delta ? h('span.delta', { class: mieux ? 'mieux' : '' }, mieux ? '▲ ' : '', delta) : null
    );
  const reussite = c.essais >= 10,
    dR = av && av.essais >= 10 && reussite ? Math.round(c.reussite * 100) - Math.round(av.reussite * 100) : null;
  const pct = av && av.charge ? Math.round((c.charge / av.charge - 1) * 100) : null,
    estimee = c.estimees > 1 / 3;
  return [
    h(
      'div.tuiles-chiffres',
      { 'data-nom': 'chiffres' },
      tuile(
        'seances',
        un(c.parSemaine),
        S.seancesSem(un(c.parSemaine)),
        av && (un(av.parSemaine) === un(c.parSemaine) ? S.pareil : S.dhabitude(un(av.parSemaine)))
      ),
      tuile('temps', hm(c.temps), S.tempsSem, av && (hm(av.temps) === hm(c.temps) ? S.pareil : S.dhabitude(hm(av.temps)))),
      tuile(
        'reussite',
        c.essais ? `${Math.round(c.reussite * 100)}\u00A0%` : '—',
        S.reussite[quoi],
        !reussite ? S.peu : dR === null ? null : dR ? S.pointsDePlus(dR) : S.pareil,
        !reussite,
        Boolean(dR && dR > 0)
      ),
      tuile(
        'charge',
        pct === null ? milliers(c.charge) : pct ? `${pct > 0 ? '+' : '−'}\u00A0${Math.abs(pct)}\u00A0%` : '=',
        pct === null ? S.chargeSem : S.chargeMot,
        estimee ? S.estimee : pct === null ? null : Math.abs(pct) < 10 ? S.pareil : S.plusQue(pct),
        estimee
      )
    ),
    etat.sorte !== 'tout' &&
      h('p.petit', { style: 'margin:0', 'data-nom': 'compare' }, av ? `${S.compare[etat.sorte]} ${S.chargeDit}` : S.sansAvant)
  ];
}

// ---- Mes semaines ----
/**
 * @param {ReturnType<typeof import('./analyse.js').analyse>} x
 * @param {number} de
 * @param {number} a
 * @param {() => void} ici
 */
export function carteSemaines(x, de, a, ici) {
  const { pas, barres } = N.barres(x.faits, de, a);
  const k = etat.mesure;
  const total = (/** @type {typeof barres[number]} */ b) => Object.values(b[k]).reduce((s, v) => s + v, 0);
  const max = Math.max(1, ...barres.map(total));
  // la moyenne laisse de côté la barre en cours, qui n'est pas finie (B5)
  const finies = barres.length > 1 && (barres.at(-1)?.a ?? 0) > a ? barres.slice(0, -1) : barres;
  const moyenne = finies.reduce((s, b) => s + total(b), 0) / Math.max(1, finies.length);
  const ORDRE = ordre(),
    presentes = ORDRE.filter(q => barres.some(b => b.temps[q] !== undefined));
  const lim = limitesDuMoment(),
    r = N.regularite(x.faits, de, a, lim),
    estimees = N.entre(x.faits, de, a).filter(y => !y.hors);
  const quand = (/** @type {typeof barres[number]} */ b) =>
    pas === 'semaine' ? dates(b.de, b.a) : premierDuMois(pas === 'mois' ? moisAnnee(b.de) : date(b.de, { year: 'numeric' }));
  const detail = h('p.petit.detail-barre', { role: 'status' });
  const montrer = () => {
    const b = barres[etat.barre];
    detail.textContent = b
      ? S.detail(
          quand(b),
          b.n,
          hm(Object.values(b.temps).reduce((s, v) => s + v, 0)),
          milliers(Object.values(b.charge).reduce((s, v) => s + v, 0))
        )
      : S.toucheBarre;
    graphe.querySelectorAll('.col-stat').forEach((e, i) => e.classList.toggle('choisie', i === etat.barre));
  };
  const graphe = h(
    'button.graphe-semaines',
    {
      'aria-label': S.barreAria,
      on: {
        click: (/** @type {MouseEvent} */ e) => {
          const g = graphe.getBoundingClientRect();
          etat.barre =
            e.detail === 0
              ? (etat.barre + 1) % barres.length
              : Math.max(0, Math.min(barres.length - 1, Math.floor(((e.clientX - g.left) / g.width) * barres.length)));
          montrer();
        }
      }
    },
    h('span.moyenne-stat', { style: `bottom:${Math.min(100, (moyenne / max) * 100).toFixed(1)}%` }),
    ...barres.map(b =>
      h(
        'span.col-stat',
        total(b)
          ? h(
              'span.pile-stat',
              { style: `height:${Math.max(3, (total(b) / max) * 100).toFixed(1)}%` },
              ...ORDRE.filter(q => b[k][q])
                .reverse()
                .map(q => h('span', { class: classeAct(q), style: `flex-grow:${b[k][q]}` }))
            )
          : h('span.pile-stat.rien')
      )
    )
  );
  montrer();
  const milieu = barres[Math.floor(barres.length / 2)];
  const axe = (/** @type {typeof barres[number]} */ b) =>
    pas === 'semaine' ? jm(b.de) : date(b.de, pas === 'mois' ? { month: 'short', year: '2-digit' } : { year: 'numeric' });
  return h(
    'section.carte',
    { 'data-nom': 'semaines' },
    tete(
      pas === 'semaine' ? S.mesSemaines : pas === 'mois' ? S.mesMois : S.mesAnnees,
      (r.collees > 0 || r.chargees > 0) && r.recente && pastilleMot('surveiller'),
      [...S.semainesAide.slice(0, 3), S.repere(lim.habitude), S.estimees(estimees.filter(y => y.estimee).length, estimees.length)]
    ),
    h(
      'div.segments',
      { role: 'group', 'aria-label': S.mesSemaines },
      .../** @type {const} */ (['temps', 'charge']).map(q =>
        h(
          'button',
          {
            'aria-pressed': String(k === q),
            on: {
              click: () => {
                etat.mesure = q;
                ici();
              }
            }
          },
          S[q]
        )
      )
    ),
    graphe,
    h(
      'div.axe-stat',
      { 'aria-hidden': 'true' },
      h('span', axe(barres[0])),
      barres.length > 4 && h('span', axe(milieu)),
      barres.length > 1 && h('span', axe(barres[barres.length - 1]))
    ),
    h('div.legende-stat', ...presentes.map(q => h('span', h('span.carre', { class: classeAct(q) }), nomAct(q)))),
    detail,
    h(
      'p.phrase-stat',
      S.pointilles,
      h('b', S.regulier(r.avec, r.total)),
      S.regulierFin,
      r.pause.jours >= 2
        ? S.pause(
            r.pause.jours,
            date(
              r.pause.debut,
              new Date(r.pause.debut).getFullYear() === new Date(a).getFullYear() ? { month: 'long' } : { month: 'long', year: '2-digit' }
            )
          )
        : S.sansPause
    ),
    r.collees > 0 && h('p.phrase-stat', S.collees(r.collees, lim.dures)),
    r.chargees > 0 && h('p.phrase-stat', S.chargees(r.chargees, lim.jours))
  );
}

// ---- Mon plan ----
/**
 * @param {ReturnType<typeof import('./analyse.js').analyse>} x
 * @param {number} de
 * @param {number} a
 */
export function cartePlan(x, de, a) {
  const r = N.respect(mesPrevues(), x.faits, de, a);
  const raisons = r.raisons.map(([k, n]) => `${(k || S.sansRaison).toLowerCase()} ${n}`).join(' · ');
  return h(
    'section.carte',
    { 'data-nom': 'plan' },
    tete(S.monPlan, r.total ? pastilleMot(r.mot) : null, S.planAide),
    r.total ? h('span.grand-stat', h('b', S.surPrevues(r.faites, r.total)), ` ${S.prevuesFaites}`) : h('p.phrase-stat', S.rienPrevu),
    r.total > 0 && h('span.barre-obj.epaisse', h('span', { style: `width:${Math.round((r.faites / r.total) * 100)}%` })),
    h(
      'p.phrase-stat',
      ...[
        r.sautees > 0 && S.sautees(r.sautees, raisons),
        r.pasFaites > 0 && S.pasFaites(r.pasFaites),
        r.total > 0 && r.enPlus > 0 && S.enPlus(r.enPlus),
        r.etapes !== null && S.etapes(Math.round(r.etapes * 100))
      ]
        .filter(Boolean)
        .flatMap((t, i) => (i ? [h('br'), String(t)] : [String(t)]))
    )
  );
}

// ---- Bloc, voie ou falaise ----
const pasAssez = () => h('span.mot.gris', T.mots.gris);

/**
 * Une ligne « nom, barre, valeur ».
 * @param {string} lib
 * @param {number|null} part
 * @param {string} droite
 * @param {string} [sous]
 * @param {string} [classe]
 */
const ligneBarre = (lib, part, droite, sous = '', classe = '') =>
  h(
    'div.ligne-barre',
    { class: classe },
    h('span.lib', lib),
    h('span.barre-obj', part !== null && h('span', { style: `width:${Math.round(part * 100)}%` })),
    h('b', droite),
    sous && h('span.petit', sous)
  );

/**
 * @param {ReturnType<typeof import('./analyse.js').analyse>} x
 * @param {Quoi} quoi
 * @param {number} de
 * @param {number} a
 * @param {() => void} ici
 * @returns {Array<Node|false>}
 */
export function cartesGrimpe(x, quoi, de, a, ici) {
  const dehors = quoi === 'falaise',
    lieu = dehors ? 'falaise' : 'salle';
  const aVoies = dehors && x.notes.some(n => n.falaise && n.d === 'voie'),
    aBlocs = dehors && x.notes.some(n => n.falaise && n.d === 'bloc');
  const d = dehors ? (aVoies && aBlocs ? etat.dehors : aBlocs ? 'bloc' : 'voie') : quoi;
  const tous = N.essaisDe(x.notes, d, lieu),
    l = N.entre(tous, de, a);
  const niveau = N.connuA(x.chrono(d, lieu), a),
    cotes = COMMUNE[d],
    voie = d === 'voie',
    classe = dehors ? 'falaise' : d;
  const journees = new Set(l.map(n => minuit(n.t))).size;
  const debut = dehors && [
    aVoies &&
      aBlocs &&
      h(
        'div.segments',
        { role: 'group', 'aria-label': S.falaise },
        .../** @type {const} */ (['voie', 'bloc']).map(k =>
          h(
            'button',
            {
              'aria-pressed': String(d === k),
              on: {
                click: () => {
                  etat.dehors = k;
                  ici();
                }
              }
            },
            k === 'voie' ? S.voies : S.blocs
          )
        )
      ),
    h(
      'p.petit',
      { style: 'margin:0', 'data-nom': 'falaise-resume' },
      (voie ? S.dehorsVoies : S.dehorsBlocs)(journees, l.length),
      !aBlocs && S.blocsAussi
    )
  ];
  if (!l.length) return [...(debut || []), h('section.carte', { 'data-nom': 'rien' }, h('p.phrase-stat', S.rienIci))];

  // la pyramide
  const p = N.pyramide(l, d),
    large = Math.max(1, ...p.lignes.map(y => y.essayes)),
    lib = dehors && !voie ? 'bloc' : quoi;
  const pyramide = h(
    'section.carte',
    { 'data-nom': 'pyramide' },
    tete(S.pyramide, null, S.pyramideAide),
    h(
      'div.pyramide',
      { class: classe },
      ...p.lignes.map(y =>
        h(
          'div.ligne-pyramide',
          h('b', y.cote),
          h(
            'span.zone-pyramide',
            h(
              'span.barre-pyramide',
              { style: `width:${Math.max(6, (y.essayes / large) * 100).toFixed(1)}%` },
              h('span', { style: `width:${Math.round((y.reussis / y.essayes) * 100)}%` })
            )
          ),
          h('span', S.surX(y.reussis, y.essayes))
        )
      )
    ),
    p.lignes.length > 0 &&
      h(
        'div.legende-stat',
        h('span', h('span.carre', { class: classe }), S.reussis[lib]),
        h('span', h('span.carre.pale', { class: classe }), S.essayes[lib])
      ),
    p.sansBloc > 0 && h('span.petit', S.sansBloc(p.sansBloc))
  );

  // en falaise : à vue, flash, après travail
  const s = dehors ? N.commentReussi(mesReussites(), coffre.trouver, d, de, a) : null;
  const reussies = s ? s['a-vue'] + s.flash + s.premier + s.travail : 0;
  const comment =
    s &&
    h(
      'section.carte',
      { 'data-nom': 'comment' },
      tete(S.comment, null, S.commentAide),
      ...(reussies
        ? /** @type {const} */ (['a-vue', 'flash', 'premier', 'travail'])
            .filter(k => k !== 'premier' || s.premier)
            .map(k => ligneBarre(S.styles[k], s[k] / reussies, String(s[k]), '', 'falaise large'))
        : [h('p.phrase-stat', S.aucuneReussie)]),
      s.moulinette > 0 && h('p.phrase-stat', S.moulinettes(s.moulinette))
    );

  // l'intensité : les 4 dernières semaines contre la période ; si la période est courte, contre les 4 semaines d'avant
  const pauses = (/** @type {string} */ id) => {
    const e = coffre.trouver(id);
    return e ? lire(e, 'pauses', /** @type {Array<{debut: number, fin?: number}>} */ ([])) : [];
  };
  const mois = 28 * JOUR,
    courte = a - de <= mois + JOUR;
  const i = N.intensite(l, niveau, pauses),
    autre = N.intensite(courte ? N.entre(tous, de - mois, de) : N.entre(tous, a - mois, a), niveau, pauses);
  const m = courte ? N.motIntensite(i, autre) : N.motIntensite(autre, i);
  const nb = (/** @type {number} */ v) => (v >= 10 ? String(Math.round(v)) : un(v)),
    minutes = (/** @type {number|null} */ v) => (v === null ? '' : S.min(Math.max(1, Math.round(v / 60_000)))),
    pc = (/** @type {number|null} */ v) => (v === null ? '' : `${Math.round(v * 100)}\u00A0%`);
  const phrase = S.habitude(nb(autre.parSeance), pc(autre.dure), minutes(autre.entre));
  const intensite = h(
    'section.carte',
    { 'data-nom': 'intensite', class: i.assez ? '' : 'peu' },
    tete(S.intensite, m === 'gris' ? pasAssez() : mot(S.motsIntensite[m]), S.intensiteAide),
    h(
      'div.trois-stat',
      h('span', h('b', nb(i.parSeance)), dehors ? S.parJournee : S.parSeance),
      h('span', h('b', pc(i.dure) || '—'), S.plusDur(niveau >= 0 ? cotes[niveau] : '')),
      h('span', h('b', minutes(i.entre) || '—'), S.entreDeux)
    ),
    h('p.phrase-stat', autre.essais ? (courte ? S.avant4 : S.recent)(phrase) : S.sansHabitude)
  );

  // les inclinaisons
  const c = N.inclinaisons(l, niveau),
    nomI = (/** @type {string} */ k) => INCLINAISONS[/** @type {'dalle'} */ (k)]?.nom ?? k;
  const floues = c.lignes.filter(y => y.part === null).map(y => nomI(y.k));
  const inclinaisons = h(
    'section.carte',
    { 'data-nom': 'inclinaisons' },
    tete(S.inclinaisons, !c.assez ? pasAssez() : c.faible ? mot(S.faible(nomI(c.faible)), 'surveiller') : mot(S.equilibre), S.inclAide),
    niveau < 0
      ? h('p.phrase-stat', S.sansNiveau)
      : !c.lignes.length
        ? h('p.phrase-stat', S.sansIncl)
        : h('span.petit', S.autour(cotes[Math.max(0, niveau - 1)], cotes[Math.min(cotes.length - 1, niveau + 1)])),
    ...c.lignes.map(y => {
      const classe = `incl ${dehors ? 'falaise' : voie ? 'voie' : 'bloc'}${y.k === c.faible ? ' faible' : ''}`;
      return ligneBarre(nomI(y.k), y.part, y.part === null ? '—' : pc(y.part), S.nEssais(y.essais), classe);
    }),
    floues.length > 0 && h('p.phrase-stat', S.pasAssezIncl(floues.join(', '), voie)),
    c.premier && h('p.phrase-stat', S.premierCoup(c.premier.ok, c.premier.sur))
  );

  // les causes d'échec
  const q = N.causes(l),
    plus = Math.max(1, ...q.lignes.map(y => y[1]));
  // 1.9 : une carte vide ne se montre pas
  const causes =
    q.notees > 0 &&
    h(
      'section.carte',
      { 'data-nom': 'causes' },
      tete(S.causes, q.assez ? null : pasAssez(), S.causesAide),
      ...(q.assez
        ? q.lignes.map(([k, n]) =>
            ligneBarre(T.bilan.causes[/** @type {'bras'} */ (k)] ?? k, (n / plus) * 0.9, String(n), '', 'large neutre')
          )
        : []),
      h('p.phrase-stat', (q.assez ? S.causesNotees : S.causesPeu)(q.notees, q.echecs))
    );
  return [...(debut || []), pyramide, ...(comment ? [comment] : []), intensite, inclinaisons, causes].filter(y => y instanceof Node);
}
