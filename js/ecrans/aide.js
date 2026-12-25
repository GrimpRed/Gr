// Aide (Q163, G13) : tuile Aide dans Outils, lexique de la grimpe (Q161), « ⓘ » sur les calculs,
// et la dernière erreur de l'app (gardée sur ce téléphone, à envoyer pour les tests).

import { h, afficher, panneau, message } from './dom.js';
import { T } from '../textes.js';

const A = T.aide;

/** Une ligne « ⓘ Comment c'est calculé » qui ouvre l'explication d'un calcul. @param {keyof typeof T.aide.calculs} cle */
export function infoCalcul(cle) {
  const c = A.calculs[cle];
  return h('button.info-calcul', { on: { click: () => panneau(c.titre, () => c.texte.map(t => h('p', { style: 'margin:0;font-size:calc(15px*var(--t));line-height:1.45' }, t))) } }, h('span.rond-info', 'i'), A.commentCalcule);
}

/** Le lexique de la grimpe (Q161). @param {HTMLElement} racine @param {() => void} retour */
export function ecranLexique(racine, retour) {
  afficher(racine, h('section.ecran',
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('h1', A.lexique)),
    h('div.contenu', h('section.carte', { style: 'gap:0' },
      ...A.mots.map(([m, d], i) => h('div', { style: `padding:10px 0;${i ? 'border-top:1px solid var(--sep)' : ''}` }, h('b', m), h('p', { style: 'margin:2px 0 0;font-size:calc(14px*var(--t));line-height:1.45' }, d)))))));
}

/** Sans accents ni majuscules, pour chercher. @param {string} s */
const simple = (s) => s.toLocaleLowerCase('fr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’]/g, '\'');
/** Le sujet ouvert et la recherche, gardés tant qu'on est dans l'aide. */
const vue = { ouvert: '', cherche: '' };

/**
 * La page Aide (tuile d'Outils). 1.5.1 (Red, B34) : tout est replié au départ, un seul sujet ouvert à la fois, cinq
 * groupes, une recherche dans les sujets et le lexique.
 * @param {HTMLElement} racine @param {() => void} retour
 */
export function ecranAide(racine, retour) {
  const ici = () => ecranAide(racine, retour), quitter = () => { vue.ouvert = ''; vue.cherche = ''; retour(); };
  const textes = new Map(A.sujets), zone = h('div.sujets-aide');
  /** @param {string} titre */
  const sujet = (titre) => {
    const ouvert = vue.ouvert === titre;
    return h('section.sujet-aide', { class: ouvert ? 'ouvert' : '' },
      h('button.tete-sujet', { 'aria-expanded': String(ouvert), on: { click: () => basculer(titre) } }, h('b', titre), h('span.fleche', { 'aria-hidden': 'true' }, ouvert ? '▾' : '▸')),
      ouvert && h('div.corps-aide', ...(textes.get(titre) ?? []).map(l => h('p', l))));
  };
  /** 1.5.2 (R30, Red) : le titre touché vient sous le bandeau et y reste pendant la lecture ; refermé, il garde sa place. @param {string} titre */
  const basculer = (titre) => {
    const bouton = () => /** @type {HTMLElement|undefined} */ ([...zone.querySelectorAll('.tete-sujet')].find(x => x.firstChild?.textContent === titre));
    const y = bouton()?.getBoundingClientRect().top ?? 0, ouvrir = vue.ouvert !== titre;
    vue.ouvert = ouvrir ? titre : ''; dessiner();
    const b = bouton(); if (!b) return;
    b.focus({ preventScroll: true });
    const bandeau = racine.querySelector('header.entete')?.getBoundingClientRect().bottom ?? 60;
    window.scrollBy(0, (b.parentElement ?? b).getBoundingClientRect().top - (ouvrir ? bandeau : y));
  };
  const dessiner = () => {
    const q = simple(vue.cherche.trim());
    if (!q) { zone.replaceChildren(...A.groupes.flatMap(([nom, l]) => [h('span.etiquette', nom), h('div.lignes.liste-aide', ...l.map(sujet))])); return; }
    const l = A.sujets.filter(([t, x]) => simple(`${t} ${x.join(' ')}`).includes(q)).sort(([a], [b]) => Number(simple(b).includes(q)) - Number(simple(a).includes(q))).map(([t]) => t), mots = A.mots.filter(([m, d]) => simple(`${m} ${d}`).includes(q));
    zone.replaceChildren(...[!l.length && !mots.length && h('p.aide', { role: 'status' }, A.rienTrouve(vue.cherche.trim())), l.length > 0 && h('span.etiquette', A.nSujets(l.length)), l.length > 0 && h('div.lignes.liste-aide', ...l.map(sujet)),
      mots.length > 0 && h('span.etiquette', A.lexique), mots.length > 0 && h('section.carte', { style: 'gap:8px' }, ...mots.slice(0, 12).map(([m, d]) => h('p', { style: 'margin:0;line-height:1.45' }, h('b', m), ` : ${d}`)))].filter(x => x instanceof Node));
  };
  const champ = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'search', maxlength: 60, placeholder: A.chercher, 'aria-label': A.chercher, autocomplete: 'off', on: { input: () => { vue.cherche = champ.value; vue.ouvert = ''; dessiner(); } } }));
  champ.value = vue.cherche;
  dessiner();
  afficher(racine, h('section.ecran', { 'data-ecran': 'aide' },
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: quitter } }, '‹'), h('div.titres', h('h1', A.titre), h('span.sous-titre', A.sous))),
    h('div.contenu', champ, zone,
      h('button.carte-lien', { on: { click: () => ecranLexique(racine, ici) } }, h('span.corps', h('b', A.lexique), h('span.petit', A.lexiqueAide)), h('span.fleche', '›')))));
}

/* ---------- dernière erreur (pour les tests de Red) ---------- */

const CLE = 'gr-derniere-erreur';
/** @returns {{t: number, texte: string}|null} */
export function derniereErreur() {
  try { const o = JSON.parse(localStorage.getItem(CLE) ?? 'null'); return o && typeof o.texte === 'string' ? o : null; } catch { return null; }
}
export function effacerErreur() { localStorage.removeItem(CLE); }
/** @param {unknown} e */
function noter(e) {
  const err = /** @type {any} */ (e);
  const texte = String(err?.stack || err?.message || err || '').split('\n').slice(0, 6).join('\n').slice(0, 1200);
  if (texte) try { localStorage.setItem(CLE, JSON.stringify({ t: Date.now(), texte })); } catch { /* plein */ }
}
if (typeof window !== 'undefined') {
  window.addEventListener('error', e => noter(e.error ?? e.message));
  window.addEventListener('unhandledrejection', e => noter(e.reason));
}

/** Panneau « Dernière erreur » (Réglages). @param {() => void} apres */
export function panneauErreur(apres) {
  const e = derniereErreur();
  panneau(A.derniereErreur, fermer => e ? [
    h('span.petit', new Date(e.t).toLocaleString('fr-BE')),
    h('pre', { style: 'margin:0;white-space:pre-wrap;font-size:calc(12px*var(--t));max-height:240px;overflow:auto;background:var(--creux);padding:10px;border-radius:10px' }, e.texte),
    h('button.btn.principal', { on: { click: async () => { try { await navigator.clipboard.writeText(`Gᴿ · ${new Date(e.t).toISOString()}\n${e.texte}`); message(A.copiee); } catch { message(A.pasCopiee); } } } }, A.copier),
    h('button.btn.moyen', { on: { click: () => { effacerErreur(); fermer(); apres(); } } }, A.effacer)
  ] : [h('p.aide', A.aucuneErreur)]);
}
