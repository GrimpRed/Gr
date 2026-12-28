// Data › Évolution : la carte de l'athlète, ce qui a changé, la régularité, ce qu'il y a à travailler, les tests.

import { choisirPhoto } from '../../adaptateurs/photo.js';
import { avancement, etatObjectif, saisonDe } from '../../noyau/cap.js';
import { ecrire, valeurs } from '../../noyau/capacites.js';
import { date, JOUR, joursEntre } from '../../noyau/dates.js';
import { COMMUNE, INCLINAISONS } from '../../noyau/echelles.js';
import * as EV from '../../noyau/evolution.js';
import { lire } from '../../noyau/modele.js';
import * as N from '../../noyau/stats.js';
import { ajouter, changer } from '../../session.js';
import { T } from '../../textes.js';
import { butDeSaison, contexte } from '../cap/capcommun.js';
import { classeAct } from '../commun/activite.js';
import { h, ligneSigne, message, panneau, picto, PICTOS } from '../commun/dom.js';
import { petiteListe } from '../commun/filtres.js';
import { courbe } from '../commun/graphes.js';
import {
  affiche,
  groupeDe,
  mesActivites,
  mesMesures,
  mesObjectifs,
  mesPrevues,
  mesTests,
  moisSaison,
  monProfil,
  nomAct
} from '../commun/mesdonnees.js';
import { ICO } from '../commun/tuiles.js';
import { nASurveiller } from '../plan/recos.js';
import { ecrans } from '../registre.js';
import { analyse, maRegle, un } from './analyse.js';
import { phraseCoachs } from './coachcommun.js';
import { prevoirTests } from './journeetests.js';
import { carteMonNiveau, connues, series } from './niveau.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('./data.js').Nav} Nav */

const D = T.data;
const M = T.moi;
const S = T.stats;

/** La page et les choix, gardés tant que l'app tourne. */
export const etat = {
  vue: /** @type {'evolution'|'cap'|'corps'} */ ('evolution'),
  change: /** @type {import('../../noyau/stats.js').Raccourci} */ ('3m')
};

// ---- Évolution ----
/** @param {HTMLElement} racine @param {Nav} nav @returns {Array<Node|false|null>} */
export function pageEvolution(racine, nav) {
  const x = analyse(),
    n = nASurveiller();
  const l = series(x),
    connus = connues(x);
  return [
    carteAthlete(racine, nav, x, connus),
    n > 0 &&
      h(
        'button.ligne-surveiller',
        {
          'data-nom': 'n-surveiller',
          on: {
            click: () => {
              etat.vue = 'corps';
              nav.revenir();
            }
          }
        },
        picto(PICTOS.alerte, { taille: 19, trait: 2.2 }),
        h('b', D.nSurveiller(n)),
        h('span.fleche', { 'aria-hidden': 'true' }, '›')
      ),
    connus.length ? carteMonNiveau(racine, x, nav.revenir) : premierNiveau(x, l),
    ceQuiAChange(x, connus, nav.revenir),
    maRegularite(x),
    aTravailler(x, connus),
    mesTestsCarte(racine, nav),
    h(
      'section.carte',
      { 'data-nom': 'savoir-plus' },
      h('h2', D.savoirPlus),
      affiche('coachs') &&
        ligneSigne(PICTOS.moi, T.coachs.titre, D.coachsAide, () => ecrans.ecranCoachs(racine, nav.revenir), { nom: 'carte-coachs' }),
      affiche('stats') &&
        ligneSigne(PICTOS.progres, D.toutesStats, D.toutesStatsAide, () => ecrans.ecranStats(racine, nav.revenir), { nom: 'carte-stats' }),
      ligneSigne(
        D_BILAN,
        T.bilanPdf.montrer,
        T.bilanPdf.montrerAide,
        () => ecrans.ecranMontrer(racine, nav.revenir, { periode: 'saison' }),
        { nom: 'montrer-bilan' }
      )
    )
  ];
}

const D_BILAN = 'M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h7';

/** Le but à montrer : celui de la saison, sinon le plus proche. */
function prochainBut() {
  const x = contexte(),
    vivant = (/** @type {Element|undefined} */ o) => Boolean(o && ['encours', 'aconfirmer', 'nonevalue'].includes(etatObjectif(o, x)));
  const b = butDeSaison(saisonDe(Date.now(), moisSaison()));
  const o = vivant(b)
    ? b
    : (mesObjectifs()
        .filter(y => vivant(y) && groupeDe(y) !== 'vision')
        .sort((p, q) => (Number(lire(p, 'echeance', 0)) || 9e15) - (Number(lire(q, 'echeance', 0)) || 9e15))[0] ??
      mesObjectifs().find(vivant));
  return o ? { o, a: avancement(o, x) } : null;
}

/**
 * Qui je suis : photo, depuis quand, avec qui, mes niveaux, mon prochain but.
 * @param {HTMLElement} racine
 * @param {Nav} nav
 * @param {ReturnType<typeof analyse>} x
 * @param {ReturnType<typeof series>} connus
 */
function carteAthlete(racine, nav, x, connus) {
  const profil = monProfil(),
    prenom = profil ? String(lire(profil, 'prenom', '')) : '',
    photo = profil ? String(lire(profil, 'photo', '')) : '';
  const dg = profil ? String(lire(profil, 'debutGrimpe', '')) : '',
    debut = /^\d{4}-\d{2}$/.test(dg) ? dg.split('-').map(Number) : null,
    d = new Date();
  const mois = debut ? (d.getFullYear() - debut[0]) * 12 + d.getMonth() + 1 - debut[1] : -1;
  const garderPhoto = async (/** @type {string} */ v) => {
    const p = monProfil();
    if (p) await changer(p, { photo: v });
    else await ajouter('profil', { photo: v });
    nav.revenir();
  };
  const mettrePhoto = async () => {
    const v = await choisirPhoto();
    if (v === null) return;
    if (!v) {
      message(M.photoRefusee);
      return;
    }
    await garderPhoto(v);
  };
  const infos = () => ecrans.afficherReglages(racine, { retour: nav.revenir, effacer: nav.effacer }, 'profil');
  const dehors = connus.some(k => k.lieu === 'falaise'),
    de = N.periodeDe('3m', x.faits[0]?.t ?? 0).de;
  const but = prochainBut(),
    fin = but ? Number(lire(but.o, 'echeance', 0)) : 0,
    sem = fin ? Math.ceil(joursEntre(Date.now(), fin) / 7) : 0;
  const compte =
    !but || !but.a.evalue
      ? ''
      : but.a.criteres.length === 1
        ? but.a.criteres[0].compte
        : `${but.a.criteres.filter(c => c.atteint).length} / ${but.a.criteres.length}`;
  const coach = affiche('coachs') ? phraseCoachs() : '';
  return h(
    'section.carte-athlete',
    { 'data-nom': 'athlete' },
    h(
      'div.haut-athlete',
      h(
        'button.initiale-moi',
        {
          'aria-label': photo ? M.photoChanger : M.photoMettre,
          'data-nom': 'photo',
          on: {
            click: () =>
              photo
                ? panneau(M.photo, fermer => [
                    h('p.petit', { style: 'margin:0' }, M.photoAide),
                    h(
                      'button.btn',
                      {
                        'data-nom': 'photo-changer',
                        on: {
                          click: () => {
                            fermer();
                            void mettrePhoto();
                          }
                        }
                      },
                      M.photoChanger
                    ),
                    h(
                      'button.btn.danger',
                      {
                        'data-nom': 'photo-retirer',
                        on: {
                          click: async () => {
                            fermer();
                            await garderPhoto('');
                          }
                        }
                      },
                      M.photoRetirer
                    )
                  ])
                : void mettrePhoto()
          }
        },
        photo ? h('img', { src: photo, alt: '' }) : (prenom || D.titre).slice(0, 1).toUpperCase()
      ),
      h(
        'button.qui-athlete',
        { 'data-nom': 'infos', on: { click: infos } },
        h(
          'span.lib',
          h('b.nom-moi', prenom || M.sansPrenom),
          mois >= 0 && h('span', M.grimpeDepuis(mois)),
          coach && h('span', coach),
          mois < 0 && !coach && h('span', D.completer)
        ),
        h('span.fleche', { 'aria-hidden': 'true' }, '›')
      )
    ),
    connus.length > 0 &&
      h(
        'div.niveaux-athlete',
        { 'data-nom': 'niveaux' },
        ...connus.map(k => {
          const c = x.chrono(k.d, k.lieu),
            r = N.connuA(c, Date.now()),
            g = N.crans(c, de, Date.now()) ?? 0,
            dur = N.plusDur(x.notes, k.d, k.lieu);
          return h(
            'span.niveau-athlete',
            { 'data-niveau': `${k.d}-${k.lieu}` },
            h('span.quoi', h('span.rond-act', { class: k.classe }), dehors && k.lieu === 'salle' ? D.enSalle(k.lib) : k.lib),
            h('span.combien', h('b', dur?.cote ?? '')),
            r >= 0 &&
              h(
                'span.tenu',
                D.tenuCourt(COMMUNE[k.d][r]),
                h('span.sens', { class: g > 0 ? 'hausse' : g < 0 ? 'baisse' : '' }, g > 0 ? ` ▲ +${g}` : g < 0 ? ` ▼ −${-g}` : '')
              )
          );
        })
      ),
    but
      ? h(
          'button.but-athlete',
          { 'data-nom': 'prochain-but', on: { click: () => ecrans.ficheObjectif(racine, but.o.id, nav.revenir) } },
          h(
            'span.ligne-but',
            picto(ICO.drapeau, { taille: 17, trait: 2.2 }),
            h('b.lib', String(lire(but.o, 'titre', '')) || T.cap.nouvelTitre),
            compte && h('b', compte)
          ),
          but.a.evalue &&
            h('span.barre-obj', { 'aria-hidden': 'true' }, h('span', { style: `width:${Math.round(Math.min(1, but.a.part) * 100)}%` })),
          fin > 0 &&
            h(
              'span',
              D.avantLe(
                date(fin, {
                  day: 'numeric',
                  month: 'long',
                  ...(new Date(fin).getFullYear() > d.getFullYear() + 1 ? { year: 'numeric' } : {})
                }),
                sem
              )
            )
        )
      : h(
          'button.but-athlete',
          { 'data-nom': 'premier-but', on: { click: () => ecrans.editeurObjectif(racine, nav.revenir) } },
          h(
            'span.ligne-but',
            picto(ICO.drapeau, { taille: 17, trait: 2.2 }),
            h('b.lib', D.premierBut),
            h('b.plus-but', { 'aria-hidden': 'true' }, '+')
          )
        )
  );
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
        sous: S.regleTexte(maRegle(k.d, k.lieu).n, maRegle(k.d, k.lieu).semaines, k.d === 'voie'),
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
  const mots = { '1': ['▲', 'mieux', D.mieux], '0': ['▼', 'neutre', D.moins], '-1': ['▼', 'moins', D.moinsBien] };
  return h(
    'section.carte',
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

/**
 * Ce que l'athlète a le plus essayé en salle.
 * @param {ReturnType<typeof analyse>} x
 * @param {number} de
 * @param {number} a
 * @returns {'bloc'|'voie'}
 */
const principale = (x, de, a) => {
  const n = (/** @type {'bloc'|'voie'} */ d) => N.entre(N.essaisDe(x.notes, d, 'salle'), de, a).length;
  return n('voie') > n('bloc') ? 'voie' : 'bloc';
};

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
          [r.total ? D.surPrevues(r.faites, r.total) : D.nSeances(total), suite >= 2 ? D.suite(suite) : ''].filter(Boolean).join(' ')
        )
  );
}

/**
 * « À travailler » : l'inclinaison qui réussit le moins, sur 3 mois.
 * @param {ReturnType<typeof analyse>} x
 * @param {ReturnType<typeof series>} connus
 */
function aTravailler(x, connus) {
  if (!connus.length) return null;
  const { de, a } = N.periodeDe('3m', x.faits[0]?.t ?? 0),
    d = principale(x, de, a),
    c = x.chrono(d, 'salle'),
    tous = N.essaisDe(x.notes, d, 'salle'),
    l = N.entre(tous, de, a);
  const i = N.inclinaisons(l, N.connuA(c, a)),
    p = N.avant(x.faits, de, a),
    nomI = (/** @type {string} */ k) => INCLINAISONS[/** @type {'dalle'} */ (k)]?.nom ?? k;
  const faible = i.lignes.find(y => y.k === i.faible),
    av = faible && p ? (N.inclinaisons(N.entre(tous, p.de, p.a), N.connuA(c, p.a)).lignes.find(y => y.k === i.faible)?.part ?? null) : null;
  const causes = N.causes(faible ? l.filter(n => n.incl === i.faible) : l),
    pc = (/** @type {number} */ v) => `${Math.round(v * 100)}\u00A0%`;
  const suite = [
    faible && av !== null && Math.round(av * 100) !== Math.round(Number(faible.part) * 100)
      ? (Number(faible.part) > av ? D.monte : D.descend)(pc(av))
      : '',
    causes.assez && causes.lignes[0]
      ? D.enCause(String(T.bilan.causes[/** @type {'bras'} */ (causes.lignes[0][0])] ?? causes.lignes[0][0]).toLowerCase())
      : ''
  ]
    .filter(Boolean)
    .join(' ');
  return h(
    'section.carte',
    { 'data-nom': 'travailler' },
    h('h2', D.travailler, h('span.petit', D.sur3mois(d === 'voie' ? S.voie : S.bloc))),
    ...i.lignes
      .filter(y => y.part !== null)
      .map(y =>
        h(
          'div.ligne-incl',
          { class: y.k === i.faible ? 'faible' : '' },
          h('b', nomI(y.k)),
          h('span.barre-obj', { 'aria-hidden': 'true' }, h('span', { class: d, style: `width:${Math.round(Number(y.part) * 100)}%` })),
          h('b.val', pc(Number(y.part)))
        )
      ),
    h('b.phrase-forte', !i.assez ? D.pasAssezIncl : faible ? D.faible(nomI(faible.k).toLowerCase()) : D.equilibre),
    suite && h('span', suite)
  );
}

/** « Mes tests » : les trois derniers faits. @param {HTMLElement} racine @param {Nav} nav */
function mesTestsCarte(racine, nav) {
  const mesures = mesMesures(),
    l = mesTests()
      .map(t => ({ t, vs: valeurs(t.nom, mesures) }))
      .filter(y => y.vs.length && y.t.cle !== 'fc')
      .sort((a, b) => b.vs[b.vs.length - 1].date - a.vs[a.vs.length - 1].date)
      .slice(0, 3);
  if (!l.length)
    return h(
      'section.carte',
      { 'data-nom': 'mes-tests' },
      h('h2', D.mesTests),
      h('span', D.testsVide),
      h('button.btn', { 'data-nom': 'prevoir-tests', on: { click: () => prevoirTests(nav.revenir) } }, D.prevoirTests)
    );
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
    )
  );
}
