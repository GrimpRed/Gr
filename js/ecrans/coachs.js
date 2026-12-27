// Data › Mes coachs (Gᴿ 1.4, Q242, Q270, Q406 à Q409, toile page 27, Co1 à Co3) : les périodes, trois côte à côte, ce qui
// fausse la comparaison, et la fiche de chaque coach. Des faits, jamais un verdict. Le ressenti et « Ma note » restent
// dans l'app : ils n'entrent ni dans un fichier partagé, ni dans le bilan PDF.

import { h, afficher, panneau, message, picto } from './dom.js';
import { T } from '../textes.js';
import * as coffre from '../stockage/coffre.js';
import { ajouter, changer, supprimer, monCarnet } from '../session.js';
import { lire } from '../noyau/modele.js';
import { hm, JOUR } from '../noyau/calculs.js';
import { etatCycle, finCycle, minuit } from '../noyau/plan.js';
import { etatObjectif } from '../noyau/cap.js';
import { valeurs } from '../noyau/capacites.js';
import * as K from '../noyau/coachs.js';
import { contexte, ficheObjectif } from './cap.js';
import { ficheCycle } from './assistant.js';
import { date, mesCoachs, mesCycles, mesEpisodes, mesMesures, mesObjectifs, mesPrevues, mesSeances, mesTests, nomCycle, prevuesDu, sousObjectif, touteLaCarriere } from './plancommun.js';
import { analyse, info, jma, monProfil, un } from './stats.js';
import { depuisIso } from './prevue.js';
import { champDate } from './champdate.js';
import { ICO } from './tuiles.js';

/** @typedef {import('../noyau/modele.js').Element} Element */
/** @typedef {import('../noyau/coachs.js').Periode} Periode */

const C = T.coachs;
/** Les périodes comparées et le test choisi, gardés tant que l'app tourne. */
const etat = { choisies: /** @type {string[]|null} */ (null), test: '', tous: false };
/** Combien de coachs se voient d'abord. */
const DERNIERS = 3;

const mesPeriodes = () => coffre.liste('periode').filter(p => p.carnet === monCarnet());
/** Nom d'un coach, même retiré. @param {string} id */
const nomDe = (id) => { const c = coffre.trouver(id); return c ? String(lire(c, 'nom', '')) || T.plan.sansNomCoach : T.plan.sansNomCoach; };
const nomPeriode = (/** @type {Periode} */ p) => p.coach ? nomDe(p.coach) : C.SansCoach;
const moisAn = (/** @type {number} */ t) => date(t, { month: 'short', year: 'numeric' });
/** « sept. 2022 à juin 2024 », « depuis janv. 2026 », « août 2026 ». @param {Periode} p */
const duAu = (p) => { const f = p.a - JOUR / 2; return p.enCours ? C.depuis(moisAn(p.de)) : moisAn(p.de) === moisAn(f) ? moisAn(p.de) : `${moisAn(p.de)} à ${moisAn(f)}`; };
/** 1.8 (STYLE-FINAL §5) : la couleur dit « maintenant » ou « avant », jamais qui ; deux beiges en alternance, pour séparer les voisins. @param {string} id */
const teinteDe = (id) => {
  if (!id) return 'sans';
  const l = lesPeriodes().filter(p => p.coach);
  if (l.some(p => p.coach === id && p.enCours && p.de <= Date.now())) return 'maintenant';
  return [...new Set(l.map(p => p.coach))].indexOf(id) % 2 ? 'avant pair' : 'avant';
};
const rond = (/** @type {string} */ id) => h('span.rond-coach', { class: teinteDe(id), 'aria-hidden': 'true' }, nomDe(id).trim().slice(0, 1).toUpperCase());

/** Les périodes, trous compris. */
function lesPeriodes() { return K.toutes(mesPeriodes(), analyse().faits[0]?.t ?? 0); }

/** @param {HTMLElement} racine @param {() => void} retour */
export function ecranCoachs(racine, retour) {
  const ici = () => ecranCoachs(racine, retour);
  touteLaCarriere('[data-nom="coachs"]', ici);
  const l = lesPeriodes(), coachs = mesCoachs();
  afficher(racine, h('section.ecran', { 'data-nom': 'coachs', 'data-ecran': 'coachs' },
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('h1', C.titre),
      h('button.icone', { 'aria-label': C.nouvelle, 'data-nom': 'nouvelle-periode', on: { click: () => panneauPeriode({}, ici) } }, '+')),
    h('div.contenu',
      !l.length && h('section.vide', h('b', C.vide), h('span', C.videAide), h('button.btn.principal', { on: { click: () => panneauPeriode({}, ici) } }, C.ajouterPeriode)),
      l.length > 0 && frise(l), listeCoachs(racine, coachs, l, ici), ...(l.length ? cartesComparaison(l, ici) : []))));
}
/** « Mes coachs », sous la frise : les trois derniers, puis « Voir les autres ». @param {HTMLElement} racine @param {Element[]} coachs @param {Periode[]} l @param {() => void} ici */
function listeCoachs(racine, coachs, l, ici) {
  if (!coachs.length) return null;
  const tries = [...coachs].sort((a, b) => dernier(b.id, l) - dernier(a.id, l)), vus = etat.tous ? tries : tries.slice(0, DERNIERS);
  return h('section.carte', { 'data-nom': 'mes-coachs' }, h('h2', C.mesCoachs, coachs.length > DERNIERS && h('span.petit', String(coachs.length))), h('div.lignes.lignes-plates', ...vus.map(c => {
    const ps = l.filter(p => p.coach === c.id), p = ps.at(-1), n = K.programmesDe(mesCycles(), c.id).length;
    return h('button.ligne', { 'data-coach': String(lire(c, 'nom', '')), on: { click: () => ficheCoach(racine, c.id, ici) } }, rond(c.id), h('span.lib', nomDe(c.id), h('span.petit', [p ? C.cadres[/** @type {'club'} */ (p.cadre)] ?? '' : '', p ? duAu(p) : C.aPreciser, n ? C.nProgrammes(n) : ''].filter(Boolean).join(' · '))), h('span.val', '›'));
  })), tries.length > vus.length && h('button.btn', { 'data-nom': 'autres-coachs', on: { click: () => { etat.tous = true; ici(); } } }, C.voirAutres(tries.length - vus.length)));
}
/** @param {string} id @param {Periode[]} l */
const dernier = (id, l) => Math.max(0, ...l.filter(p => p.coach === id).map(p => p.a));

/** « Mes périodes » : à l'échelle du temps, une rangée de plus quand elles se chevauchent. @param {Periode[]} l */
function frise(l) {
  const de = Math.min(...l.map(p => p.de)), a = Math.max(...l.map(p => p.a)), large = a - de;
  const x = (/** @type {number} */ t) => (t - de) / large * 100;
  const rs = K.rangees(l).map(r => h('div.rangee-frise', ...r.map(p => {
    const w = Math.max(p.coach ? 4 : 1, x(p.a) - x(p.de)), nom = p.coach ? nomDe(p.coach) : C.sansCoach, tient = w > nom.length * 2.1 + 3;
    return h('span', { class: teinteDe(p.coach), title: nom, style: `left:${Math.min(x(p.de), 96).toFixed(2)}%;width:calc(${w.toFixed(2)}% - 2px)` }, tient && p.coach ? nom : '');
  })));
  const sortes = new Set(l.map(p => teinteDe(p.coach).split(' ')[0]));
  return h('section.carte', { 'data-nom': 'frise' }, h('h2', C.mesPeriodes), h('div.frise-coachs', { role: 'img', 'aria-label': l.map(p => `${nomPeriode(p)}, ${duAu(p)}`).join(' ; ') }, ...rs),
    h('div.axe-stat', { 'aria-hidden': 'true' }, h('span', moisAn(de)), h('span', a > Date.now() ? C.aujourdhui : moisAn(a - JOUR))),
    h('div.legende-stat', ...(/** @type {const} */ (['maintenant', 'avant', 'sans'])).filter(k => sortes.has(k)).map(k => h('span', h('span.carre', { class: k }), C.quand[k]))));
}

/** @param {Periode[]} l @param {() => void} ici @returns {Node[]} */
function cartesComparaison(l, ici) {
  const parties = l.filter(p => p.de < Date.now());
  if (!parties.length) return [];
  const gardees = (etat.choisies ?? []).filter(i => parties.some(p => p.id === i));
  const ids = gardees.length ? gardees : K.parDefaut(parties);
  const ps = parties.filter(p => ids.includes(p.id));
  const x = analyse(), mesures = mesMesures(), tests = mesTests();
  const test = tests.find(t => t.nom === etat.test) ?? K.testParDefaut(tests, mesures, ps);
  const dg = String(lire(/** @type {any} */ (monProfil() ?? { champs: {} }), 'debutGrimpe', '')), debutGrimpe = /^\d{4}-\d{2}$/.test(dg) ? depuisIso(`${dg}-01`) : 0;
  const donnees = { bloc: x.chrono('bloc', 'salle'), voie: x.chrono('voie', 'salle'), faits: x.faits, prevues: mesPrevues(), mesures, episodes: mesEpisodes(), cycles: mesCycles(), debutGrimpe, test, toutes: l };
  const fs = ps.map(p => ({ p, f: K.faitsPeriode(p, donnees) }));
  const L = C.lignes;
  /** @param {string} nom @param {string} lib @param {(f: ReturnType<typeof K.faitsPeriode>) => string|null|Array<Node|string>} f */
  const ligne = (nom, lib, f) => {
    const vals = fs.map(y => f(y.f));
    if (vals.every(v => v === null)) return null;
    return h('div.ligne-comparer', { role: 'row', 'data-ligne': nom }, h('span.lib', { role: 'rowheader' }, lib), ...vals.map(v => h('span.valeur', { role: 'cell' }, h('b', ...(v === null ? ['—'] : Array.isArray(v) ? v.slice(0, 1) : [v])), Array.isArray(v) && v.slice(1))));
  };
  const niveau = (/** @type {{crans: number, parMois: number, courte: boolean}|null} */ n) => n && [C.crans(n.crans), h('span.petit', { class: n.courte ? 'gris' : '' }, C.parMois(`${n.parMois < 0 ? '−' : ''}${un(Math.abs(n.parMois))}`))];
  const pct = (/** @type {number} */ v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)}\u00A0%`;
  const avecValeurs = tests.filter(t => valeurs(t.nom, mesures).length > 1);
  const choisirTest = () => panneau(C.choisirTest, fermer => [h('div.lignes', ...avecValeurs.map(t => h('button.ligne', { 'aria-pressed': String(t.nom === test?.nom), on: { click: () => { etat.test = t.nom; fermer(); ici(); } } }, h('span.lib', t.nom), t.nom === test?.nom && h('span.val', '✓'))))]);
  const table = h('div.comparer', { role: 'table', 'aria-label': C.coteACote, style: `--n:${ps.length}` },
    h('div.ligne-comparer.noms', { role: 'row' }, ...ps.map(p => h('span.valeur', { role: 'columnheader' }, h('b.nom-col', p.coach ? C.avecNom(nomPeriode(p)) : C.seul), h('span.petit', duAu(p))))),
    ...[ligne('duree', L.duree, f => C.duree(f.jours)), ligne('bloc', L.bloc, f => niveau(f.bloc)), ligne('voie', L.voie, f => niveau(f.voie)),
      test && ligne('test', L.test(test.nom), f => f.test === null ? null : pct(f.test)),
      ligne('seances', L.seances, f => f.seances === null ? null : un(f.seances)), ligne('temps', L.temps, f => f.temps === null ? null : hm(f.temps)),
      ligne('plan', L.plan, f => f.plan === null ? null : `${Math.round(f.plan * 100)}\u00A0%`), ligne('blessures', L.blessures, f => f.blessures === null ? null : String(f.blessures)), ligne('ressenti', L.ressenti, f => f.ressenti === null ? null : C.surCinq(un(f.ressenti)))].filter(n => n instanceof Node));
  const phrase = (/** @type {ReturnType<typeof K.faitsPeriode>['fausse'][number]} */ z) => z.code === 'blessure' ? C.fausse.blessure(z.n ?? 1) : z.code === 'chevauche' && z.avec ? C.fausse.chevauche(nomPeriode(z.avec), z.avec.enCours ? '' : ` (${C.cadres[/** @type {'club'} */ (z.avec.cadre)]}, ${duAu(z.avec)})`) : String(C.fausse[/** @type {'courte'} */ (z.code)]);
  const fausses = fs.filter(y => y.f.fausse.length);
  return [h('section.carte', { 'data-nom': 'cote-a-cote' }, h('div.tete-stat', h('b', C.coteACote), info(C.coteACote, C.aide)),
    parties.length > 1 && h('button.ligne.choix-comparer', { 'data-nom': 'choisir-periodes', on: { click: () => choisirPeriodes(parties, ps.map(p => p.id), ici) } }, h('span.lib', C.comparees), h('span.val', C.nSur(ps.length, parties.length)), h('span.val', '›')), table,
    test && avecValeurs.length > 1 && h('button.ligne.choix-comparer', { 'data-nom': 'choisir-test', on: { click: choisirTest } }, h('span.lib', C.choisirTest), h('span.val', test.nom), h('span.val', '›'))),
  ...(fausses.length ? [h('section.carte.carte-fausse', { 'data-nom': 'fausse' }, h('h2', C.fausseTitre), ...fausses.map(y => h('span', h('b', nomPeriode(y.p)), ` : ${y.f.fausse.map(phrase).join(', ')}.`)), h('span.petit', C.pasUnJugement))] : [])];
}

/** Choisir jusqu'à trois périodes. @param {Periode[]} l @param {string[]} ids @param {() => void} ici */
function choisirPeriodes(l, ids, ici) {
  const v = new Set(ids);
  panneau(C.comparees, fermer => {
    const zone = h('div.lignes'), err = h('p.erreur', { role: 'alert' });
    const dessiner = () => zone.replaceChildren(...[...l].reverse().map(p => h('button.ligne', { role: 'checkbox', 'aria-checked': String(v.has(p.id)), on: { click: () => { err.textContent = ''; if (v.has(p.id)) v.delete(p.id); else if (v.size >= 3) { err.textContent = C.troisAuPlus; return; } else v.add(p.id); dessiner(); } } },
      h('span.case-periode', { 'aria-hidden': 'true' }, v.has(p.id) ? '✓' : ''), h('span.lib', nomPeriode(p), h('span.petit', [C.cadres[/** @type {'club'} */ (p.cadre)] ?? '', duAu(p)].filter(Boolean).join(' · '))))));
    dessiner();
    return [h('p.petit', { style: 'margin:0' }, C.comparerAide), zone, err, h('button.btn.principal', { on: { click: () => { etat.choisies = v.size ? [...v] : null; fermer(); ici(); } } }, C.appliquer)];
  });
}

/**
 * Une période, nouvelle ou à modifier (Co3). @param {{periode?: Element, coach?: string, debut?: number}} o @param {() => void} apres
 */
function panneauPeriode(o, apres) {
  const p = o.periode, coachs = mesCoachs();
  const v = { coach: p ? String(lire(p, 'coach', '')) : o.coach ?? (coachs.length ? '' : '+'), nom: '', cadre: p ? String(lire(p, 'cadre', 'autre')) : 'club', debut: p ? Number(lire(p, 'debut', 0)) : o.debut ?? 0, fin: p ? Number(lire(p, 'fin', 0)) : 0, objectifs: new Set(p ? lire(p, 'objectifs', /** @type {string[]} */ ([])) : []) };
  const objectifs = mesObjectifs().filter(x => v.objectifs.has(x.id) || !lire(x, 'abandonne', false)).sort((a, b) => Number(lire(b, 'debut', 0)) - Number(lire(a, 'debut', 0)));
  panneau(p ? C.modifier : C.nouvelle, fermer => {
    const err = h('p.erreur', { role: 'alert' });
    const nom = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'text', maxlength: 60, autocomplete: 'off', 'aria-label': C.sonNom, on: { input: () => { v.nom = nom.value; } } }));
    const champNom = h('label.champ', C.sonNom, nom), puces = h('div.filtres', { role: 'group', 'aria-label': C.coach }), cadres = h('div.segments', { role: 'group', 'aria-label': C.cadre }), temps = h('div.rappel.meme-temps', { role: 'status' }), cases = h('div.lignes.lignes-plates');
    const jour = (/** @type {'debut'|'fin'} */ k, /** @type {string} */ lib) => { const c = champDate({ valeur: v[k], aria: lib, change: t => { v[k] = t; meme(); }, ...(k === 'debut' ? { repos: () => minuit(Date.now()) } : {}) }); return h('label.champ', { style: 'flex:1' }, lib, c); };
    const meme = () => { const q = v.debut ? K.chevauchent({ de: v.debut, a: v.fin ? v.fin + JOUR : Infinity, id: p?.id }, lesPeriodes()) : []; temps.hidden = !q.length; temps.textContent = q.length ? C.chevauche([...new Set(q.map(nomPeriode))].join(', ')) : ''; };
    const dessiner = () => {
      const puce = (/** @type {string} */ k, /** @type {string} */ lib) => h('button.puce', { 'aria-pressed': String(v.coach === k), on: { click: () => { v.coach = k; dessiner(); if (k === '+') nom.focus(); } } }, lib);
      puces.replaceChildren(...coachs.map(c => puce(c.id, nomDe(c.id))), puce('+', C.nouveau));
      champNom.hidden = v.coach !== '+';
      cadres.replaceChildren(...K.CADRES.map(k => h('button', { 'aria-pressed': String(v.cadre === k), on: { click: () => { v.cadre = k; dessiner(); } } }, C.cadresBoutons[k])));
      cases.replaceChildren(...objectifs.map(x => h('button.ligne', { role: 'checkbox', 'aria-checked': String(v.objectifs.has(x.id)), on: { click: () => { if (v.objectifs.has(x.id)) v.objectifs.delete(x.id); else v.objectifs.add(x.id); dessiner(); } } }, h('span.case-periode', { 'aria-hidden': 'true' }, v.objectifs.has(x.id) ? '✓' : ''), h('span.lib', String(lire(x, 'titre', ''))))));
    };
    dessiner(); meme();
    const garder = async () => {
      if (!v.coach || (v.coach === '+' && !v.nom.trim())) { err.textContent = C.nomManque; return; }
      if (!v.debut) { err.textContent = C.dateManque; return; }
      if (v.fin && v.fin < v.debut) { err.textContent = C.datesFausses; return; }
      // un nom déjà connu ne crée pas un second coach
      const id = v.coach !== '+' ? v.coach : (coachs.find(c => nomDe(c.id).trim().toLowerCase() === v.nom.trim().toLowerCase()) ?? await ajouter('coach', { nom: v.nom.trim(), depuis: Date.now() })).id;
      const champs = { coach: id, cadre: v.cadre, debut: v.debut, fin: v.fin, objectifs: [...v.objectifs] };
      if (p) await changer(coffre.trouver(p.id) ?? p, champs); else await ajouter('periode', champs);
      etat.choisies = null; fermer(); apres();
    };
    return [!p && h('span.etiquette', C.coach), !p && puces, champNom, h('span.etiquette', C.cadre), cadres, h('div.rangee.deux-dates', jour('debut', C.du), jour('fin', C.au)), h('span.petit', C.sansFin), temps,
      objectifs.length > 0 && h('span.etiquette', C.objectifsAide), objectifs.length > 0 && cases, err, h('button.btn.principal', { on: { click: garder } }, T.enregistrer),
      p && h('button.btn.danger', { on: { click: async () => { const r = await supprimer([p]); etat.choisies = null; fermer(); apres(); message(C.supprimee, { annuler: async () => { await r(); apres(); } }); } } }, C.supprimer)];
  });
}

const MONTRES = 5;
/** @param {HTMLElement} racine @param {string} id @param {() => void} retour @param {{tous?: boolean}} [vue] */
export function ficheCoach(racine, id, retour, vue = {}) {
  const c = coffre.trouver(id);
  if (!c || lire(c, 'supprime', false)) { retour(); return; }
  const ici = () => ficheCoach(racine, id, retour, vue);
  touteLaCarriere('[data-nom="fiche-coach"]', ici);
  const toutes = lesPeriodes(), l = toutes.filter(p => p.coach === id).reverse();
  const cycles = K.programmesDe(mesCycles(), id), seances = mesSeances(), x = contexte();
  const objectifs = [...new Set(mesPeriodes().filter(p => lire(p, 'coach', '') === id).flatMap(p => lire(p, 'objectifs', /** @type {string[]} */ ([]))))].map(coffre.trouver).filter(o => o && !lire(o, 'supprime', false));
  const r = K.moyenneRessenti(cycles), note = String(lire(c, 'noteCoach', '')), depuis = Number(lire(c, 'depuis', 0));
  const enCours = l.find(p => p.enCours), tete = enCours ?? l[0];
  const jj = (/** @type {Periode} */ p) => `${jma(p.de)} → ${p.enCours ? C.enCours : jma(p.a - JOUR / 2)}`;
  const montres = vue.tous ? cycles : cycles.slice(0, MONTRES);
  const debutPropose = Math.min(...[...cycles.map(y => Number(lire(y, 'debut', 0))), depuis].filter(Boolean));
  const nouvelle = () => panneauPeriode({ coach: id, debut: l.length || !Number.isFinite(debutPropose) ? 0 : minuit(debutPropose) }, ici);
  const ecrireNote = () => panneau(C.note, fermer => { const t = /** @type {HTMLTextAreaElement} */ (h('textarea.texte', { rows: 5, maxlength: 2000, placeholder: C.noteAide, 'aria-label': C.note })); t.value = note;
    return [t, h('p.petit', { style: 'margin:0' }, C.resteIci), h('button.btn.principal', { on: { click: async () => { await changer(coffre.trouver(id) ?? c, { noteCoach: t.value.trim() }); fermer(); ici(); } } }, T.enregistrer)]; });
  const renommer = () => panneau(C.renommer, fermer => { const t = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'text', maxlength: 60, value: String(lire(c, 'nom', '')), autocomplete: 'off', 'aria-label': C.sonNom }));
    return [h('label.champ', C.sonNom, t), h('button.btn.principal', { on: { click: async () => { if (!t.value.trim()) return; await changer(coffre.trouver(id) ?? c, { nom: t.value.trim() }); fermer(); ici(); } } }, T.enregistrer)]; });
  const retirer = () => panneau(C.retirer, fermer => [h('p', { style: 'margin:0;line-height:1.45' }, C.retirerAide), h('div.rangee', h('button.btn', { on: { click: fermer } }, T.cycle.annuler), h('button.btn.danger', { on: { click: async () => {
    const annuler = await supprimer([c, ...mesPeriodes().filter(p => lire(p, 'coach', '') === id)]); etat.choisies = null; fermer(); retour(); message(C.retire(nomDe(id)), { annuler: async () => { await annuler(); retour(); } }); } } }, C.retirer))]);
  const options = () => panneau(nomDe(id), fermer => [h('div.lignes', h('button.ligne', { on: { click: () => { fermer(); renommer(); } } }, h('span.lib', C.renommer), h('span.val', '›')), h('button.ligne', { on: { click: () => { fermer(); retirer(); } } }, h('span.lib', { style: 'color:var(--echec-texte)' }, C.retirer, h('span.petit', C.retirerAide))))]);
  afficher(racine, h('section.ecran', { 'data-nom': 'fiche-coach', 'data-ecran': `coach:${id}` },
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('div.titres', h('h1', C.coach), h('span.sous-titre', nomDe(id))), h('button.icone', { 'aria-label': C.options, 'data-nom': 'options-coach', on: { click: options } }, '⋯')),
    h('div.contenu',
      h('section.carte-coach', { class: teinteDe(id) }, h('span.initiale-coach', { 'aria-hidden': 'true' }, nomDe(id).trim().slice(0, 1).toUpperCase()), h('span.titres', h('b', nomDe(id)), h('span', tete ? `${C.cadres[/** @type {'club'} */ (tete.cadre)] ?? ''} · ${duAu(tete)}` : C.aPreciser)), enCours && h('span.mot', C.enCours)),
      h('section.carte', { 'data-nom': 'periodes' }, h('h2', C.periodes),
        l.length > 0 && h('div.lignes.lignes-plates', ...l.map(p => { const q = K.chevauchent(p, toutes)[0]; return h('button.ligne', { on: { click: () => { const e = coffre.trouver(p.id); if (e) panneauPeriode({ periode: e }, ici); } } }, h('span.lib', jj(p), h('span.petit', [C.cadres[/** @type {'club'} */ (p.cadre)], q ? C.memeTemps(nomPeriode(q)) : ''].filter(Boolean).join(' · '))), h('span.val', '›')); })),
        !l.length && h('p.phrase-stat', C.preciserAide(jma(depuis || Date.now()))), h('button.btn.tonal', { 'data-nom': 'autre-periode', on: { click: nouvelle } }, l.length ? C.autrePeriode : C.preciser)),
      h('section.carte', { 'data-nom': 'objectifs' }, h('h2', C.objectifs), objectifs.length ? h('div.lignes.lignes-plates', ...objectifs.map(o => { const e = /** @type {Element} */ (o); return h('button.ligne', { on: { click: () => ficheObjectif(racine, e.id, ici) } }, h('span.losange', { 'aria-hidden': 'true' }, '◎'), h('span.lib', String(lire(e, 'titre', '')), h('span.petit', `${sousObjectif(e)} · ${T.cap.etats[etatObjectif(e, x)]}`)), h('span.val', '›')); })) : h('p.phrase-stat', C.aucunObjectif)),
      h('section.carte', { 'data-nom': 'programmes' }, h('div.ligne-titre-carte', h('b.titre-stat', C.programmes), cycles.length > 0 && h('span.mot', String(cycles.length))),
        cycles.length ? h('div.lignes.lignes-plates', ...montres.map(y => { const e = etatCycle(y, prevuesDu(y), seances); return h('button.ligne', { on: { click: () => ficheCycle(racine, y.id, ici) } }, h('span.lib', nomCycle(y), h('span.petit', `${T.stats.dates(jma(Number(lire(y, 'debut', 0))), jma(finCycle(y) - JOUR / 2))} · ${C.seancesSur(e.faites, e.total)}`)), h('span.val', '›')); }),
          cycles.length > montres.length && h('button.ligne', { on: { click: () => ficheCoach(racine, id, retour, { tous: true }) } }, h('span.lib', C.plusAnciens(cycles.length - montres.length)), h('span.val', '▾'))) : h('p.phrase-stat', C.aucunProgramme)),
      h('section.carte', { 'data-nom': 'ressenti' }, h('div.tete-stat', h('b', C.ressenti), r.n > 0 && h('span.mot', C.surCinq(un(r.tout))), info(C.ressenti, C.ressentiAide)),
        ...(r.n ? K.RESSENTIS.map(k => h('div.ligne-barre.large.mauve', h('span.lib', C.points[k][0]), h('span.barre-obj', h('span', { style: `width:${r.par[k] / 5 * 100}%` })), h('b', r.par[k] ? un(r.par[k]) : '—'))) : []), h('p.phrase-stat', r.n ? C.ressentiMoyenne(r.n) : C.ressentiVide)),
      h('section.carte', { 'data-nom': 'note' }, h('div.ligne-titre-carte', h('b.titre-stat', C.note), h('button.btn.petit-btn.crayon-fiche', { 'aria-label': C.note, on: { click: ecrireNote } }, picto(ICO.crayon, { taille: 16 }))), h('p', { style: 'margin:0;white-space:pre-line;line-height:1.45;font-size:calc(15px*var(--t))' }, note || C.noteVide), h('span.petit', C.prive)),
      h('button.btn.principal', { 'data-nom': 'comparer', on: { click: retour } }, C.comparer))));
}

/** « s'entraîne avec Léa · avant : Marc », pour la carte de l'athlète ; rien s'il n'a jamais eu de coach. */
export function phraseCoachs() {
  const l = lesPeriodes().filter(p => p.coach && p.de <= Date.now()), en = l.filter(p => p.enCours), avant = l.filter(p => !p.enCours).at(-1);
  if (!l.length) return '';
  const noms = [...new Set(en.map(p => nomDe(p.coach)))].join(', ');
  return [noms ? C.sentraineAvec(noms) : C.sentraineSeul, avant && !en.some(p => p.coach === avant.coach) ? C.avant(nomDe(avant.coach)) : ''].filter(Boolean).join(' · ');
}
/** Le coach d'un jour, ou ''. @param {number} t */
export const coachLe = (t) => { const p = lesPeriodes().find(q => q.coach && q.de <= t && q.a > t); return p ? nomDe(p.coach) : ''; };
/** Les périodes avec un coach, pour la courbe du niveau. */
export const zonesCoachs = () => lesPeriodes().filter(p => p.coach).map(p => ({ de: p.de, a: Math.min(p.a, Date.now()), lib: C.avecQui(nomDe(p.coach)) }));
