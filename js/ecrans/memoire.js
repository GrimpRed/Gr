// Le journal de vie et la mémoire (Gᴿ 1.3, Q243, Q261, Q262, Q378 à Q382 ; toile page 22, J2 à J4) : les entrées
// (lecture, rencontre, stage, réflexion), les moments forts, les résumés Saison · Année · Carrière, la recherche.
// Le fil de la semaine est dans carnet.js. Sans nouvelle maquette pour une entrée et la saison (Q386).

import { periodeAnPasse } from '../noyau/anpasse.js';
import { h, afficher, panneau, message, picto, PICTOS } from './dom.js';
import { T } from '../textes.js';
import * as coffre from '../stockage/coffre.js';
import { ajouter, changer, monCarnet, supprimer } from '../session.js';
import { lire } from '../noyau/modele.js';
import { JOUR } from '../noyau/calculs.js';
import { QUALITES } from '../noyau/capacites.js';
import { saisonNommee, saisonDe } from '../noyau/cap.js';
import { normal } from '../noyau/fiches.js';
import { COMMUNE, rang } from '../noyau/echelles.js';
import * as N from '../noyau/stats.js';
import { analyse } from './stats.js';
import * as M from '../noyau/memoire.js';
import { estCompetition } from '../noyau/competition.js';
import { classeAct, date, lettreAct, mesActivites, nomAct, mesEntrees, mesEpisodes, mesExercices, mesMesures, mesObjectifs, mesSeances, mesTests, touteLaCarriere } from './plancommun.js';
import { choisirExercice, ecranFiche } from './bibliotheque.js';
import { ecranCapacites } from './capacites.js';
import { ficheObjectif, moisSaison, nomSaison } from './cap.js';
import { ficheEpisode } from './sante.js';
import { seancePassee } from './journal.js';
import { iso } from './prevue.js';
import { listeVoir } from './filtres.js';
import { colonnes } from './graphes.js';
import { tailleCotes } from './moments.js';
import { ecranMontrer } from './montrer.js';

/** @typedef {import('../noyau/modele.js').Element} Element */
/** @typedef {import('../noyau/memoire.js').SorteEntree} SorteEntree */
/** @typedef {import('../noyau/memoire.js').Moment} Moment */
/** @typedef {import('../noyau/memoire.js').Resume} Resume */

const X = T.memoire;

// ---- Ce que la mémoire regarde, calculé une fois tant que rien ne change ----

/** @returns {import('../noyau/memoire.js').Donnees} */
export function donnees() {
  const c = monCarnet();
  const miens = (/** @type {string} */ t) => coffre.liste(t).filter(e => e.carnet === c);
  return { seances: mesSeances(), passages: miens('passage'), mesures: mesMesures(), objectifs: mesObjectifs(), entrees: mesEntrees(), tests: mesTests(), moments: miens('moment'), trouver: coffre.trouver };
}
/** @type {{rev: number, carnet: string, v: any}} */
let garde = { rev: -1, carnet: '', v: null };
/** Moments forts et réussites de toute la carrière. À lire seulement quand toutes les années sont ouvertes. */
export function memoire() {
  if (garde.rev !== coffre.revision() || garde.carnet !== monCarnet()) {
    const d = donnees(), r = M.reussites(d);
    garde = { rev: coffre.revision(), carnet: monCarnet(), v: { ...M.momentsForts(d, r), reussites: r, seances: d.seances, entrees: d.entrees } };
  }
  return /** @type {{moments: Moment[], otes: Moment[], reussites: import('../noyau/memoire.js').Reussite[], seances: Element[], entrees: Element[]}} */ (garde.v);
}

/** @param {string} cle */
const elMoment = (cle) => coffre.liste('moment').find(m => m.carnet === monCarnet() && lire(m, 'cle', '') === cle);
/** Un moment fort repéré par l'app, que l'athlète a retiré. @param {string} cle */
export const estRetire = (cle) => { const m = elMoment(cle); return Boolean(m && lire(m, 'ote', false)); };
/** Retirer un moment repéré par l'app, ou le remettre. @param {string} cle */
export async function basculerMoment(cle) { const m = elMoment(cle); if (m) await changer(m, { ote: !lire(m, 'ote', false) }); else await ajouter('moment', { cle, ote: true }); }

/**
 * Une ligne de moment fort repéré par l'app : toucher ouvre ce qui l'explique, ★ le retire (Q381).
 * @param {HTMLElement} racine @param {Moment} m @param {() => void} apres @param {(id: string) => void} ouvrirSeance
 */
export function ligneMoment(racine, m, apres, ouvrirSeance) {
  const src = coffre.trouver(m.source);
  const ouvrir = m.sorte === 'objectif' ? () => ficheObjectif(racine, m.source, apres) : m.sorte === 'test' ? () => ecranCapacites(racine, apres, ouvrirSeance) : src?.type === 'seance' ? () => seancePassee(racine, m.source, apres) : m.sorte === 'entree' ? () => ficheEntree(racine, m.source, apres) : null;
  return h('div.entree-fil.forte.moment', { 'data-moment': m.sorte },
    h(ouvrir ? 'button.zone-moment' : 'span.zone-moment', { on: ouvrir ? { click: ouvrir } : undefined }, h('span.lettre-act.moment', { 'aria-hidden': 'true' }, '★'), h('span.corps-fil', h('b', m.titre), h('span.petit', X.parApp))),
    h('button.oter-moment', { 'aria-label': X.retirer(m.titre), on: { click: async () => { await basculerMoment(m.cle); apres(); message(X.retire, { annuler: async () => { await basculerMoment(m.cle); apres(); } }); } } }, '★'));
}
/** Les moments retirés, pour les remettre. @param {() => void} apres */
export function panneauRetires(apres) {
  panneau(X.retires(memoire().otes.length), fermer => [h('span.petit', X.retiresAide), h('div.lignes', ...memoire().otes.map(m => h('button.ligne', { on: { click: async () => { fermer(); await basculerMoment(m.cle); apres(); message(X.remis); } } }, h('span.lib', m.titre, h('span.petit', date(m.t, { day: 'numeric', month: 'long', year: 'numeric' }))), h('span.val', X.remettre))))]);
}

// ---- Une entrée du journal ----

/** @param {Element} e @returns {SorteEntree} */
const sorteDe = (e) => { const s = /** @type {SorteEntree} */ (lire(e, 'sorte', 'reflexion')); return M.SORTES_ENTREE.includes(s) ? s : 'reflexion'; };
export const lettreEntree = (/** @type {SorteEntree} */ s) => h('span.lettre-act.vie', { class: s, 'aria-hidden': 'true' }, X.sortesLettre[s]);
/** Midi, heure locale : une entrée a un jour, pas une heure. @param {string} v AAAA-MM-JJ */
const midi = (v) => { const [a, m, j] = v.split('-').map(Number); return new Date(a, m - 1, j, 12).getTime(); };
/** @param {M.Lien} l @returns {{nom: string, ouvrir: ((racine: HTMLElement, retour: () => void) => void)|null}|null} */
function lienNomme(l) {
  if (l.type === 'qualite') { const n = T.capacites.qualites[/** @type {'doigts'} */ (l.id)]; return n ? { nom: n, ouvrir: null } : null; }
  if (l.type === 'exercice') { const f = mesExercices().find(x => x.id === l.id); return f ? { nom: f.nom, ouvrir: (r, retour) => ecranFiche(r, f.id, retour) } : null; }
  const o = coffre.trouver(l.id);
  return o && !lire(o, 'supprime', false) ? { nom: String(lire(o, 'titre', '')), ouvrir: (r, retour) => ficheObjectif(r, o.id, retour) } : null;
}
/** « 12 – 14 août » pour un stage de plusieurs jours, sinon le jour. @param {Element} e @param {Intl.DateTimeFormatOptions} o */
function quand(e, o) { const d = Number(lire(e, 'date', 0)), f = Number(lire(e, 'fin', 0)); return f > d ? `${date(d, o)} – ${date(f, o)}` : date(d, o); }

/** Une entrée dans le fil. @param {HTMLElement} racine @param {Element} e @param {() => void} retour */
export function ligneEntree(racine, e, retour) {
  const s = sorteDe(e), g = String(lire(e, 'garde', '')), et = Boolean(lire(e, 'etoile', false));
  const liens = M.liensDe(e).map(lienNomme).filter(Boolean).map(l => /** @type {{nom: string}} */ (l).nom);
  return h('button.entree-fil', { class: et ? 'forte' : '', 'data-entree': s, on: { click: () => ficheEntree(racine, e.id, retour) } }, lettreEntree(s),
    h('span.corps-fil', h('b', M.titreEntree(e)), [String(lire(e, 'livreDe', '')), String(lire(e, 'avec', '')), String(lire(e, 'lieu', '')), Number(lire(e, 'fin', 0)) > Number(lire(e, 'date', 0)) ? quand(e, { day: 'numeric', month: 'short' }) : ''].some(Boolean) && h('span.petit', [lire(e, 'livreDe', ''), lire(e, 'avec', ''), lire(e, 'lieu', ''), Number(lire(e, 'fin', 0)) > Number(lire(e, 'date', 0)) ? quand(e, { day: 'numeric', month: 'short' }) : ''].filter(Boolean).join(' · ')),
      g ? h('span.citation', `« ${g} »`) : !lire(e, 'titre', '') && lire(e, 'texte', '') && h('span.petit', debutTexte(String(lire(e, 'texte', '')))), liens.length > 0 && h('span.petit', `${X.liens.toLowerCase()} : ${liens.join(', ')}`)),
    et && h('span.etoile', { 'aria-label': T.carnet.momentFort }, '★'), h('span.fleche', '›'));
}

/** Le début d'un texte, coupé entre deux mots. @param {string} t */
function debutTexte(t) { const u = t.replace(/\s+/g, ' ').trim(); return u.length <= 90 ? u : `${u.slice(0, 90).replace(/\s\S*$/, '')}…`; }

/** Relire une entrée. @param {HTMLElement} racine @param {string} id @param {() => void} retour */
export function ficheEntree(racine, id, retour) {
  const e = coffre.trouver(id);
  if (!e || lire(e, 'supprime', false)) { retour(); return; }
  const ici = () => ficheEntree(racine, id, retour), s = sorteDe(e), t = (/** @type {string} */ k) => String(lire(e, k, ''));
  const menu = () => panneau(X.options, fermer => [h('div.lignes',
    h('button.ligne', { on: { click: () => { fermer(); editeurEntree(racine, s, ici, { existante: e }); } } }, h('span.lib', X.modifier), h('span.val', '›')),
    h('button.ligne', { role: 'switch', 'aria-checked': String(Boolean(lire(e, 'etoile', false))), on: { click: async () => { fermer(); await changer(coffre.trouver(id) ?? e, { etoile: !lire(e, 'etoile', false) }); ici(); } } }, h('span.lib', X.momentFort, h('span.petit', X.momentFortAide)), h('span.val', lire(e, 'etoile', false) ? '★' : '☆')),
    h('button.ligne', { on: { click: async () => { fermer(); const r = await supprimer([e]); retour(); message(X.supprimee, { annuler: async () => { await r(); retour(); } }); } } }, h('span.lib', { style: 'color:var(--echec-texte)' }, X.supprimer)))]);
  const liens = M.liensDe(e).map(lienNomme).filter(Boolean).map(l => /** @type {NonNullable<ReturnType<typeof lienNomme>>} */ (l));
  afficher(racine, h('section.ecran', { 'data-ecran': `entree:${id}` },
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('h1', X.sortes[s]), h('button.icone', { 'aria-label': X.options, on: { click: menu } }, '⋯')),
    h('div.contenu',
      h('section.entete-act.vie', { class: s }, h('span.petit', [quand(e, { day: 'numeric', month: 'long', year: 'numeric' }), lire(e, 'etoile', false) ? `★ ${T.carnet.momentFort}` : ''].filter(Boolean).join(' · ')), t('titre') && h('b.titre-act', t('titre')),
        [t('livreDe'), t('avec'), t('lieu')].some(Boolean) && h('span.petit', [t('livreDe'), t('avec'), t('lieu')].filter(Boolean).join(' · '))),
      t('garde') && h('section.carte', h('span.etiquette', X.garde), h('span.garde', `« ${t('garde')} »`)),
      t('texte') && h('section.carte', h('span', { style: 'white-space:pre-line;line-height:1.5;overflow-wrap:anywhere' }, t('texte'))),
      t('photo') && h('div.lignes', h('div.ligne', picto('M4 8h3l2-3h6l2 3h3v11H4zM12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z', { taille: 20 }), h('span.lib', t('photo'), h('span.petit', X.photo.replace(' (facultatif)', ''))))),
      liens.length > 0 && h('div.groupe', h('span.titre', X.liens), h('div.lignes', ...liens.map(l => l.ouvrir ? h('button.ligne', { on: { click: () => l.ouvrir?.(racine, ici) } }, h('span.lib', l.nom), h('span.val', '›')) : h('div.ligne', h('span.lib', l.nom))))),
      h('button.btn.tonal', { on: { click: () => editeurEntree(racine, s, ici, { existante: e }) } }, X.modifier))));
}

/**
 * Écrire une entrée : seuls un titre ou un texte sont demandés.
 * @param {HTMLElement} racine @param {SorteEntree} sorte @param {() => void} retour @param {{existante?: Element, jour?: number}} [o]
 */
export function editeurEntree(racine, sorte, retour, o = {}) {
  const e = o.existante, t = (/** @type {string} */ k) => e ? String(lire(e, k, '')) : '';
  let liens = e ? [...M.liensDe(e)] : /** @type {M.Lien[]} */ ([]);
  let etoile = Boolean(e && lire(e, 'etoile', false));
  const ligne = (/** @type {string} */ lib, /** @type {string} */ k, max = 120) => /** @type {HTMLInputElement} */ (h('input.texte', { type: 'text', maxlength: max, value: t(k), autocomplete: 'off', 'aria-label': lib }));
  const jour = (/** @type {string} */ lib, /** @type {number} */ v) => /** @type {HTMLInputElement} */ (h('input.texte', { type: 'date', value: v ? iso(v) : '', 'aria-label': lib }));
  const stage = sorte === 'stage';
  const titre = ligne(X.titreChamp[sorte], 'titre'), auteur = ligne(X.auteur, 'livreDe'), avec = ligne(X.avec, 'avec'), lieu = ligne(X.lieu, 'lieu'), garde = ligne(X.garde, 'garde', 240), photo = ligne(X.photo, 'photo');
  garde.placeholder = X.gardeAide; photo.placeholder = X.photoAide;
  const d = jour(stage ? X.dateDebut : X.date, e ? Number(lire(e, 'date', 0)) : o.jour ?? Date.now()), fin = jour(X.dateFin, e ? Number(lire(e, 'fin', 0)) : 0);
  const texte = /** @type {HTMLTextAreaElement} */ (h('textarea.texte', { rows: 6, maxlength: 20000, 'aria-label': X.texte[sorte] }));
  texte.value = t('texte');
  const err = h('p.erreur', { role: 'alert' });
  const zone = h('div', { style: 'display:flex;flex-direction:column;gap:12px' });
  const relier = () => panneau(X.relierA, fermer => {
    const mettre = (/** @type {M.Lien['type']} */ type, /** @type {string} */ id) => { if (!liens.some(l => l.type === type && l.id === id)) liens = [...liens, { type, id }]; dessiner(); };
    const liste = (/** @type {string} */ tit, /** @type {Array<[string, string]>} */ l, /** @type {M.Lien['type']} */ type) => { fermer(); panneau(tit, f2 => [l.length ? h('div.lignes', ...l.map(([id, nom]) => h('button.ligne', { on: { click: () => { f2(); mettre(type, id); } } }, h('span.lib', nom)))) : h('p.aide', X.aucunObjectif)]); };
    return [h('div.lignes',
      h('button.ligne', { on: { click: () => liste(X.unObjectif, mesObjectifs().map(k => [k.id, String(lire(k, 'titre', ''))]), 'objectif') } }, h('span.lib', X.unObjectif), h('span.val', '›')),
      h('button.ligne', { on: { click: () => liste(X.uneQualite, QUALITES.map(q => [q, T.capacites.qualites[q]]), 'qualite') } }, h('span.lib', X.uneQualite), h('span.val', '›')),
      h('button.ligne', { on: { click: () => { fermer(); choisirExercice((_, id) => mettre('exercice', id)); } } }, h('span.lib', X.unExercice), h('span.val', '›')))];
  });
  const dessiner = () => zone.replaceChildren(
    h('div', { style: 'display:flex;flex-direction:column;gap:6px' }, h('span.etiquette', X.liens), h('div.filtres', ...liens.map(l => ({ l, n: lienNomme(l) })).filter(x => x.n).map(({ l, n }) => h('button.puce', { 'aria-label': X.delier(n?.nom ?? ''), on: { click: () => { liens = liens.filter(y => y !== l); dessiner(); } } }, `${n?.nom} ✕`)), h('button.puce.plus-secteur', { 'data-nom': 'relier', on: { click: relier } }, X.relier))),
    h('div.lignes', h('button.ligne', { role: 'switch', 'aria-checked': String(etoile), on: { click: () => { etoile = !etoile; dessiner(); } } }, h('span.lib', X.momentFort, h('span.petit', X.momentFortAide)), h('span.interrupteur', { 'aria-hidden': 'true' }))));
  dessiner();
  const enregistrer = async () => {
    if (!d.value || !(titre.value.trim() || texte.value.trim())) { err.textContent = d.value ? X.manque : T.competition.dateManque; return; }
    const de = midi(d.value), a = stage && fin.value ? midi(fin.value) : 0;
    if (a && a < de) { err.textContent = X.dateFausse; return; }
    const v = { sorte, date: de, titre: titre.value.trim(), texte: texte.value.trim(), garde: garde.value.trim(), photo: photo.value.trim(), liens, etoile, ...(sorte === 'lecture' ? { livreDe: auteur.value.trim() } : {}), ...(sorte === 'rencontre' ? { avec: avec.value.trim() } : {}), ...(stage ? { lieu: lieu.value.trim(), fin: a > de ? a : 0 } : {}) };
    if (e) await changer(coffre.trouver(e.id) ?? e, v); else await ajouter('entree', v);
    retour(); message(X.enregistree);
  };
  afficher(racine, h('section.ecran', { 'data-ecran': `editeur-entree:${e?.id ?? sorte}` },
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('h1', e ? `${X.modifier} · ${X.sortes[sorte].toLowerCase()}` : X.nouvelle[sorte])),
    h('div.contenu',
      h('label.champ', X.titreChamp[sorte], titre), sorte === 'lecture' && h('label.champ', X.auteur, auteur), sorte === 'rencontre' && h('label.champ', X.avec, avec),
      stage ? h('div.rangee', h('label.champ', { style: 'flex:1' }, X.dateDebut, d), h('label.champ', { style: 'flex:1' }, X.dateFin, fin)) : h('label.champ', X.date, d), stage && h('label.champ', X.lieu, lieu), err,
      h('label.champ', X.garde, garde), h('label.champ', X.texte[sorte], texte), zone, h('label.champ', X.photo, photo),
      h('p.petit.prive', picto(PICTOS.cadenas, { taille: 12 }), X.prive)),
    h('div.bas.rangee', h('button.btn', { on: { click: retour } }, T.cycle.annuler), h('button.btn.principal', { on: { click: enregistrer } }, T.enregistrer))));
}

// ---- Bilans : par saison, ou toute la carrière (1.7, R48, toile page 33, Y9 et Y35) ----

/** Ce qui est regardé, gardé tant que l'app tourne. */
export const vueMemoire = { vue: /** @type {'saison'|'carriere'} */ ('saison'), saison: 0, mois: '', saisonVue: 0, tous: false };
/** Les résumés de saisons gardés (Q246), lus une fois. @type {Array<[number, Resume]>|null} */
let brouillon = null;
let brouillonLu = -1;

/** Rang d'une cote, gardé simple : la position dans l'échelle commune. @param {Resume['meilleures'][number]} m */
const rangDe = (m) => rang(m.d, m.eq);
const pilules = (/** @type {Resume['meilleures']} */ l) => l.map(m => h('span.pilule-act', { class: m.falaise ? 'falaise' : m.d }, m.eq));
/** Les séances d'une période, comptées par activité, dans l'ordre des couleurs. @param {Resume} r @returns {Array<[string, number]>} */
function parActivite(r) {
  const ordre = [...mesActivites().map(a => a.cle), 'tests', 'competition'], n = (/** @type {string} */ k) => r.activites.filter(a => a === k).length;
  return ordre.filter(n).map(k => [classeAct(k), n(k)]);
}
const legende = (/** @type {Resume} */ r) => h('div.legende-stat', ...[...mesActivites().map(a => a.cle), 'tests', 'competition'].filter(k => r.activites.includes(k)).map(k => h('span', h('span.carre', { class: classeAct(k) }), nomAct(k))));

/** 1.9 (PR1) : le niveau tenu à la fin de la période, sous le plus dur réussi. @param {Resume['meilleures'][number]} m @param {number} a */
function tenuAu(m, a) { const c = analyse().chrono(m.d, m.falaise ? 'falaise' : 'salle'), n = N.rangTenu(c, Math.min(a - 1, Date.now())); return n >= 0 && h('span.tenu-periode', T.data.tenuCourt(COMMUNE[m.d][n])); }
/** La grande carte d'une période : son nom (avec ‹ ›), trois chiffres, la meilleure cote. @param {string} titre @param {Resume} r @param {{avant: (() => void)|null, apres: (() => void)|null}|null} [nav] */
const cartePeriode = (titre, r, nav) => h('section.carte.carte-auber.carte-periode.relief', { 'data-nom': 'periode' },
  h('div.tete-periode', nav && (nav.avant ? h('button.btn.petit-btn.fleche-nav', { 'aria-label': X.precedente, on: { click: nav.avant } }, '‹') : h('span.place-fleche')), h('b.titre-periode', titre), nav && (nav.apres ? h('button.btn.petit-btn.fleche-nav', { 'aria-label': X.suivante, on: { click: nav.apres } }, '›') : h('span.place-fleche'))),
  // 1.8, 1.9 (PR1) : les cotes les plus dures réussies en grand, sur une ligne, le niveau tenu dessous ; sans réussite, les séances
  r.meilleures.length > 0 && h('span.sur-cotes', X.plusDur(r.meilleures.length)),
  r.meilleures.length > 0 && h('div.cotes-roi', { style: `--cote:${tailleCotes(r.meilleures.map(m => m.eq))}px` }, ...r.meilleures.map(m => h('span', h('b', m.eq), X.ou(m.d === 'voie' ? T.seance.activites.voie : T.seance.activites.bloc, m.falaise), tenuAu(m, r.a)))),
  h('div.chiffres-periode', { class: r.meilleures.length ? '' : 'sans-cote' }, h('span', { class: r.meilleures.length ? '' : 'roi' }, h('b', String(r.seances)), h('span', X.chSeances(r.seances))), h('span', h('b', X.heures(r.temps)), h('span', X.chTemps)), h('span', h('b', `${r.moments.length} ★`), h('span', X.chMoments(r.moments.length)))),
  (r.competitions > 0 || r.entrees > 0) && h('span', X.aussi(r.competitions, r.entrees)));
/** 1.9 (PR18) : la saison d'avant, jusqu'au même jour. @param {ReturnType<typeof memoire>} m @param {{debut: number, fin: number}} s @param {Resume} r */
function carteAnPasse(m, s, r) {
  const p = periodeAnPasse(s.debut, s.fin), q = M.resumer(m, p.de, p.a); if (M.resumeVide(q)) return false;
  const dur = (/** @type {Resume} */ x, /** @type {Resume['meilleures'][number]} */ k) => x.meilleures.find(y => y.d === k.d && y.falaise === k.falaise)?.eq ?? '—';
  const cotes = [...r.meilleures, ...q.meilleures.filter(k => !r.meilleures.some(y => y.d === k.d && y.falaise === k.falaise))];
  const ligne = (/** @type {string} */ lib, /** @type {string} */ avant, /** @type {string} */ apres) => h('div.ligne-an', h('span', lib), h('span', avant), h('b', apres));
  return h('section.carte', { 'data-nom': 'an-passe', style: 'gap:2px' }, h('h2', p.enCours ? T.anPasse.saison : T.anPasse.saisonAvant), h('div.ligne-an.tete', h('span'), h('span.petit', T.anPasse.avant), h('span.petit', T.anPasse.cette)),
    ligne(T.anPasse.seances, String(q.seances), String(r.seances)), ligne(T.anPasse.temps, X.heures(q.temps), X.heures(r.temps)), ...cotes.map(k => ligne(X.ou(k.d === 'voie' ? T.seance.activites.voie : T.seance.activites.bloc, k.falaise), dur(q, k), dur(r, k))));
}
/** « Ce que j'en garde ». @param {HTMLElement} racine @param {Array<{id: string, texte: string, titre: string, t: number}>} l @param {() => void} retour */
const carteGardes = (racine, l, retour) => l.length > 0 && h('section.carte', { 'data-nom': 'gardes' }, h('h2', X.ceQueJeGarde), ...[...l].reverse().slice(0, 6).map(g => h('button.ligne-signe', { on: { click: () => ficheEntree(racine, g.id, retour) } }, h('span.lib', h('span.garde', `« ${g.texte} »`), h('span.petit', `${g.titre} · ${date(g.t, { day: 'numeric', month: 'short', year: 'numeric' })}`)), h('span.fleche', '›'))));
/** Le bouton du bilan. @param {HTMLElement} racine @param {() => void} retour @param {{periode: 'cycle'|'saison'|'annee', nom?: number}} o */
const versBilan = (racine, retour, o) => h('button.btn', { 'data-nom': 'montrer-bilan', on: { click: () => ecranMontrer(racine, retour, o) } }, T.bilanPdf.montrer);

/** Ouvrir ce qui explique un moment fort. @param {HTMLElement} racine @param {Moment} m @param {() => void} apres @returns {(() => void)|null} */
function ouvrirMoment(racine, m, apres) {
  const src = coffre.trouver(m.source);
  return m.sorte === 'objectif' ? () => ficheObjectif(racine, m.source, apres) : m.sorte === 'test' ? () => ecranCapacites(racine, apres, () => apres()) : src?.type === 'seance' ? () => seancePassee(racine, m.source, apres) : m.sorte === 'entree' ? () => ficheEntree(racine, m.source, apres) : null;
}
/** Les moments forts d'une période, du plus récent au plus ancien. @param {HTMLElement} racine @param {string} titre @param {Moment[]} l @param {() => void} ici @param {Intl.DateTimeFormatOptions} o */
function carteMoments(racine, titre, l, ici, o) {
  if (!l.length) return false;
  const tries = [...l].sort((a, b) => b.t - a.t), vus = vueMemoire.tous ? tries : tries.slice(0, 5);
  return h('section.carte', { 'data-nom': 'moments' }, h('h2', titre, h('span.petit', String(l.length))),
    ...vus.map(m => { const f = ouvrirMoment(racine, m, ici); return h(f ? 'button.ligne-signe' : 'div.ligne-signe', { on: f ? { click: f } : undefined }, h('span.lib', h('b', m.titre), h('span.petit', date(m.t, o))), f && h('span.fleche', '›')); }),
    tries.length > vus.length && h('button.btn.petit-btn', { style: 'align-self:center;margin-top:4px', on: { click: () => { vueMemoire.tous = true; ici(); } } }, T.stats.autres(tries.length - vus.length)));
}

/** Les semaines d'un mois, une ligne chacune, la plus récente en haut. @param {number} de @param {number} a @param {(l: number) => void} versSemaine */
function lignesSemaines(de, a, versSemaine) {
  const m = memoire();
  return M.semainesDe(de, a).flatMap(l => {
    const d0 = Math.max(de, l), f = Math.min(a, M.lundiSuivant(l)), r = M.resumer(m, d0, f);
    if (M.resumeVide(r)) return [];
    const j = (/** @type {number} */ t) => { const n = new Date(t).getDate(); return n === 1 ? '1er' : String(n); }, x = j(d0), y = j(f - JOUR / 2);
    return [h('button.ligne-periode', { 'data-semaine': iso(l), on: { click: () => versSemaine(l) } }, h('b', x === y ? x : `${x} – ${y}`),
      h('span.quoi', [X.ligne(r.seances, X.heures(r.temps)), r.moments[0] ? `★ ${r.moments[0].titre}` : ''].filter(Boolean).join(' · ')), h('span.fleche', '›'))];
  });
}

/** La première chose notée, de toutes les années. */
function premierInstant() {
  const m = memoire();
  const l = [...m.seances.map(s => Number(lire(s, 'debut', 0))), ...m.entrees.map(e => Number(lire(e, 'date', 0))), ...m.moments.map(x => x.t)].filter(Boolean);
  return l.length ? l.reduce((a, b) => Math.min(a, b)) : 0;
}
const majuscule = (/** @type {string} */ t) => t.slice(0, 1).toUpperCase() + t.slice(1);

/**
 * La page Bilans du Carnet. @param {HTMLElement} racine @param {{revenir: () => void, versSemaine: (lundi: number) => void}} nav
 */
export function pageBilans(racine, nav) {
  const maintenant = Date.now(), ouvert = coffre.estToutOuvert(), ici = nav.revenir, v = vueMemoire;
  if (!ouvert) touteLaCarriere('.ecran[data-onglet="carnet"]', ici);
  const voir = listeVoir('voir-bilans', (/** @type {const} */ (['saison', 'carriere'])).map(k => ({ k, lib: X.voir[k] })), v.vue, k => { Object.assign(v, { vue: k, tous: false }); ici(); });
  const moisDebut = moisSaison();
  if (v.vue === 'saison') {
    if (!ouvert) return [voir, h('p.aide', { role: 'status' }, T.attente)];
    const actuelle = saisonDe(maintenant, moisDebut), s = v.saison ? saisonNommee(v.saison, moisDebut) : actuelle, prem = premierInstant(), m = memoire(), r = M.resumer(m, s.debut, s.fin);
    const aller = (/** @type {number} */ d) => () => { Object.assign(v, { saison: s.nom + d, mois: '', tous: false }); ici(); };
    const carte = cartePeriode(T.plan.saisonDe(nomSaison(s.nom)), r, { avant: prem && prem < s.debut ? aller(-1) : null, apres: s.nom < actuelle.nom ? aller(1) : null });
    if (M.resumeVide(r)) return [voir, carte, vide(), versBilan(racine, ici, { periode: 'saison', nom: s.nom })];
    /** @type {Array<{k: string, de: number, a: number, r: Resume}>} */
    const mois = [];
    for (let d = new Date(s.debut); d.getTime() < Math.min(s.fin, maintenant); d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) { const a = new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime(); mois.push({ k: `${d.getFullYear()}-${d.getMonth()}`, de: d.getTime(), a, r: M.resumer(m, d.getTime(), a) }); }
    const c = mois.find(x => x.k === v.mois) ?? mois.filter(x => !M.resumeVide(x.r)).at(-1) ?? mois[mois.length - 1];
    return [voir, carte, carteAnPasse(m, s, r),
      h('section.carte', { 'data-nom': 'mois-par-mois' }, h('h2', X.moisParMois),
        colonnes(mois.map(x => ({ k: x.k, lib: mois.length >= 7 ? date(x.de, { month: 'long' }).slice(0, 1).toUpperCase() : date(x.de, { month: 'short' }), total: x.r.seances ? String(x.r.seances) : '', parts: parActivite(x.r), aria: `${date(x.de, { month: 'long', year: 'numeric' })} : ${X.ligne(x.r.seances, X.heures(x.r.temps))}` })), c.k, k => { v.mois = k; ici(); }), legende(r),
        h('div.detail-periode', { 'data-mois': c.k }, h('div.tete-detail', h('b', majuscule(date(c.de, { month: 'long' }))), h('span', X.ligne(c.r.seances, X.heures(c.r.temps))), ...pilules(c.r.meilleures.filter(x => !x.falaise).slice(0, 1))),
          ...lignesSemaines(c.de, Math.min(c.a, maintenant + 1), nav.versSemaine))),
      carteMoments(racine, T.carnet.momentsForts, r.moments, ici, { day: 'numeric', month: 'long' }), carteGardes(racine, r.gardes, ici),
      versBilan(racine, ici, { periode: 'saison', nom: s.nom })];
  }
  // Carrière : les résumés gardés s'affichent pendant que les années s'ouvrent (Q246)
  /** @type {Array<[number, Resume]>} */
  let l = [];
  if (ouvert) {
    const m = memoire(), prem = premierInstant();
    if (prem) for (let n = saisonDe(prem, moisDebut).nom; n <= saisonDe(maintenant, moisDebut).nom; n++) { const s = saisonNommee(n, moisDebut); l.push([n, M.resumer(m, s.debut, s.fin)]); }
    if (brouillonLu !== coffre.revision()) { brouillonLu = coffre.revision(); brouillon = l; void coffre.garderResumes({ carnet: monCarnet(), mois: moisDebut, saisons: l }).catch(() => {}); }
  } else {
    if (brouillon) l = brouillon;
    else void coffre.lireResumes().then(x => { if (x?.carnet === monCarnet() && x.mois === moisDebut && Array.isArray(x.saisons) && !coffre.estToutOuvert()) { brouillon = x.saisons; if (document.querySelector('.ecran[data-onglet="carnet"]')) ici(); } }).catch(() => {});
    if (!l.length) return [voir, h('p.aide', { role: 'status' }, T.attente)];
  }
  if (!l.length) return [voir, vide(X.videCarriere)];
  const tout = l.map(([, r]) => r), somme = (/** @type {(r: Resume) => number} */ f) => tout.reduce((n, r) => n + f(r), 0), moments = tout.flatMap(r => r.moments);
  const meilleures = (/** @type {Array<['bloc'|'voie', boolean]>} */ ([['bloc', false], ['voie', false], ['bloc', true], ['voie', true]])).flatMap(([d, f]) => { const x = tout.flatMap(r => r.meilleures.filter(y => y.d === d && y.falaise === f)); return x.length ? [x.reduce((a, b) => rangDe(b) > rangDe(a) ? b : a)] : []; });
  const c = l.find(([n]) => n === v.saisonVue) ?? l[l.length - 1], debut = ouvert ? premierInstant() : saisonNommee(l[0][0], moisDebut).debut;
  return [voir,
    cartePeriode(X.depuisDate(date(debut, { month: 'long', year: 'numeric' })), { ...tout[0], seances: somme(r => r.seances), temps: somme(r => r.temps), competitions: somme(r => r.competitions), entrees: somme(r => r.entrees), moments, meilleures }),
    !ouvert && h('p.petit', { role: 'status', style: 'margin:0' }, X.enCours),
    h('section.carte', { 'data-nom': 'saison-par-saison' }, h('h2', X.saisonParSaison),
      colonnes(l.slice(-8).map(([n, r]) => ({ k: String(n), lib: l.length > 4 ? `’${String(n).slice(-2)}` : nomSaison(n), total: r.seances ? String(r.seances) : '', parts: parActivite(r), aria: `${T.plan.saisonDe(nomSaison(n))} : ${X.ligne(r.seances, X.heures(r.temps))}` })), String(c[0]), k => { v.saisonVue = Number(k); ici(); }),
      h('div.detail-periode', { 'data-saison': String(c[0]) }, h('div.tete-detail', h('b', nomSaison(c[0])), h('span', X.ligne(c[1].seances, X.heures(c[1].temps))), ...pilules(c[1].meilleures.filter(x => !x.falaise).slice(0, 1))),
        h('button.ligne-periode', { 'data-nom': 'voir-saison', on: { click: () => { Object.assign(v, { vue: 'saison', saison: c[0], mois: '', tous: false }); ici(); } } }, h('b.quoi', X.voirSaison), h('span.fleche', '›')))),
    carteMoments(racine, X.grandesEtapes, moments, ici, { month: 'long', year: 'numeric' }), carteGardes(racine, tout.flatMap(r => r.gardes), ici),
    versBilan(racine, ici, { periode: 'saison', nom: c[0] })];
}
const vide = (/** @type {string} */ t = X.videPeriode) => h('div.vide', picto(PICTOS.carnet, { taille: 28 }), h('span', t));

// ---- Chercher (Q243) ----

/** Ce qu'on cherche, gardé tant que l'app tourne. */
const recherche = { texte: '', /** @type {SorteEntree|''} */ sorte: '' };

/** Chercher dans le Carnet, trié par année. @param {HTMLElement} racine @param {() => void} retour */
export function ecranChercher(racine, retour) {
  const ici = () => ecranChercher(racine, retour);
  touteLaCarriere('[data-ecran="chercher"]', ici);
  const zone = h('div', { style: 'display:flex;flex-direction:column;gap:10px' });
  const S = T.seance;
  /** @type {Array<{t: number, mots: string, el: () => HTMLElement, sorte: string}>} */
  const tout = [
    ...mesEntrees().map(e => ({ t: Number(lire(e, 'date', 0)), sorte: String(lire(e, 'sorte', '')), mots: ['titre', 'texte', 'garde', 'livreDe', 'avec', 'lieu', 'photo'].map(k => String(lire(e, k, ''))).join(' ') + ' ' + M.liensDe(e).map(l => lienNomme(l)?.nom ?? '').join(' '), el: () => ligneEntree(racine, e, ici) })),
    ...mesSeances().filter(s => lire(s, 'fin', 0)).map(s => { const lieu = coffre.trouver(String(lire(s, 'salle', ''))); const c = estCompetition(s);
      const titre = M.titreSeance(s, coffre.trouver), note = [String(lire(s, 'appris', '')), String(lire(s, 'prochaineFois', ''))].filter(Boolean).join(' · ');
      return { t: Number(lire(s, 'debut', 0)), sorte: 'seance', mots: [titre, nomAct(String(lire(s, 'activite', ''))), lieu ? String(lire(lieu, 'nom', '')) : '', String(lire(s, 'lieu', '')), String(lire(s, 'categorie', '')), note, ...lire(s, 'avec', /** @type {string[]} */ ([])), ...lire(s, 'etapes', /** @type {string[]} */ ([])), ...(c ? /** @type {Array<{texte?: string}>} */ (lire(s, 'tours', [])).map(x => x.texte ?? '') : [])].join(' '),
        el: () => h('button.entree-fil', { on: { click: () => seancePassee(racine, s.id, ici) } }, lettreAct(String(lire(s, 'activite', ''))), h('span.corps-fil', h('b', titre), h('span.petit', date(Number(lire(s, 'debut', 0)), { weekday: 'short', day: 'numeric', month: 'short' })), note && h('span.citation', `« ${note.slice(0, 140)}${note.length > 140 ? '…' : ''} »`)), h('span.fleche', '›')) }; }),
    ...mesEpisodes().map(e => ({ t: Number(lire(e, 'debut', 0)), sorte: 'episode', mots: [String(lire(e, 'titre', '')), S.zones[/** @type {'dos'} */ (String(lire(e, 'zone', '')))] ?? String(lire(e, 'zone', '')), ...(/** @type {Array<{texte?: string}>} */ (lire(e, 'lignes', []))).map(l => l.texte ?? '')].join(' '), el: () => h('button.entree-fil', { on: { click: () => ficheEpisode(racine, e.id, ici) } }, h('span.lettre-act.douleur', { 'aria-hidden': 'true' }, '+'), h('span.corps-fil', h('b', T.carnet.episode(T.sante.episode, String(lire(e, 'titre', '')))), h('span.petit', date(Number(lire(e, 'debut', 0)), { day: 'numeric', month: 'long' }))), h('span.fleche', '›')) }))
  ].sort((a, b) => b.t - a.t);
  const puces = h('div.filtres.serres', { role: 'group', 'aria-label': T.carnet.filtrer });
  const dessiner = () => {
    const mots = normal(recherche.texte).split(/\s+/).filter(Boolean);
    const vie = (/** @type {string} */ s) => M.SORTES_ENTREE.includes(/** @type {SorteEntree} */ (s));
    const l = tout.filter(x => (recherche.sorte ? x.sorte === recherche.sorte : mots.length > 0 || vie(x.sorte)) && mots.every(w => normal(x.mots).includes(w)));
    puces.replaceChildren(...(/** @type {Array<[SorteEntree|'', string]>} */ ([['', X.toutes], ...M.SORTES_ENTREE.map(s => [s, X.sortes[s]])])).map(([k, lib]) => h('button.puce', { 'aria-pressed': String(recherche.sorte === k), on: { click: () => { recherche.sorte = k; dessiner(); } } }, lib)));
    /** @type {HTMLElement[]} */
    const out = [h('p.petit', { role: 'status', style: 'margin:0' }, mots.length || recherche.sorte ? X.trouves(l.length) : X.sansTexte)];
    let an = 0;
    for (const x of l.slice(0, 200)) { const a = new Date(x.t).getFullYear(); if (a !== an) { an = a; out.push(h('h2.annee-recherche', String(a))); } out.push(x.el()); }
    zone.replaceChildren(...out);
  };
  const champ = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'search', value: recherche.texte, placeholder: X.chercherAide, 'aria-label': X.chercherTitre, on: { input: () => { recherche.texte = champ.value; dessiner(); } } }));
  dessiner();
  afficher(racine, h('section.ecran', { 'data-ecran': 'chercher' }, h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: () => { recherche.texte = ''; recherche.sorte = ''; retour(); } } }, '‹'), h('h1', X.chercherTitre)), h('div.contenu', champ, puces, zone)));
}

/** Les entrées reliées à un objectif (sa fiche les montre). @param {HTMLElement} racine @param {string} id @param {() => void} retour */
export const entreesReliees = (racine, id, retour) => mesEntrees().filter(e => M.liensDe(e).some(l => l.type === 'objectif' && l.id === id)).sort((a, b) => Number(lire(b, 'date', 0)) - Number(lire(a, 'date', 0))).map(e => ligneEntree(racine, e, retour));

