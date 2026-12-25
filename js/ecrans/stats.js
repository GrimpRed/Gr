// Moi › Stats (Gᴿ 1.4, Q401 à Q405, toile page 26, St1 à St4) : ce qui explique la grimpe, du général au détail.
// Chaque chiffre dit sa tendance, ou qu'il n'y a pas assez de données (D13). L'objectif reste dans Cap, le corps
// dans Santé et Capacités, l'historique dans le Carnet (D16).

import { h, afficher, panneau, message } from './dom.js';
import { T } from '../textes.js';
import * as coffre from '../stockage/coffre.js';
import { ajouter, changer, proprietaire } from '../session.js';
import { lire } from '../noyau/modele.js';
import { hm, JOUR } from '../noyau/calculs.js';
import { COMMUNE, INCLINAISONS } from '../noyau/echelles.js';
import { finCycle, genreCycle, minuit, plusJours } from '../noyau/plan.js';
import { saisonDe, saisonNommee } from '../noyau/cap.js';
import { chargeur } from '../noyau/surveiller.js';
import { colonneTaux, nombres, roueEnLigne } from './roue.js';
import * as N from '../noyau/stats.js';
import { moisSaison } from './cap.js';
import { affiche, classeAct, date, horsCharge, mesActivites, mesCycles, mesPrevues, mesReussites, mesSeances, nomAct, nomCycle, pastilleMot, touteLaCarriere } from './plancommun.js';
import { escalier } from './graphes.js';
import { iso, depuisIso } from './prevue.js';

/** @typedef {import('../noyau/modele.js').Element} Element */
/** @typedef {'bloc'|'voie'|'falaise'} Quoi */
/** @typedef {import('../noyau/stats.js').Chrono} Chrono */

const S = T.stats;
/** L'ordre des couleurs dans une barre : celui de Mes activités (1.4.1), puis tests et compétitions. */
const ordre = () => [...mesActivites().map(a => a.cle), 'tests', 'competition'];

/** Ce qu'on regarde, gardé tant que l'app tourne. */
const etat = {
  sorte: /** @type {import('../noyau/stats.js').Raccourci|'choisir'} */ ('3m'), choix: /** @type {{de: number, a: number, nom: string}|null} */ (null),
  mesure: /** @type {'temps'|'charge'} */ ('temps'), quoi: /** @type {Quoi|''} */ (''), dehors: /** @type {'voie'|'bloc'} */ ('voie'), barre: -1
};

const premierDuMois = (/** @type {string} */ t) => t.replace(/^1 /, '1er ');
/** « 1er déc. » @param {number} t */
export const jm = (t) => premierDuMois(date(t, { day: 'numeric', month: 'short' }));
/** « 24 déc. 2026 » @param {number} t */
export const jma = (t) => premierDuMois(date(t, { day: 'numeric', month: 'short', year: 'numeric' }));
/** « 28 sept. – 24 déc. 2026 ». @param {number} de @param {number} a fin exclue */
const dates = (de, a) => { const f = a - 1; return S.dates(new Date(de).getFullYear() === new Date(f).getFullYear() ? jm(de) : jma(de), jma(f)); };
/** Une décimale, à la française. @param {number} v */
export const un = (v) => String(Math.round(v * 10) / 10).replace('.', ',');
/** 1290 → « 1 290 ». @param {number} v */
const milliers = (v) => String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, '\u00A0');
const signe = (/** @type {number} */ v, /** @type {string} */ t) => v > 0 ? `+${t}` : v < 0 ? `−${t}` : '=';

export const monProfil = () => coffre.liste('profil').find(p => p.carnet === proprietaire());
/** Ma règle pour une discipline (Q402). @param {'bloc'|'voie'} d */
export const maRegle = (d) => N.regleDe(monProfil(), d);

/** Tout ce qui se calcule une fois pour toutes, tant que le coffre ne change pas. @type {{rev: number, x: any}} */
let garde = { rev: -1, x: null };
/**
 * Les notes, les séances et les niveaux dans le temps de tout ce qui est déchiffré.
 * @returns {{notes: import('../noyau/stats.js').Note[], faits: import('../noyau/stats.js').Fait[], chrono: (d: 'bloc'|'voie', lieu: 'salle'|'falaise') => Chrono}}
 */
export function analyse() {
  if (garde.rev === coffre.revision() && garde.x) return garde.x;
  const notes = N.noter(mesReussites(), coffre.trouver);
  const seances = mesSeances().filter(s => lire(s, 'fin', 0));
  const faits = N.faits(seances, chargeur(seances, mesReussites(), horsCharge()));
  /** @type {Map<string, Chrono>} */
  const m = new Map();
  const chrono = (/** @type {'bloc'|'voie'} */ d, /** @type {'salle'|'falaise'} */ lieu) => { const k = d + lieu; let c = m.get(k); if (!c) { c = N.chronologie(notes, d, lieu, maRegle(d)); m.set(k, c); } return c; };
  garde = { rev: coffre.revision(), x: { notes, faits, chrono } };
  return garde.x;
}


/** La période regardée. */
function periode() {
  const { faits } = analyse();
  if (etat.sorte === 'choisir' && etat.choix) return { ...etat.choix, a: Math.min(etat.choix.a, Date.now()) };
  return { ...N.periodeDe(etat.sorte === 'choisir' ? '3m' : etat.sorte, faits[0]?.t ?? 0), nom: '' };
}

/** Le bouton ⓘ d'une carte. @param {string} titre @param {Array<string|false|null>} texte */
export const info = (titre, texte) => h('button.info', { 'aria-label': `${T.aide.commentCalcule} : ${titre}`, on: { click: () => panneau(titre, () => texte.filter(Boolean).map(x => h('p', { style: 'margin:0;line-height:1.5' }, String(x)))) } }, 'ⓘ');
const tete = (/** @type {string} */ titre, /** @type {Node|null|false} */ mot, /** @type {Array<string|false|null>} */ aide) => h('div.tete-stat', h('b', titre), mot, info(titre, aide));
const mot = (/** @type {string} */ texte, classe = '') => h('span.mot', { class: classe }, texte);

/** @param {HTMLElement} racine @param {() => void} retour */
export function ecranStats(racine, retour) {
  const ici = () => ecranStats(racine, retour);
  touteLaCarriere('[data-nom="stats"]', ici);
  const ouvre = !coffre.estToutOuvert();
  const x = analyse();
  const { de, a, nom } = periode();
  const choisir = (/** @type {typeof etat.sorte} */ k) => { if (k === 'choisir') { choisirPeriode(ici); return; } etat.sorte = k; etat.barre = -1; ici(); };
  const cadre = (/** @type {Array<Node|false|null>} */ ...corps) => afficher(racine, h('section.ecran', { 'data-nom': 'stats', 'data-ecran': 'stats' },
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('div.titres', h('h1', S.titre), h('span.sous-titre', [nom, dates(de, a)].filter(Boolean).join(' · ')))),
    h('div.contenu',
      h('div.segments.cinq', { role: 'group', 'aria-label': S.periode, 'data-nom': 'periode' }, ...(/** @type {const} */ (['4s', '3m', '1a', 'tout', 'choisir'])).map(k => h('button', { 'aria-pressed': String(etat.sorte === k), on: { click: () => choisir(k) } }, S.raccourcis[k]))),
      ouvre && h('p.petit', { role: 'status', style: 'margin:0' }, S.ouverture), ...corps)));
  if (!x.faits.length && !x.notes.length) { cadre(h('section.vide', h('span', S.vide))); return; }

  const pratique = quoiPratique(x);
  const quoi = /** @type {Quoi} */ (pratique.includes(/** @type {Quoi} */ (etat.quoi)) ? etat.quoi : principale(x, de, a, pratique));
  cadre(
    carteNiveau(x, de, a, ici),
    // Q417 (Red) : la réussite suit ce qu'on regarde plus bas
    ...cartesChiffres(x, de, a, quoi),
    carteSemaines(x, de, a, ici),
    cartePlan(x, de, a),
    pratique.length > 1 && h('div.segments.grands', { role: 'group', 'aria-label': S.discipline, 'data-nom': 'quoi' }, ...pratique.map(k => h('button', { class: k, 'aria-pressed': String(k === quoi), on: { click: () => { etat.quoi = k; ici(); } } }, S[k]))),
    pratique.length === 1 && h('h2.titre-quoi', S[pratique[0]]),
    ...(pratique.length ? cartesGrimpe(x, quoi, de, a, ici) : []));
}

/** Ce que l'athlète pratique, d'après tous ses essais. @param {ReturnType<typeof analyse>} x @returns {Quoi[]} */
const quoiPratique = (x) => (/** @type {Quoi[]} */ (['bloc', 'voie', 'falaise'])).filter(k => k === 'falaise' ? affiche('falaise') && x.notes.some(n => n.falaise) : x.notes.some(n => !n.falaise && n.d === k));
/** Ce qu'il a le plus essayé pendant la période. @param {ReturnType<typeof analyse>} x @param {number} de @param {number} a @param {Quoi[]} l @returns {Quoi} */
function principale(x, de, a, l) {
  const n = (/** @type {Quoi} */ k) => N.entre(x.notes, de, a).filter(y => !y.comp && (k === 'falaise' ? y.falaise : !y.falaise && y.d === k)).length;
  return [...l].sort((p, q) => n(q) - n(p))[0] ?? 'bloc';
}

// ---- Le niveau ----

/** Les niveaux à montrer : la salle, puis la falaise si elle existe. @param {ReturnType<typeof analyse>} x */
function niveaux(x) {
  const l = /** @type {Array<{lib: string, classe: string, d: 'bloc'|'voie', lieu: 'salle'|'falaise'}>} */ ([
    { lib: S.bloc, classe: 'bloc', d: 'bloc', lieu: 'salle' }, { lib: S.voie, classe: 'voie', d: 'voie', lieu: 'salle' }, { lib: S.falaise, classe: 'falaise', d: 'voie', lieu: 'falaise' }, { lib: S.blocFalaise, classe: 'falaise', d: 'bloc', lieu: 'falaise' }]);
  return l.filter(k => (k.lieu === 'salle' || affiche('falaise')) && x.notes.some(n => n.d === k.d && n.falaise === (k.lieu === 'falaise')));
}

/** @param {ReturnType<typeof analyse>} x @param {number} de @param {number} a @param {() => void} ici */
function carteNiveau(x, de, a, ici) {
  const l = niveaux(x);
  const ligne = (/** @type {typeof l[number]} */ k) => {
    const e = N.etatNiveau(x.chrono(k.d, k.lieu), de, a, N.plateauDe(monProfil())), gris = e.mot === 'ancien' || e.mot === 'gris';
    return h('div.ligne-niveau', { 'data-niveau': `${k.d}-${k.lieu}`, class: gris ? 'grise' : '' },
      h('span.haut-niveau', h('span.pilule-act', { class: k.classe }, k.lib), e.cote ? h('b.cote-niveau', e.cote) : h('b.cote-niveau', '—'),
        h('span.mot-niveau', { class: e.mot }, e.mot === 'ancien' ? S.auLe(jm(e.derniere)) : S.mots[e.mot]),
        e.courbe.length > 1 ? escalier(e.courbe.map(p => ({ t: p.t, v: p.r })), { classe: `${k.classe}${gris ? ' ancien' : ''}`, de, a, aria: S.courbe(k.lib) }) : null),
      h('span.bas-niveau', e.manque ? S.pasEncore(e.manque.n, e.manque.sur, k.d === 'voie') : e.mot === 'ancien' ? S.ancien : S.depuis(jm2(e.depuis, a)),
        !gris && e.vers && h('span.vers-niveau', `${S.vers(e.vers.cote, e.vers.n, e.vers.sur)}${e.vers.taux && e.vers.pct !== null ? S.versTaux(e.vers.pct, e.vers.taux) : ''}`, h('span.barre-obj.nuit', h('span', { style: `width:${Math.round(e.vers.n / e.vers.sur * 100)}%` })))));
  };
  const rb = maRegle('bloc'), rv = maRegle('voie');
  return h('section.carte-nuit-niveau', { 'data-nom': 'niveau' },
    h('div.tete-stat', h('b', S.monNiveau), h('button.info.nuit', { 'aria-label': `${T.aide.commentCalcule} : ${S.monNiveau}`, on: { click: () => panneau(S.monNiveau, () => S.niveauAide(`${S.bloc.toLowerCase()}, ${S.regleTexte(rb.n, rb.semaines, false)}${T.auTaux(rb.taux)}`, `${S.voie.toLowerCase()}, ${S.regleTexte(rv.n, rv.semaines, true)}${T.auTaux(rv.taux)}`, N.plateauDe(monProfil())).map(t => h('p', { style: 'margin:0;line-height:1.5' }, t))) } }, 'ⓘ'),
      h('button.btn.petit-btn.contour-nuit', { 'data-nom': 'ma-regle', on: { click: () => panneauRegle(x, a, ici) } }, `${S.maRegle} ›`)),
    ...(l.length ? l.map(ligne) : [h('span.bas-niveau', S.pasEncore(0, rb.n, false))]));
}
/** La date, avec l'année si ce n'est pas celle de la fin. @param {number} t @param {number} a */
const jm2 = (t, a) => new Date(t).getFullYear() === new Date(a).getFullYear() ? jm(t) : jma(t);

/** « Ma règle » (St3) : le résultat se voit avant d'enregistrer. @param {ReturnType<typeof analyse>} x @param {number} a @param {() => void} ici */
function panneauRegle(x, a, ici) {
  const avant = { bloc: maRegle('bloc'), voie: maRegle('voie') };
  const r = structuredClone(avant);
  let plateau = N.plateauDe(monProfil());
  const cote = (/** @type {'bloc'|'voie'} */ d, /** @type {import('../noyau/stats.js').Regle} */ g) => { const c = N.chronologie(x.notes, d, 'salle', g); const k = N.connuA(c, a); return S.niveauDe(S[d], k >= 0 ? COMMUNE[d][k] : ''); };
  const phrase = (/** @type {typeof avant} */ g) => `${cote('bloc', g.bloc)}, ${cote('voie', g.voie)}`;
  const texteAvant = phrase(avant);
  panneau(S.regleTitre, fermer => {
    const zone = h('div.zone-regle'), boiteApercu = h('div.apercu-regle', { role: 'status', 'data-nom': 'apercu-regle' });
    const apercu = () => boiteApercu.replaceChildren(h('b', S.avecRegle(phrase(r))), h('span.petit', S.avantRegle(texteAvant)));
    const dessiner = () => {
      // 1.5.1 : des roues, plus de liste fermée ; seul l'aperçu se redessine quand on tourne
      zone.replaceChildren(...(/** @type {const} */ (['bloc', 'voie'])).flatMap(d => [h('span.pilule-act', { class: d }, S[d]),
        roueEnLigne(S[d], [{ valeurs: nombres(...N.REGLE_N), choix: r[d].n }, { valeurs: nombres(...N.REGLE_SEMAINES, 1, S.semCourt), choix: r[d].semaines }, colonneTaux(r[d].taux)], ([a, b, t]) => { r[d] = { n: Number(a), semaines: Number(b), taux: Number(t) }; apercu(); }, { entetes: [S.differents, S.surLes, S.auMoins], nom: `regle-${d}` })]), h('span.petit', S.tauxAide),
        // Q416 (Red) : au bout de combien de temps dire « plateau »
        h('span.etiquette', S.plateauApres), roueEnLigne(S.plateauApres, [{ valeurs: nombres(...N.PLATEAU_BORNES, 1, S.semaines), choix: plateau }], ([v]) => { plateau = Number(v); }, { nom: 'plateau' }), h('span.petit', S.plateauAide),
        boiteApercu);
      apercu();
    };
    dessiner();
    const garder = async () => {
      const p = monProfil(), v = { regleNiveau: structuredClone(r), plateauSemaines: plateau };
      if (p) await changer(p, v); else await ajouter('profil', v);
      fermer(); ici(); message(S.regleGardee);
    };
    return [h('p.petit', { style: 'margin:0;line-height:1.45' }, S.regleAide), zone, h('p.petit', { style: 'margin:0' }, S.regleRecalcul),
      h('button.btn', { on: { click: () => { r.bloc = { ...N.REGLE }; r.voie = { ...N.REGLE }; plateau = N.PLATEAU; dessiner(); } } }, S.regleDefaut), h('button.btn.principal', { on: { click: garder } }, T.enregistrer)];
  });
}

// ---- Les 4 chiffres ----

/** @param {ReturnType<typeof analyse>} x @param {number} de @param {number} a @param {Quoi} quoi */
function cartesChiffres(x, de, a, quoi) {
  const l = x.notes.filter(n => !n.comp && (quoi === 'falaise' ? n.falaise : !n.falaise && n.d === quoi));
  const c = N.chiffres(x.faits, l, de, a), p = N.avant(x.faits, de, a), av = p && etat.sorte !== 'tout' ? N.chiffres(x.faits, l, p.de, p.a) : null;
  /** @param {string} nom @param {string} v @param {string} lib @param {string|false|null} delta @param {boolean} [gris] */
  const tuile = (nom, v, lib, delta, gris) => h('div.tuile-chiffre', { 'data-chiffre': nom, class: gris ? 'grise' : '' }, h('b', v), h('span', lib), delta ? h('span.delta', delta) : null);
  const dS = av ? Math.round(c.parSemaine * 10) / 10 - Math.round(av.parSemaine * 10) / 10 : 0, dT = av ? c.temps - av.temps : 0;
  const reussite = c.essais >= 10, dR = av && av.essais >= 10 && reussite ? Math.round(c.reussite * 100) - Math.round(av.reussite * 100) : null;
  const pct = av && av.charge ? Math.round((c.charge / av.charge - 1) * 100) : null, estimee = c.estimees > 1 / 3;
  return [h('div.tuiles-chiffres', { 'data-nom': 'chiffres' },
    tuile('seances', un(c.parSemaine), S.seancesSem(un(c.parSemaine)), av && signe(Math.round(dS * 10), un(Math.abs(dS)))),
    tuile('temps', hm(c.temps), S.tempsSem, av && signe(Math.round(dT / 60_000), hm(Math.abs(dT)))),
    tuile('reussite', c.essais ? `${Math.round(c.reussite * 100)}\u00A0%` : '—', S.reussite[quoi], !reussite ? S.peu : dR === null ? null : dR ? S.points(dR) : '=', !reussite),
    tuile('charge', milliers(c.charge), S.chargeSem, estimee ? S.estimee : pct === null ? null : `${signe(pct, `${Math.abs(pct)}\u00A0%`)}, ${S.mots[N.ecart(c.charge, av?.charge ?? 0)]}`, estimee)),
  etat.sorte !== 'tout' && h('p.petit', { style: 'margin:0', 'data-nom': 'compare' }, av ? S.compare[etat.sorte] : S.sansAvant)];
}

// ---- Mes semaines ----

/** @param {ReturnType<typeof analyse>} x @param {number} de @param {number} a @param {() => void} ici */
function carteSemaines(x, de, a, ici) {
  const { pas, barres } = N.barres(x.faits, de, a);
  const k = etat.mesure;
  const total = (/** @type {typeof barres[number]} */ b) => Object.values(b[k]).reduce((s, v) => s + v, 0);
  const max = Math.max(1, ...barres.map(total));
  // la moyenne laisse de côté la barre en cours, qui n'est pas finie (B5)
  const finies = barres.length > 1 && (barres.at(-1)?.a ?? 0) > a ? barres.slice(0, -1) : barres;
  const moyenne = finies.reduce((s, b) => s + total(b), 0) / Math.max(1, finies.length);
  const ORDRE = ordre(), presentes = ORDRE.filter(q => barres.some(b => b.temps[q] !== undefined));
  const r = N.regularite(x.faits, de, a), estimees = N.entre(x.faits, de, a).filter(y => !y.hors);
  const quand = (/** @type {typeof barres[number]} */ b) => pas === 'semaine' ? dates(b.de, b.a) : premierDuMois(date(b.de, pas === 'mois' ? { month: 'long', year: 'numeric' } : { year: 'numeric' }));
  const detail = h('p.petit.detail-barre', { role: 'status' });
  const montrer = () => { const b = barres[etat.barre]; detail.textContent = b ? S.detail(quand(b), b.n, hm(Object.values(b.temps).reduce((s, v) => s + v, 0)), milliers(Object.values(b.charge).reduce((s, v) => s + v, 0))) : S.toucheBarre; graphe.querySelectorAll('.col-stat').forEach((e, i) => e.classList.toggle('choisie', i === etat.barre)); };
  const graphe = h('button.graphe-semaines', { 'aria-label': S.barreAria, on: { click: (/** @type {MouseEvent} */ e) => { const g = graphe.getBoundingClientRect(); etat.barre = e.detail === 0 ? (etat.barre + 1) % barres.length : Math.max(0, Math.min(barres.length - 1, Math.floor((e.clientX - g.left) / g.width * barres.length))); montrer(); } } },
    h('span.moyenne-stat', { style: `bottom:${Math.min(100, moyenne / max * 100).toFixed(1)}%` }),
    ...barres.map(b => h('span.col-stat', total(b) ? h('span.pile-stat', { style: `height:${Math.max(3, total(b) / max * 100).toFixed(1)}%` }, ...ORDRE.filter(q => b[k][q]).reverse().map(q => h('span', { class: classeAct(q), style: `flex-grow:${b[k][q]}` }))) : h('span.pile-stat.rien'))));
  montrer();
  const milieu = barres[Math.floor(barres.length / 2)];
  const axe = (/** @type {typeof barres[number]} */ b) => pas === 'semaine' ? jm(b.de) : date(b.de, pas === 'mois' ? { month: 'short', year: '2-digit' } : { year: 'numeric' });
  return h('section.carte', { 'data-nom': 'semaines' }, tete(pas === 'semaine' ? S.mesSemaines : pas === 'mois' ? S.mesMois : S.mesAnnees, (r.collees > 0 || r.chargees > 0) && r.recente && pastilleMot('surveiller'), [...S.semainesAide, S.estimees(estimees.filter(y => y.estimee).length, estimees.length)]),
    h('div.segments', { role: 'group', 'aria-label': S.mesSemaines }, ...(/** @type {const} */ (['temps', 'charge'])).map(q => h('button', { 'aria-pressed': String(k === q), on: { click: () => { etat.mesure = q; ici(); } } }, S[q]))),
    graphe, h('div.axe-stat', { 'aria-hidden': 'true' }, h('span', axe(barres[0])), barres.length > 4 && h('span', axe(milieu)), barres.length > 1 && h('span', axe(barres[barres.length - 1]))),
    h('div.legende-stat', ...presentes.map(q => h('span', h('span.carre', { class: classeAct(q) }), nomAct(q)))), detail,
    h('p.phrase-stat', S.pointilles, h('b', S.regulier(r.avec, r.total)), S.regulierFin, r.pause.jours >= 2 ? S.pause(r.pause.jours, date(r.pause.debut, new Date(r.pause.debut).getFullYear() === new Date(a).getFullYear() ? { month: 'long' } : { month: 'long', year: 'numeric' })) : S.sansPause),
    r.collees > 0 && h('p.phrase-stat', S.collees(r.collees)), r.chargees > 0 && h('p.phrase-stat', S.chargees(r.chargees)));
}

// ---- Mon plan ----

/** @param {ReturnType<typeof analyse>} x @param {number} de @param {number} a */
function cartePlan(x, de, a) {
  const r = N.respect(mesPrevues(), x.faits, de, a);
  const raisons = r.raisons.map(([k, n]) => `${(k || S.sansRaison).toLowerCase()} ${n}`).join(' · ');
  return h('section.carte', { 'data-nom': 'plan' }, tete(S.monPlan, r.total ? pastilleMot(r.mot) : null, S.planAide),
    r.total ? h('span.grand-stat', h('b', S.surPrevues(r.faites, r.total)), ` ${S.prevuesFaites}`) : h('p.phrase-stat', S.rienPrevu),
    r.total > 0 && h('span.barre-obj.epaisse', h('span', { style: `width:${Math.round(r.faites / r.total * 100)}%` })),
    h('p.phrase-stat', ...[r.sautees > 0 && S.sautees(r.sautees, raisons), r.pasFaites > 0 && S.pasFaites(r.pasFaites), r.total > 0 && r.enPlus > 0 && S.enPlus(r.enPlus), r.etapes !== null && S.etapes(Math.round(r.etapes * 100))].filter(Boolean).flatMap((t, i) => i ? [h('br'), String(t)] : [String(t)])));
}

// ---- Bloc, voie ou falaise ----

const pasAssez = () => h('span.mot.gris', T.mots.gris);
/** Une ligne « nom, barre, valeur ». @param {string} lib @param {number|null} part @param {string} droite @param {string} [sous] @param {string} [classe] */
const ligneBarre = (lib, part, droite, sous = '', classe = '') => h('div.ligne-barre', { class: classe }, h('span.lib', lib), h('span.barre-obj', part !== null && h('span', { style: `width:${Math.round(part * 100)}%` })), h('b', droite), sous && h('span.petit', sous));

/** @param {ReturnType<typeof analyse>} x @param {Quoi} quoi @param {number} de @param {number} a @param {() => void} ici @returns {Array<Node|false>} */
function cartesGrimpe(x, quoi, de, a, ici) {
  const dehors = quoi === 'falaise', lieu = dehors ? 'falaise' : 'salle';
  const aVoies = dehors && x.notes.some(n => n.falaise && n.d === 'voie'), aBlocs = dehors && x.notes.some(n => n.falaise && n.d === 'bloc');
  const d = dehors ? (aVoies && aBlocs ? etat.dehors : aBlocs ? 'bloc' : 'voie') : quoi;
  const tous = N.essaisDe(x.notes, d, lieu), l = N.entre(tous, de, a);
  const niveau = N.connuA(x.chrono(d, lieu), a), cotes = COMMUNE[d], voie = d === 'voie', classe = dehors ? 'falaise' : d;
  const journees = new Set(l.map(n => minuit(n.t))).size;
  const debut = dehors && [aVoies && aBlocs && h('div.segments', { role: 'group', 'aria-label': S.falaise }, ...(/** @type {const} */ (['voie', 'bloc'])).map(k => h('button', { 'aria-pressed': String(d === k), on: { click: () => { etat.dehors = k; ici(); } } }, k === 'voie' ? S.voies : S.blocs))),
    h('p.petit', { style: 'margin:0', 'data-nom': 'falaise-resume' }, (voie ? S.dehorsVoies : S.dehorsBlocs)(journees, l.length), !aBlocs && S.blocsAussi)];
  if (!l.length) return [...(debut || []), h('section.carte', { 'data-nom': 'rien' }, h('p.phrase-stat', S.rienIci))];

  // la pyramide
  const p = N.pyramide(l, d), large = Math.max(1, ...p.lignes.map(y => y.essayes)), lib = dehors && !voie ? 'bloc' : quoi;
  const pyramide = h('section.carte', { 'data-nom': 'pyramide' }, tete(S.pyramide, null, S.pyramideAide),
    h('div.pyramide', { class: classe }, ...p.lignes.map(y => h('div.ligne-pyramide', h('b', y.cote), h('span.zone-pyramide', h('span.barre-pyramide', { style: `width:${Math.max(6, y.essayes / large * 100).toFixed(1)}%` }, h('span', { style: `width:${Math.round(y.reussis / y.essayes * 100)}%` }))), h('span', S.surX(y.reussis, y.essayes))))),
    p.lignes.length > 0 && h('div.legende-stat', h('span', h('span.carre', { class: classe }), S.reussis[lib]), h('span', h('span.carre.pale', { class: classe }), S.essayes[lib])),
    p.sansBloc > 0 && h('span.petit', S.sansBloc(p.sansBloc)));

  // en falaise : à vue, flash, après travail
  const s = dehors ? N.commentReussi(mesReussites(), coffre.trouver, d, de, a) : null;
  const reussies = s ? s['a-vue'] + s.flash + s.premier + s.travail : 0;
  const comment = s && h('section.carte', { 'data-nom': 'comment' }, tete(S.comment, null, S.commentAide),
    ...(reussies ? (/** @type {const} */ (['a-vue', 'flash', 'premier', 'travail'])).filter(k => k !== 'premier' || s.premier).map(k => ligneBarre(S.styles[k], s[k] / reussies, String(s[k]), '', 'falaise large')) : [h('p.phrase-stat', S.aucuneReussie)]),
    s.moulinette > 0 && h('p.phrase-stat', S.moulinettes(s.moulinette)));

  // l'intensité : les 4 dernières semaines contre la période ; si la période est courte, contre les 4 semaines d'avant
  const pauses = (/** @type {string} */ id) => { const e = coffre.trouver(id); return e ? lire(e, 'pauses', /** @type {Array<{debut: number, fin?: number}>} */ ([])) : []; };
  const mois = 28 * JOUR, courte = a - de <= mois + JOUR;
  const i = N.intensite(l, niveau, pauses), autre = N.intensite(courte ? N.entre(tous, de - mois, de) : N.entre(tous, a - mois, a), niveau, pauses);
  const m = courte ? N.motIntensite(i, autre) : N.motIntensite(autre, i);
  const nb = (/** @type {number} */ v) => v >= 10 ? String(Math.round(v)) : un(v), minutes = (/** @type {number|null} */ v) => v === null ? '' : S.min(Math.max(1, Math.round(v / 60_000))), pc = (/** @type {number|null} */ v) => v === null ? '' : `${Math.round(v * 100)}\u00A0%`;
  const phrase = S.habitude(nb(autre.parSeance), pc(autre.dure), minutes(autre.entre));
  const intensite = h('section.carte', { 'data-nom': 'intensite', class: i.assez ? '' : 'peu' }, tete(S.intensite, m === 'gris' ? pasAssez() : mot(S.motsIntensite[m]), S.intensiteAide),
    h('div.trois-stat', h('span', h('b', nb(i.parSeance)), dehors ? S.parJournee : S.parSeance), h('span', h('b', pc(i.dure) || '—'), S.plusDur(niveau >= 0 ? cotes[niveau] : '')), h('span', h('b', minutes(i.entre) || '—'), S.entreDeux)),
    h('p.phrase-stat', autre.essais ? (courte ? S.avant4 : S.recent)(phrase) : S.sansHabitude));

  // les inclinaisons
  const c = N.inclinaisons(l, niveau), nomI = (/** @type {string} */ k) => INCLINAISONS[/** @type {'dalle'} */ (k)]?.nom ?? k;
  const floues = c.lignes.filter(y => y.part === null).map(y => nomI(y.k));
  const inclinaisons = h('section.carte', { 'data-nom': 'inclinaisons' }, tete(S.inclinaisons, !c.assez ? pasAssez() : c.faible ? mot(S.faible(nomI(c.faible)), 'surveiller') : mot(S.equilibre), S.inclAide),
    niveau < 0 ? h('p.phrase-stat', S.sansNiveau) : !c.lignes.length ? h('p.phrase-stat', S.sansIncl) : h('span.petit', S.autour(cotes[Math.max(0, niveau - 1)], cotes[Math.min(cotes.length - 1, niveau + 1)])),
    ...c.lignes.map(y => ligneBarre(nomI(y.k), y.part, y.part === null ? '—' : pc(y.part), S.nEssais(y.essais), y.k === c.faible ? 'faible' : 'bonne')),
    floues.length > 0 && h('p.phrase-stat', S.pasAssezIncl(floues.join(', '), voie)), c.premier && h('p.phrase-stat', S.premierCoup(c.premier.ok, c.premier.sur)));

  // les causes d'échec
  const q = N.causes(l), plus = Math.max(1, ...q.lignes.map(y => y[1]));
  const causes = h('section.carte', { 'data-nom': 'causes' }, tete(S.causes, q.assez ? null : pasAssez(), S.causesAide),
    ...(q.assez ? q.lignes.map(([k, n]) => ligneBarre(T.bilan.causes[/** @type {'bras'} */ (k)] ?? k, n / plus * .9, String(n), '', 'large neutre')) : []), h('p.phrase-stat', (q.assez ? S.causesNotees : S.causesPeu)(q.notees, q.echecs)));
  return [...(debut || []), pyramide, ...(comment ? [comment] : []), intensite, inclinaisons, causes].filter(y => y instanceof Node);
}

// ---- Choisir une période (St4) ----

/** @param {() => void} ici */
function choisirPeriode(ici) {
  const auj = minuit(Date.now()), premier = analyse().faits[0]?.t ?? auj, mois = moisSaison();
  const p = periode();
  /** @typedef {{id: string, nom: string, sous: string, de: number, au: number}} Choix */
  const cycles = mesCycles().filter(c => genreCycle(c) !== 'avenir').reverse().map(c => { const de = Number(lire(c, 'debut', 0)), au = plusJours(finCycle(c), -1); return /** @type {Choix} */ ({ id: c.id, nom: nomCycle(c), sous: dates(de, plusJours(au, 1)) + (genreCycle(c) === 'encours' ? S.enCours : ''), de, au }); });
  /** @type {Choix[]} */
  const saisons = [];
  for (let n = saisonDe(auj, mois).nom; ; n--) { const s = saisonNommee(n, mois); saisons.push({ id: `s${n}`, nom: T.cap.saison(n), sous: S.dates(date(s.debut, { month: 'short', year: 'numeric' }), date(plusJours(s.fin, -1), { month: 'short', year: 'numeric' })) + (s.fin > auj ? S.enCours : ''), de: s.debut, au: plusJours(s.fin, -1) }); if (s.debut <= premier || saisons.length > 80) break; }
  const v = { id: '', nom: '', de: minuit(p.de), au: minuit(p.a - 1) };
  const deja = etat.sorte === 'choisir' && [...cycles, ...saisons].find(c => c.de === etat.choix?.de && plusJours(c.au, 1) === etat.choix?.a);
  if (deja) Object.assign(v, deja);
  /** @type {Set<string>} */
  const ouverts = new Set();
  panneau(S.choisirTitre, fermer => {
    const zone = h('div.zone-regle'), err = h('p.erreur', { role: 'alert' });
    const dessiner = () => {
      /** @param {string} titre @param {Choix[]} l */
      const groupe = (titre, l) => { const vus = ouverts.has(titre) ? l : l.slice(0, 3); return l.length ? [h('span.etiquette', titre), ...vus.map(c => h('button.choix-periode', { 'aria-pressed': String(v.id === c.id), on: { click: () => { Object.assign(v, c); err.textContent = ''; dessiner(); } } }, h('span', h('b', c.nom), h('span.petit', c.sous)), v.id === c.id && h('span', { 'aria-hidden': 'true' }, '✓'))), l.length > vus.length && h('button.btn.petit-btn', { on: { click: () => { ouverts.add(titre); dessiner(); } } }, S.autres(l.length - vus.length))] : []; };
      const jour = (/** @type {'de'|'au'} */ k, /** @type {string} */ lib) => { const c = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'date', value: iso(v[k]), 'aria-label': lib, on: { change: () => { if (c.value) { v[k] = depuisIso(c.value); v.id = ''; v.nom = ''; zone.querySelectorAll('.choix-periode').forEach(b => b.setAttribute('aria-pressed', 'false')); } } } })); return h('label.champ', { style: 'flex:1' }, lib, c); };
      zone.replaceChildren(...[...groupe(S.mesCycles, cycles), ...groupe(S.mesSaisons, saisons), h('span.etiquette', S.deA), h('div.rangee.deux-dates', jour('de', S.du), jour('au', S.au))].filter(n => n instanceof Node));
    };
    dessiner();
    return [zone, err, h('p.petit', { style: 'margin:0' }, S.compareA), h('button.btn.principal', { 'data-nom': 'afficher-periode', on: { click: () => {
      if (v.au < v.de) { err.textContent = S.datesFausses; return; }
      if (v.de > auj) { err.textContent = S.dansLeFutur; return; }
      etat.sorte = 'choisir'; etat.choix = { de: v.de, a: plusJours(v.au, 1), nom: v.nom }; etat.barre = -1; fermer(); ici();
    } } }, S.afficher)];
  });
}

// ---- La carte de Moi ----

/** Le résumé pour Moi : un mot et une phrase, sur 3 mois. @returns {{mot: string, phrase: string}} */
export function resumeStats() {
  const x = analyse();
  if (!x.faits.length) return { mot: '', phrase: S.carteVide };
  const { de, a } = N.periodeDe('3m', x.faits[0].t), pratique = quoiPratique(x);
  const c = N.chiffres(x.faits, [], de, a), debut = `${un(c.parSemaine)} ${S.seancesSem(un(c.parSemaine))}`;
  if (!pratique.length) return { mot: '', phrase: `${debut}.` };
  const quoi = principale(x, de, a, pratique), d = quoi === 'bloc' ? 'bloc' : 'voie', lieu = quoi === 'falaise' ? 'falaise' : 'salle';
  const ch = x.chrono(d, lieu), e = N.etatNiveau(ch, de, a, N.plateauDe(monProfil())), i = N.inclinaisons(N.entre(N.essaisDe(x.notes, d, lieu), de, a), N.connuA(ch, a));
  const niveau = e.cote ? `${S.carteNiveau(S[quoi], e.cote)} ${e.mot === 'ancien' ? S.auLe(jm(e.derniere)) : S.depuis(jm2(e.depuis, a))}` : '';
  return { mot: e.mot === 'ancien' ? 'gris' : e.mot, phrase: [niveau, debut, i.faible ? S.faible(INCLINAISONS[/** @type {'dalle'} */ (i.faible)].nom) : ''].filter(Boolean).join(' · ') + '.' };
}
