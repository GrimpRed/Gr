// Le suivi des doigts (Gᴿ 1.5, Q430, Q432.7, toile page 29, Doi1 et Doi2) : noter ses suspensions, et voir les secondes
// par semaine, à part de la charge. Éteint au départ ; un avertissement s'affiche avant de l'allumer.

import { h, afficher, panneau, message } from './dom.js';
import { T } from '../textes.js';
import * as coffre from '../stockage/coffre.js';
import { ajouter, changer, proprietaire, supprimer } from '../session.js';
import { lire } from '../noyau/modele.js';
import { duree, hm, JOUR } from '../noyau/calculs.js';
import * as N from '../noyau/doigts.js';
import { suites, suitesEnCours } from '../noyau/surveiller.js';
import { ceQueJaffiche, date, dateCourte, mesDouleurs, mesSuspensions, pastilleMot, touteLaCarriere } from './plancommun.js';
import { panneauDouleur } from './seance.js';
import { ecranMinuteur, preparerIntervalles } from './minuteur.js';
import { ecranSante } from './sante.js';
import { roue, nombres } from './roue.js';

/** @typedef {import('../noyau/modele.js').Element} Element */
/** @typedef {import('../noyau/doigts.js').Reglage} Reglage */
const D = T.doigts;
/** Une valeur avec son unité. @param {keyof Reglage} k @param {number} v */
const dire = (k, v) => k === 'prise' ? D.mm(v) : k === 'duree' ? D.s(v) : k === 'poids' ? D.kg(v) : String(v);
/** « 20 mm · 5 × 10 s · −5 kg ». @param {Element} e */
export const phraseSuspension = (e) => { const r = N.reglageDe(e); return D.ligne(D.mm(r.prise), r.series, r.duree, r.poids ? D.kg(r.poids) : ''); };

/** Change ce qui est affiché, sans rien effacer. @param {Partial<Record<import('../noyau/affichage.js').Partie, boolean>>} v */
export async function changerAffiche(v) {
  const profil = coffre.liste('profil').find(p => p.carnet === proprietaire()), affiche = { ...ceQueJaffiche(), ...v };
  if (profil) await changer(profil, { affiche }); else await ajouter('profil', { affiche });
}
/** L'avertissement, avant d'allumer. @param {() => void} apres */
export const allumerDoigts = (apres) => panneau(D.avertTitre, fermer => [...D.avert.map(t => h('p', { style: 'margin:0;line-height:1.5' }, t)),
  h('div.rangee.deux', h('button.btn', { on: { click: fermer } }, D.laisser), h('button.btn.principal', { 'data-nom': 'allumer-doigts', on: { click: async () => { await changerAffiche({ doigts: true }); fermer(); apres(); } } }, D.allumer))]);

/** Ce que dit la carte de Moi. */
export function resumeDoigts() { const e = N.etatDoigts(mesSuspensions()); return { mot: e.mot === 'surveiller' ? e.mot : '', phrase: D.carte(e.s, e.jours) }; }

/** Noter des suspensions, ou les corriger (Doi1). @param {HTMLElement} racine @param {() => void} retour @param {{seance?: Element, existante?: Element}} [o] */
export function ecranNoterDoigts(racine, retour, o = {}) {
  const avant = o.existante ?? N.derniere(mesSuspensions()), v = avant ? N.reglageDe(avant) : { ...N.DEPART }, s = o.seance, enCours = s && !lire(s, 'fin', 0);
  const heure = () => o.existante ? Number(lire(o.existante, 'heure', 0)) : s && !enCours ? Number(lire(s, 'fin', 0)) : Date.now();
  let mal = false;
  const zone = h('div.contenu');
  const pas = (/** @type {keyof Reglage} */ k) => k === 'series' || k === 'duree' || k === 'poids' ? 1 : v.prise <= 20 ? 1 : 5;
  /** @param {keyof Reglage} k */
  const reglage = (k) => { const [lib, aide] = D[k], b = N.BORNES[k]; const bouger = (/** @type {number} */ n) => { v[k] = N.borner(k, v[k] + n * pas(k)); dessiner(); };
    return h('div.ligne-pas', h('span.lib', h('b', lib), aide && h('span.petit', aide)), h('button.pas', { 'aria-label': D.moins(lib), disabled: v[k] <= b[0], on: { click: () => bouger(-1) } }, '−'),
      h('button.val-pas', { 'aria-label': D.changer(lib, dire(k, v[k])), on: { click: () => roue(lib, [{ valeurs: nombres(b[0], b[1], 1, n => dire(k, n)), choix: v[k] }], ([n]) => { v[k] = Number(n); dessiner(); }) } }, dire(k, v[k])),
      h('button.pas', { 'aria-label': D.plus(lib), disabled: v[k] >= b[1], on: { click: () => bouger(1) } }, '+')); };
  const dessiner = () => zone.replaceChildren(...[
    h('div.rappel', { style: 'padding:10px 12px' }, h('span', D.conseil)),
    suitesEnCours(mesDouleurs()).some(x => x.zone === 'doigts') && h('div.rappel', { 'data-nom': 'douleur-doigts', style: 'padding:10px 12px' }, h('b', D.douleurEnCours)),
    h('section.carte', { style: 'gap:2px' }, h('div.ligne-titre-carte', h('b', D.suspensions), h('span.petit', o.existante ? '' : avant ? D.commeAvant : D.regler)), ...(/** @type {const} */ (['prise', 'duree', 'series', 'poids'])).map(reglage)),
    !o.existante && h('button.btn.contour', { 'data-nom': 'minuteur-doigts', on: { click: () => { preparerIntervalles({ travail: v.duree, pause: 120, series: v.series }); ecranMinuteur(racine, () => { afficherEcran(); }); } } }, D.minuteur(v.series, v.duree)),
    h('section.carte', { style: 'gap:8px' }, h('h2', D.mal), h('div.segments', { role: 'group', 'aria-label': D.mal }, h('button', { 'aria-pressed': String(!mal), on: { click: () => { mal = false; dessiner(); } } }, D.non),
      h('button', { 'aria-pressed': String(mal), on: { click: () => panneauDouleur(s?.id ?? '', () => { mal = true; dessiner(); }, enCours || !s ? undefined : heure(), 'doigts') } }, D.oui)), h('span.petit', D.malAide)),
    o.existante && h('button.btn.danger.moyen', { on: { click: async () => { const r = await supprimer([/** @type {Element} */ (o.existante)]); retour(); message(D.supprimee, { annuler: async () => { await r(); retour(); } }); } } }, D.supprimer)
  ].filter(x => x instanceof Node));
  const enregistrer = async () => {
    if (o.existante) await changer(coffre.trouver(o.existante.id) ?? o.existante, { ...v });
    else await ajouter('suspension', { seance: s?.id ?? '', heure: heure(), ...v });
    message(D.note); retour();
  };
  const afficherEcran = () => { dessiner(); afficher(racine, h('section.ecran', { 'data-ecran': 'doigts-noter' },
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('div.titres', h('h1', D.titre), h('span.sous-titre', s && enCours ? D.seance(hm(duree(s))) : D.sousTitre))),
    zone, h('div.bas.rangee', h('button.btn', { on: { click: retour } }, D.annuler), h('button.btn.principal', { on: { click: enregistrer } }, T.enregistrer)))); };
  afficherEcran();
}

/** Les suspensions d'une séance, et de quoi en noter (prépa, séance passée). @param {HTMLElement} racine @param {Element} s @param {() => void} retour @param {boolean} [noter] */
export function carteDoigts(racine, s, retour, noter = true) {
  const l = mesSuspensions().filter(e => lire(e, 'seance', '') === s.id).sort((a, b) => Number(lire(a, 'heure', 0)) - Number(lire(b, 'heure', 0)));
  if (!l.length && !noter) return null;
  return h('section.carte', { 'data-nom': 'suspensions', style: 'gap:4px' }, h('div.ligne-titre-carte', h('b', D.suspensions), l.length > 0 && h('span.petit', D.total(l.reduce((n, e) => n + N.secondes(e), 0)))),
    h('div.lignes.lignes-plates', ...l.map(e => h('button.ligne', { on: { click: () => ecranNoterDoigts(racine, retour, { seance: s, existante: e }) } }, h('span.lib', phraseSuspension(e)), h('span.val', '›'))),
      noter && h('button.ligne', { 'data-nom': 'noter-suspensions', on: { click: () => ecranNoterDoigts(racine, retour, { seance: s }) } }, h('span.lib', D.noter, h('span.petit', D.noterAide)), h('span.val', '+'))));
}

/** Les secondes par semaine (Doi2). @param {HTMLElement} racine @param {() => void} retour */
export function ecranDoigts(racine, retour) {
  const ici = () => ecranDoigts(racine, retour);
  touteLaCarriere('[data-ecran="doigts"]', ici);
  const l = mesSuspensions(), e = N.etatDoigts(l), sem = N.semaines(l), max = Math.max(1, ...sem.map(x => x.s)), jours = N.parJour(l).slice(0, 12);
  const maux = suites(mesDouleurs()).filter(s => s.zone === 'doigts').flatMap(s => s.notes).filter(d => Number(lire(d, 'heure', 0)) > Date.now() - 56 * JOUR && Number(lire(d, 'intensite', 0)) > 0).length;
  const ouvrir = (/** @type {ReturnType<typeof N.parJour>[number]} */ j) => panneau(date(j.jour, { weekday: 'long', day: 'numeric', month: 'long' }), fermer => [h('div.lignes', ...j.notes.map(x => h('button.ligne', { on: { click: () => { fermer(); ecranNoterDoigts(racine, ici, { existante: x, seance: coffre.trouver(String(lire(x, 'seance', ''))) }); } } }, h('span.lib', phraseSuspension(x)), h('span.val', '›'))))]);
  afficher(racine, h('section.ecran', { 'data-ecran': 'doigts' },
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('div.titres', h('h1', D.titre), h('span.sous-titre', D.sousTitre)), h('button.icone', { 'aria-label': D.noter, 'data-nom': 'noter-doigts', on: { click: () => ecranNoterDoigts(racine, ici) } }, '+')),
    h('div.contenu',
      h('section.carte', { 'data-nom': 'doigts-semaine', style: 'gap:4px' }, h('div.ligne-titre-carte', h('b', D.cetteSemaine), pastilleMot(e.mot)), h('b.grand-chiffre', D.s(e.s)),
        h('span', `${e.jours ? D.enSeances(e.jours) : D.rien}${e.pct !== null && e.s ? D.compare(e.pct) : ''}`), h('span.petit', e.enCours ? D.enCours : e.pct === null ? D.tropTot : D.seuil)),
      l.length > 0 && h('section.carte', { style: 'gap:8px' }, h('h2', D.parSemaine), h('div.barres-doigts', { role: 'img', 'aria-label': D.aria(sem.map(x => `${D.semaineN(x.num)} : ${x.s}`).join(', ')) }, ...sem.map((x, i) => h('span', { class: i === sem.length - 1 ? 'cette' : '' }, h('b', String(x.s)), h('i', { style: `height:${Math.max(2, Math.round(x.s / max * 84))}px` }), h('span.petit', D.semaineN(x.num))))), h('span.petit', D.legende)),
      h('div.lignes', ...jours.map(j => h('button.ligne', { on: { click: () => ouvrir(j) } }, h('span.lib', dateCourte(j.jour), h('span.petit', j.notes.map(phraseSuspension).join(D.puis))), h('span.val', '›'))), !jours.length && h('div.ligne', h('span.lib', D.vide)),
        h('button.ligne', { on: { click: () => ecranSante(racine, ici) } }, h('span.lib', D.douleurs, h('span.petit', maux ? D.nDouleurs(maux) : D.aucuneDouleur)), h('span.val', '›'))),
      h('section.carte.creuse', h('span.petit', D.aPart)),
      h('button.btn', { 'data-nom': 'eteindre-doigts', on: { click: async () => { await changerAffiche({ doigts: false }); message(D.eteint); retour(); } } }, D.eteindre))));
}
