// Carnet › Bilans : par saison, mois par mois, ou toute la carrière.

import { resumer } from '../../mots/souvenirs.js';
import { periodeAnPasse } from '../../noyau/anpasse.js';
import { saisonDe, saisonNommee } from '../../noyau/cap.js';
import { date, iso, JOUR } from '../../noyau/dates.js';
import { COMMUNE, rang } from '../../noyau/echelles.js';
import * as M from '../../noyau/memoire.js';
import { lire } from '../../noyau/modele.js';
import * as N from '../../noyau/stats.js';
import { monCarnet } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { nomSaison } from '../cap/capcommun.js';
import { classeAct, majuscule } from '../commun/activite.js';
import { h, picto, PICTOS } from '../commun/dom.js';
import { listeVoir } from '../commun/filtres.js';
import { colonnes } from '../commun/graphes.js';
import { mesActivites, moisSaison, nomAct, touteLaCarriere } from '../commun/mesdonnees.js';
import { tailleCotes } from '../commun/moments.js';
import { analyse } from '../data/analyse.js';
import { ecrans } from '../registre.js';
import { memoire } from './moments.js';

/** @typedef {import('../../noyau/memoire.js').Moment} Moment */
/** @typedef {import('../../noyau/memoire.js').Resume} Resume */

const X = T.memoire;

// ---- Bilans : par saison, ou toute la carrière (1.7, R48, toile page 33, Y9 et Y35) ----
/** Ce qui est regardé, gardé tant que l'app tourne. */
export const vueMemoire = { vue: /** @type {'saison'|'carriere'} */ ('saison'), saison: 0, mois: '', saisonVue: 0, tous: false };

/** Les résumés de saisons gardés (Q246), lus une fois. @type {Array<[number, Resume]>|null} */
let brouillon = null;

let brouillonLu = -1;

/** Rang d'une cote, gardé simple : la position dans l'échelle commune. @param {Resume['meilleures'][number]} m */
const rangDe = m => rang(m.d, m.eq);

const pilules = (/** @type {Resume['meilleures']} */ l) => l.map(m => h('span.pilule-act', { class: m.falaise ? 'falaise' : m.d }, m.eq));

/**
 * Les séances d'une période, comptées par activité, dans l'ordre des couleurs.
 * @param {Resume} r
 * @returns {Array<[string, number]>}
 */
function parActivite(r) {
  const ordre = [...mesActivites().map(a => a.cle), 'tests', 'competition'],
    n = (/** @type {string} */ k) => r.activites.filter(a => a === k).length;
  return ordre.filter(n).map(k => [classeAct(k), n(k)]);
}

const legende = (/** @type {Resume} */ r) =>
  h(
    'div.legende-stat',
    ...[...mesActivites().map(a => a.cle), 'tests', 'competition']
      .filter(k => r.activites.includes(k))
      .map(k => h('span', h('span.carre', { class: classeAct(k) }), nomAct(k)))
  );

/**
 * 1.9 (PR1) : le niveau tenu à la fin de la période, sous le plus dur réussi.
 * @param {Resume['meilleures'][number]} m
 * @param {number} a
 */
function tenuAu(m, a) {
  const c = analyse().chrono(m.d, m.falaise ? 'falaise' : 'salle'),
    n = N.rangTenu(c, Math.min(a - 1, Date.now()));
  return n >= 0 && h('span.tenu-periode', T.data.tenuCourt(COMMUNE[m.d][n]));
}

/**
 * La grande carte d'une période : son nom (avec ‹ ›), trois chiffres, la meilleure cote.
 * @param {string} titre
 * @param {Resume} r
 * @param {{avant: (() => void)|null, apres: (() => void)|null}|null} [nav]
 */
const cartePeriode = (titre, r, nav) =>
  h(
    'section.carte.carte-auber.carte-periode.relief',
    { 'data-nom': 'periode' },
    h(
      'div.tete-periode',
      nav &&
        (nav.avant
          ? h('button.btn.petit-btn.fleche-nav', { 'aria-label': X.precedente, on: { click: nav.avant } }, '‹')
          : h('span.place-fleche')),
      h('b.titre-periode', titre),
      nav &&
        (nav.apres
          ? h('button.btn.petit-btn.fleche-nav', { 'aria-label': X.suivante, on: { click: nav.apres } }, '›')
          : h('span.place-fleche'))
    ),
    // 1.8, 1.9 (PR1) : les cotes les plus dures réussies en grand, sur une ligne, le niveau tenu dessous ; sans réussite, les séances
    r.meilleures.length > 0 && h('span.sur-cotes', X.plusDur(r.meilleures.length)),
    r.meilleures.length > 0 &&
      h(
        'div.cotes-roi',
        { style: `--cote:${tailleCotes(r.meilleures.map(m => m.eq))}px` },
        ...r.meilleures.map(m =>
          h('span', h('b', m.eq), X.ou(m.d === 'voie' ? T.seance.activites.voie : T.seance.activites.bloc, m.falaise), tenuAu(m, r.a))
        )
      ),
    h(
      'div.chiffres-periode',
      { class: r.meilleures.length ? '' : 'sans-cote' },
      h('span', { class: r.meilleures.length ? '' : 'roi' }, h('b', String(r.seances)), h('span', X.chSeances(r.seances))),
      h('span', h('b', X.heures(r.temps)), h('span', X.chTemps)),
      h('span', h('b', `${r.moments.length} ★`), h('span', X.chMoments(r.moments.length)))
    ),
    (r.competitions > 0 || r.entrees > 0) && h('span', X.aussi(r.competitions, r.entrees))
  );

/**
 * 1.9 (PR18) : la saison d'avant, jusqu'au même jour.
 * @param {ReturnType<typeof memoire>} m
 * @param {{debut: number, fin: number}} s
 * @param {Resume} r
 */
function carteAnPasse(m, s, r) {
  const p = periodeAnPasse(s.debut, s.fin),
    q = resumer(m, p.de, p.a);
  if (M.resumeVide(q)) return false;
  const dur = (/** @type {Resume} */ x, /** @type {Resume['meilleures'][number]} */ k) =>
    x.meilleures.find(y => y.d === k.d && y.falaise === k.falaise)?.eq ?? '—';
  const cotes = [...r.meilleures, ...q.meilleures.filter(k => !r.meilleures.some(y => y.d === k.d && y.falaise === k.falaise))];
  const ligne = (/** @type {string} */ lib, /** @type {string} */ avant, /** @type {string} */ apres) =>
    h('div.ligne-an', h('span', lib), h('span', avant), h('b', apres));
  return h(
    'section.carte',
    { 'data-nom': 'an-passe', style: 'gap:2px' },
    h('h2', p.enCours ? T.anPasse.saison : T.anPasse.saisonAvant),
    h('div.ligne-an.tete', h('span'), h('span.petit', T.anPasse.avant), h('span.petit', T.anPasse.cette)),
    ligne(T.anPasse.seances, String(q.seances), String(r.seances)),
    ligne(T.anPasse.temps, X.heures(q.temps), X.heures(r.temps)),
    ...cotes.map(k => ligne(X.ou(k.d === 'voie' ? T.seance.activites.voie : T.seance.activites.bloc, k.falaise), dur(q, k), dur(r, k)))
  );
}

/**
 * « Ce que j'en garde ».
 * @param {HTMLElement} racine
 * @param {Array<{id: string, texte: string, titre: string, t: number}>} l
 * @param {() => void} retour
 */
const carteGardes = (racine, l, retour) =>
  l.length > 0 &&
  h(
    'section.carte',
    { 'data-nom': 'gardes' },
    h('h2', X.ceQueJeGarde),
    ...[...l]
      .reverse()
      .slice(0, 6)
      .map(g =>
        h(
          'button.ligne-signe',
          { on: { click: () => ecrans.ficheEntree(racine, g.id, retour) } },
          h(
            'span.lib',
            h('span.garde', `« ${g.texte} »`),
            h('span.petit', `${g.titre} · ${date(g.t, { day: 'numeric', month: 'short', year: 'numeric' })}`)
          ),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        )
      )
  );

/**
 * Le bouton du bilan.
 * @param {HTMLElement} racine
 * @param {() => void} retour
 * @param {{periode: 'cycle'|'saison'|'annee', nom?: number}} o
 */
const versBilan = (racine, retour, o) =>
  h('button.btn', { 'data-nom': 'montrer-bilan', on: { click: () => ecrans.ecranMontrer(racine, retour, o) } }, T.bilanPdf.montrer);

/**
 * Ouvrir ce qui explique un moment fort.
 * @param {HTMLElement} racine
 * @param {Moment} m
 * @param {() => void} apres
 * @returns {(() => void)|null}
 */
function ouvrirMoment(racine, m, apres) {
  const src = coffre.trouver(m.source);
  return m.sorte === 'objectif'
    ? () => ecrans.ficheObjectif(racine, m.source, apres)
    : m.sorte === 'test'
      ? () => ecrans.ecranCapacites(racine, apres, () => apres())
      : src?.type === 'seance'
        ? () => ecrans.seancePassee(racine, m.source, apres)
        : m.sorte === 'entree'
          ? () => ecrans.ficheEntree(racine, m.source, apres)
          : null;
}

/**
 * Les moments forts d'une période, du plus récent au plus ancien.
 * @param {HTMLElement} racine
 * @param {string} titre
 * @param {Moment[]} l
 * @param {() => void} ici
 * @param {Intl.DateTimeFormatOptions} o
 */
function carteMoments(racine, titre, l, ici, o) {
  if (!l.length) return false;
  const tries = [...l].sort((a, b) => b.t - a.t),
    vus = vueMemoire.tous ? tries : tries.slice(0, 5);
  return h(
    'section.carte',
    { 'data-nom': 'moments' },
    h('h2', titre, h('span.petit', String(l.length))),
    ...vus.map(m => {
      const f = ouvrirMoment(racine, m, ici);
      return h(
        f ? 'button.ligne-signe' : 'div.ligne-signe',
        { on: f ? { click: f } : undefined },
        h('span.lib', h('b', m.titre), h('span.petit', date(m.t, o))),
        f && h('span.fleche', { 'aria-hidden': 'true' }, '›')
      );
    }),
    tries.length > vus.length &&
      h(
        'button.btn.petit-btn',
        {
          style: 'align-self:center;margin-top:4px',
          on: {
            click: () => {
              vueMemoire.tous = true;
              ici();
            }
          }
        },
        T.stats.autres(tries.length - vus.length)
      )
  );
}

/**
 * Les semaines d'un mois, une ligne chacune, la plus récente en haut.
 * @param {number} de
 * @param {number} a
 * @param {(l: number) => void} versSemaine
 */
function lignesSemaines(de, a, versSemaine) {
  const m = memoire();
  return M.semainesDe(de, a).flatMap(l => {
    const d0 = Math.max(de, l),
      f = Math.min(a, M.lundiSuivant(l)),
      r = resumer(m, d0, f);
    if (M.resumeVide(r)) return [];
    const j = (/** @type {number} */ t) => {
        const n = new Date(t).getDate();
        return n === 1 ? '1er' : String(n);
      },
      x = j(d0),
      y = j(f - JOUR / 2);
    return [
      h(
        'button.ligne-periode',
        { 'data-semaine': iso(l), on: { click: () => versSemaine(l) } },
        h('b', x === y ? x : `${x} – ${y}`),
        h('span.quoi', [X.ligne(r.seances, X.heures(r.temps)), r.moments[0] ? `★ ${r.moments[0].titre}` : ''].filter(Boolean).join(' · ')),
        h('span.fleche', { 'aria-hidden': 'true' }, '›')
      )
    ];
  });
}

/** La première chose notée, de toutes les années. */
function premierInstant() {
  const m = memoire();
  const l = [
    ...m.seances.map(s => Number(lire(s, 'debut', 0))),
    ...m.entrees.map(e => Number(lire(e, 'date', 0))),
    ...m.moments.map(x => x.t)
  ].filter(Boolean);
  return l.length ? l.reduce((a, b) => Math.min(a, b)) : 0;
}

/**
 * La page Bilans du Carnet. @param {HTMLElement} racine @param {{revenir: () => void, versSemaine: (lundi: number) => void}} nav
 */
export function pageBilans(racine, nav) {
  const maintenant = Date.now(),
    ouvert = coffre.estToutOuvert(),
    ici = nav.revenir,
    v = vueMemoire;
  if (!ouvert) touteLaCarriere('.ecran[data-onglet="carnet"]', ici);
  const voir = listeVoir(
    'voir-bilans',
    /** @type {const} */ (['saison', 'carriere']).map(k => ({ k, lib: X.voir[k] })),
    v.vue,
    k => {
      Object.assign(v, { vue: k, tous: false });
      ici();
    }
  );
  const moisDebut = moisSaison();
  if (v.vue === 'saison') {
    if (!ouvert) return [voir, h('p.aide', { role: 'status' }, T.attente)];
    const actuelle = saisonDe(maintenant, moisDebut),
      s = v.saison ? saisonNommee(v.saison, moisDebut) : actuelle,
      prem = premierInstant(),
      m = memoire(),
      r = resumer(m, s.debut, s.fin);
    const aller = (/** @type {number} */ d) => () => {
      Object.assign(v, { saison: s.nom + d, mois: '', tous: false });
      ici();
    };
    const carte = cartePeriode(T.plan.saisonDe(nomSaison(s.nom)), r, {
      avant: prem && prem < s.debut ? aller(-1) : null,
      apres: s.nom < actuelle.nom ? aller(1) : null
    });
    if (M.resumeVide(r)) return [voir, carte, vide(), versBilan(racine, ici, { periode: 'saison', nom: s.nom })];
    /** @type {Array<{k: string, de: number, a: number, r: Resume}>} */
    const mois = [];
    for (let d = new Date(s.debut); d.getTime() < Math.min(s.fin, maintenant); d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
      const a = new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime();
      mois.push({ k: `${d.getFullYear()}-${d.getMonth()}`, de: d.getTime(), a, r: resumer(m, d.getTime(), a) });
    }
    const c = mois.find(x => x.k === v.mois) ?? mois.filter(x => !M.resumeVide(x.r)).at(-1) ?? mois[mois.length - 1];
    return [
      voir,
      carte,
      carteAnPasse(m, s, r),
      h(
        'section.carte',
        { 'data-nom': 'mois-par-mois' },
        h('h2', X.moisParMois),
        colonnes(
          mois.map(x => ({
            k: x.k,
            lib: mois.length >= 7 ? date(x.de, { month: 'long' }).slice(0, 1).toUpperCase() : date(x.de, { month: 'short' }),
            total: x.r.seances ? String(x.r.seances) : '',
            parts: parActivite(x.r),
            aria: `${date(x.de, { month: 'long', year: 'numeric' })} : ${X.ligne(x.r.seances, X.heures(x.r.temps))}`
          })),
          c.k,
          k => {
            v.mois = k;
            ici();
          }
        ),
        legende(r),
        h(
          'div.detail-periode',
          { 'data-mois': c.k },
          h(
            'div.tete-detail',
            h('b', majuscule(date(c.de, { month: 'long' }))),
            h('span', X.ligne(c.r.seances, X.heures(c.r.temps))),
            ...pilules(c.r.meilleures.filter(x => !x.falaise).slice(0, 1))
          ),
          ...lignesSemaines(c.de, Math.min(c.a, maintenant + 1), nav.versSemaine)
        )
      ),
      carteMoments(racine, T.carnet.momentsForts, r.moments, ici, { day: 'numeric', month: 'long' }),
      carteGardes(racine, r.gardes, ici),
      versBilan(racine, ici, { periode: 'saison', nom: s.nom })
    ];
  }
  // Carrière : les résumés gardés s'affichent pendant que les années s'ouvrent (Q246)
  /** @type {Array<[number, Resume]>} */
  let l = [];
  if (ouvert) {
    const m = memoire(),
      prem = premierInstant();
    if (prem)
      for (let n = saisonDe(prem, moisDebut).nom; n <= saisonDe(maintenant, moisDebut).nom; n++) {
        const s = saisonNommee(n, moisDebut);
        l.push([n, resumer(m, s.debut, s.fin)]);
      }
    if (brouillonLu !== coffre.revision()) {
      brouillonLu = coffre.revision();
      brouillon = l;
      void coffre.garderResumes({ carnet: monCarnet(), mois: moisDebut, saisons: l }).catch(() => {});
    }
  } else {
    if (brouillon) l = brouillon;
    else
      void coffre
        .lireResumes()
        .then(x => {
          if (x?.carnet === monCarnet() && x.mois === moisDebut && Array.isArray(x.saisons) && !coffre.estToutOuvert()) {
            brouillon = x.saisons;
            if (document.querySelector('.ecran[data-onglet="carnet"]')) ici();
          }
        })
        .catch(() => {});
    if (!l.length) return [voir, h('p.aide', { role: 'status' }, T.attente)];
  }
  if (!l.length) return [voir, vide(X.videCarriere)];
  const tout = l.map(([, r]) => r),
    somme = (/** @type {(r: Resume) => number} */ f) => tout.reduce((n, r) => n + f(r), 0),
    moments = tout.flatMap(r => r.moments);
  const meilleures = /** @type {Array<['bloc'|'voie', boolean]>} */ ([
    ['bloc', false],
    ['voie', false],
    ['bloc', true],
    ['voie', true]
  ]).flatMap(([d, f]) => {
    const x = tout.flatMap(r => r.meilleures.filter(y => y.d === d && y.falaise === f));
    return x.length ? [x.reduce((a, b) => (rangDe(b) > rangDe(a) ? b : a))] : [];
  });
  const c = l.find(([n]) => n === v.saisonVue) ?? l[l.length - 1],
    debut = ouvert ? premierInstant() : saisonNommee(l[0][0], moisDebut).debut;
  return [
    voir,
    cartePeriode(X.depuisDate(date(debut, { month: 'long', year: 'numeric' })), {
      ...tout[0],
      seances: somme(r => r.seances),
      temps: somme(r => r.temps),
      competitions: somme(r => r.competitions),
      entrees: somme(r => r.entrees),
      moments,
      meilleures
    }),
    !ouvert && h('p.petit', { role: 'status', style: 'margin:0' }, X.enCours),
    h(
      'section.carte',
      { 'data-nom': 'saison-par-saison' },
      h('h2', X.saisonParSaison),
      colonnes(
        l
          .slice(-8)
          .map(([n, r]) => ({
            k: String(n),
            lib: l.length > 4 ? `’${String(n).slice(-2)}` : nomSaison(n),
            total: r.seances ? String(r.seances) : '',
            parts: parActivite(r),
            aria: `${T.plan.saisonDe(nomSaison(n))} : ${X.ligne(r.seances, X.heures(r.temps))}`
          })),
        String(c[0]),
        k => {
          v.saisonVue = Number(k);
          ici();
        }
      ),
      h(
        'div.detail-periode',
        { 'data-saison': String(c[0]) },
        h(
          'div.tete-detail',
          h('b', nomSaison(c[0])),
          h('span', X.ligne(c[1].seances, X.heures(c[1].temps))),
          ...pilules(c[1].meilleures.filter(x => !x.falaise).slice(0, 1))
        ),
        h(
          'button.ligne-periode',
          {
            'data-nom': 'voir-saison',
            on: {
              click: () => {
                Object.assign(v, { vue: 'saison', saison: c[0], mois: '', tous: false });
                ici();
              }
            }
          },
          h('b.quoi', X.voirSaison),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        )
      )
    ),
    carteMoments(racine, X.grandesEtapes, moments, ici, { month: 'long', year: 'numeric' }),
    carteGardes(
      racine,
      tout.flatMap(r => r.gardes),
      ici
    ),
    versBilan(racine, ici, { periode: 'saison', nom: c[0] })
  ];
}

const vide = (/** @type {string} */ t = X.videPeriode) => h('div.vide', picto(PICTOS.carnet, { taille: 28 }), h('span', t));
