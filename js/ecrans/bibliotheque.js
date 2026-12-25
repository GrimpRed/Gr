// Exercices (Gᴿ 1.1, Q244, Q111, Q112) : la bibliothèque en familles et catégories repliables, avec ses
// filtres, le suivi de chaque fiche, les favoris, les routines, et les exercices à soi. Une fiche citée entre
// « » dans une étape s'ouvre depuis la séance ; cocher l'étape compte l'exercice comme fait.

import { h, afficher, panneau, message } from './dom.js';
import { T } from '../textes.js';
import * as coffre from '../stockage/coffre.js';
import { ajouter, changer, supprimer } from '../session.js';
import { ETATS, FAMILLES, CONTENU, ficheCitee, isoJour, mesFiches, nomsCites, normal, routineCitee } from '../noyau/fiches.js';
import { FICHES, ROUTINES } from '../noyau/bibliotheque.js';
import { QUALITES } from '../noyau/capacites.js';
import { section } from './tuiles.js';
import { roue } from './roue.js';
import { date, mesExercices } from './plancommun.js';

/** @typedef {import('../noyau/fiches.js').FicheSuivie} FicheSuivie */

const B = T.biblio;
const racineApp = () => /** @type {HTMLElement} */ (document.getElementById('app'));
/** Filtres, gardés tant que l'app tourne. */
const f0 = () => ({ texte: '', discipline: '', niveau: 0, etat: '', favori: false, qualite: '' });
let filtre = f0();

/** Une ligne « exercice ». @param {FicheSuivie} f @param {HTMLElement} racine @param {() => void} retour @param {() => void} [choisir] */
export const ligneFiche = (f, racine, retour, choisir) => h('button.ligne', { on: { click: choisir ?? (() => ecranFiche(racine, f.id, retour)) } },
  h('span.lib', `${f.favori ? '★ ' : ''}${f.nom}`, h('span.petit', [B.niveaux[f.niveau - 1], f.minutes ? B.min(f.minutes) : '', f.amoi ? B.amoi : f.changee ? B.changee : ''].filter(Boolean).join(' · '))),
  f.etat !== 'decouvrir' && h('span.mot', { class: `suivi-${f.etat}` }, B.etats[f.etat]), h('span.val', '›'));

/** Les fiches qui passent les filtres. @param {FicheSuivie[]} l @param {ReturnType<typeof f0>} f */
const filtrer = (l, f) => l.filter(x => (!f.texte || normal([x.nom, x.categorie, x.but, ...x.qualites.map(q => T.capacites.qualites[/** @type {'doigts'} */ (q)] ?? q)].join(' ')).includes(normal(f.texte)))
  && (!f.discipline || x.disciplines.includes(f.discipline) || (f.discipline === 'maison' && x.disciplines.includes('course'))) && (!f.niveau || x.niveau === f.niveau)
  && (!f.etat || x.etat === f.etat) && (!f.favori || x.favori) && (!f.qualite || x.qualites.includes(f.qualite)));

/** Familles, catégories puis fiches (repliables ; tout ouvert quand on filtre). @param {FicheSuivie[]} l @param {(f: FicheSuivie) => HTMLElement} ligne @param {boolean} ouvert */
function rangees(l, ligne, ouvert) {
  if (ouvert) return [h('div.lignes', ...l.map(ligne))];
  return FAMILLES.map(fam => {
    const ici = l.filter(x => x.famille === fam);
    if (!ici.length) return null;
    const cats = [...new Set(ici.map(x => x.categorie))];
    const lignes = (/** @type {string} */ c) => ici.filter(x => x.categorie === c).sort((a, b) => a.niveau - b.niveau).map(ligne);
    return section(`biblio:${fam}`, B.familles[fam], String(ici.length), () => cats.length > 1 ? cats.map(c => section(`biblio:${fam}:${c}`, c, String(ici.filter(x => x.categorie === c).length), () => lignes(c))) : lignes(cats[0]));
  });
}

/**
 * @param {HTMLElement} racine @param {() => void} retour @param {{qualite?: string}} [o]
 */
export function ecranBibliotheque(racine, retour, o = {}) {
  if (o.qualite) filtre = { ...f0(), qualite: o.qualite };
  const ici = () => ecranBibliotheque(racine, retour);
  const toutes = mesExercices();
  const zone = h('div', { style: 'display:flex;flex-direction:column;gap:10px' });
  const actif = () => Object.values(filtre).some(Boolean);
  const dessiner = () => {
    const l = filtrer(toutes, filtre);
    const nb = Object.fromEntries(ETATS.map(e => [e, toutes.filter(x => x.etat === e).length]));
    const bascule = (/** @type {Partial<typeof filtre>} */ v) => () => { filtre = { ...filtre, ...v }; dessiner(); };
    zone.replaceChildren(...[
      h('div.segments', { role: 'group', 'aria-label': B.discipline }, ...Object.entries(B.disciplines).map(([k, x]) => h('button', { 'aria-pressed': String(filtre.discipline === k), on: { click: bascule({ discipline: filtre.discipline === k ? '' : k }) } }, x))),
      h('div.segments', { role: 'group', 'aria-label': B.niveau }, ...B.niveaux.map((x, i) => h('button', { 'aria-pressed': String(filtre.niveau === i + 1), on: { click: bascule({ niveau: filtre.niveau === i + 1 ? 0 : i + 1 }) } }, x))),
      h('section.carte', { style: 'gap:8px' }, h('h2', B.monSuivi), h('div.boites', { style: 'grid-template-columns:1fr 1fr' }, ...ETATS.map(e => h('button.boite', { 'aria-pressed': String(filtre.etat === e), style: 'min-height:44px', on: { click: bascule({ etat: filtre.etat === e ? '' : e }) } }, `${B.etats[e]} ${nb[e]}`))),
        h('div.boites', { style: 'grid-template-columns:1fr 1fr' }, h('button.boite', { 'aria-pressed': String(filtre.favori), style: 'min-height:44px', on: { click: bascule({ favori: !filtre.favori }) } }, `★ ${B.favoris} ${toutes.filter(x => x.favori).length}`),
          h('button.boite', { 'aria-pressed': String(!!filtre.qualite), style: 'min-height:44px', on: { click: () => roue(B.qualites, [{ valeurs: [{ v: '', t: '—' }, ...QUALITES.map(q => ({ v: q, t: T.capacites.qualites[q] }))], choix: filtre.qualite }], ([q]) => { filtre = { ...filtre, qualite: String(q) }; dessiner(); }) } }, filtre.qualite ? T.capacites.qualites[/** @type {'doigts'} */ (filtre.qualite)] : B.qualites.split(' ')[0] + '…'))),
      actif() && h('div.ligne-titre-carte', h('span.petit', B.nFiches(l.length)), h('button.btn.petit-btn', { on: { click: () => { filtre = f0(); champ.value = ''; dessiner(); } } }, B.toutEffacer)),
      ...(l.length ? rangees(l, f => ligneFiche(f, racine, ici), actif()) : [h('p.aide', B.aucun)]),
      !actif() && section('biblio:routines', B.routines, String(ROUTINES.length), () => Object.entries(B.genres).map(([g, lib]) => { const r = ROUTINES.filter(x => x.genre === g); return section(`biblio:routines:${g}`, lib, String(r.length), () => r.map(x => h('button.ligne', { on: { click: () => ecranRoutine(racine, x.id, ici) } }, h('span.lib', x.nom), h('span.val', '›')))); }))
    ].filter(x => x instanceof Node));
  };
  const champ = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'search', placeholder: B.chercher, value: filtre.texte, 'aria-label': B.chercher, on: { input: () => { filtre = { ...filtre, texte: champ.value }; dessiner(); } } }));
  dessiner();
  afficher(racine, h('section.ecran', { 'data-nom': 'bibliotheque' },
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: () => { if (o.qualite) filtre = f0(); retour(); } } }, '‹'), h('div.titres', h('h1', B.titre), h('span.sous-titre', B.nFiches(toutes.length))), h('button.icone', { 'aria-label': B.plus, on: { click: () => editeurFiche(racine, ici) } }, '+')),
    h('div.contenu', champ, zone)));
}

/** Écrit un suivi (l'élément du carnet se crée au premier geste). @param {FicheSuivie} f @param {Record<string, unknown>} v */
async function suivre(f, v) {
  const e = f.elements[0];
  if (e) await changer(coffre.trouver(e.id) ?? e, v); else await ajouter('fiche', { base: f.id, ...v });
}

/** La fiche d'un exercice. @param {HTMLElement} racine @param {string} id @param {() => void} retour */
export function ecranFiche(racine, id, retour) {
  const toutes = mesExercices();
  const f = toutes.find(x => x.id === id);
  if (!f) { retour(); return; }
  const ici = () => ecranFiche(racine, id, retour);
  const auj = isoJour(Date.now());
  const faitAuj = f.dates.includes(auj);
  const bloc = (/** @type {string} */ titre, /** @type {string} */ texte) => texte ? h('section.carte', { style: 'gap:4px' }, h('h2', titre), h('span', { style: 'white-space:pre-line;line-height:1.5' }, texte)) : null;
  const suite = f.ensuite ? toutes.find(x => normal(x.nom) === normal(f.ensuite)) : undefined;
  const faire = async () => {
    /** @type {string[]} */
    const miennes = [...new Set(f.elements.flatMap(e => /** @type {string[]} */ (e.champs.dates?.v ?? [])))];
    // défaire ne retire que ce qui a été noté ici ; un jour qui vient d'une séance reste
    await suivre(f, { dates: miennes.includes(auj) ? miennes.filter(d => d !== auj) : [...miennes, auj].sort() });
    for (const e of f.elements.slice(1)) if (/** @type {string[]} */ (e.champs.dates?.v ?? []).includes(auj)) await changer(e, { dates: /** @type {string[]} */ (e.champs.dates.v).filter(d => d !== auj) });
    ici();
  };
  const options = () => panneau(f.nom, fermer => [h('div.lignes',
    h('button.ligne', { on: { click: () => { fermer(); editeurFiche(racine, ici, f); } } }, h('span.lib', B.modifier), h('span.val', '›')),
    f.changee && h('button.ligne', { on: { click: async () => { fermer(); for (const e of f.elements) await changer(e, Object.fromEntries(CONTENU.map(k => [k, null]))); ici(); } } }, h('span.lib', B.originale), h('span.val', '›')),
    f.amoi && h('button.ligne', { on: { click: async () => { fermer(); const r = await supprimer(f.elements); retour(); message(B.supprime, { annuler: async () => { await r(); retour(); } }); } } }, h('span.lib', { style: 'color:var(--echec-texte)' }, B.supprimer)))]);
  afficher(racine, h('section.ecran', { 'data-nom': 'fiche', 'data-ecran': `fiche:${id}` },
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('h1', f.nom),
      h('button.icone', { 'aria-label': f.favori ? B.retirerFavori : B.ajouterFavori, 'aria-pressed': String(f.favori), on: { click: async () => { for (const e of f.elements.slice(1)) if (e.champs.favori?.v) await changer(e, { favori: false }); await suivre(f, { favori: !f.favori }); ici(); } } }, f.favori ? '★' : '☆'),
      h('button.icone', { 'aria-label': T.options, on: { click: options } }, '⋯')),
    h('div.contenu',
      h('span.petit', [f.disciplines.map(d => T.seance.activites[/** @type {'bloc'} */ (d)] ?? d).join(' et '), B.niveaux[f.niveau - 1], f.minutes ? B.min(f.minutes) : '', f.amoi ? B.amoi : f.changee ? B.changee : ''].filter(Boolean).join(' · ')),
      h('section.carte', h('div.ligne-titre-carte', h('b', B.monSuivi), h('span.petit', B.nFois(f.dates.length, f.dates.length ? date(new Date(`${f.dates.at(-1)}T12:00`).getTime(), { day: 'numeric', month: 'short', year: 'numeric' }) : ''))),
        h('div.boites', { style: 'grid-template-columns:1fr 1fr', role: 'group', 'aria-label': B.monSuivi }, ...ETATS.map(e => h('button.boite', { 'aria-pressed': String(f.etat === e), style: 'min-height:44px', on: { click: async () => { await suivre(f, { etat: e }); ici(); } } }, B.etats[e]))),
        h('button.btn.tonal', { 'data-nom': 'fait-aujourdhui', 'aria-pressed': String(faitAuj), on: { click: faire } }, faitAuj ? B.dejaAujourdhui : B.faitAujourdhui)),
      bloc(B.dose, f.dose), bloc(B.reussi, f.reussi), bloc(B.but, f.but), bloc(B.comment, f.comment), bloc(B.securite, f.securite), bloc(B.erreurs, f.erreurs), bloc(B.facile, f.facile), bloc(B.difficile, f.difficile),
      f.depuis ? h('section.carte', { style: 'gap:4px' }, h('h2', B.depuis), h('span', f.depuis), h('span.petit', B.depuisAide)) : null,
      f.qualites.length > 0 && h('section.carte', { style: 'gap:8px' }, h('h2', B.qualites), h('div.rangee', { style: 'gap:6px' }, ...f.qualites.map(q => h('span.mot.stable', T.capacites.qualites[/** @type {'doigts'} */ (q)] ?? q))), f.tests.length > 0 && h('span.petit', `${B.tests} : ${f.tests.join(', ')}`)),
      suite && h('div.lignes', h('button.ligne', { on: { click: () => ecranFiche(racine, suite.id, ici) } }, h('span.lib', h('span.petit', B.ensuite), suite.nom), h('span.val', '›'))))));
}

/** Une routine : ses étapes, avec les fiches qu'elles citent. @param {HTMLElement} racine @param {string} id @param {() => void} retour */
function ecranRoutine(racine, id, retour) {
  const r = ROUTINES.find(x => x.id === id);
  if (!r) { retour(); return; }
  const ici = () => ecranRoutine(racine, id, retour);
  const toutes = mesExercices();
  afficher(racine, h('section.ecran', { 'data-nom': 'routine', 'data-ecran': `routine:${id}` },
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('h1', r.nom)),
    h('div.contenu', ...r.etapes.map(e => {
      const cites = [...new Set([...nomsCites(e.nom), ...nomsCites(e.texte)])].map(n => toutes.find(f => normal(f.nom) === n)).filter(x => x !== undefined);
      return h('section.carte', { style: 'gap:6px' }, h('div.ligne-titre-carte', h('b', e.nom), h('span.petit', e.duree)), h('span', { style: 'line-height:1.5' }, e.texte),
        cites.length > 0 && h('div.lignes.lignes-plates', ...cites.map(f => ligneFiche(/** @type {FicheSuivie} */ (f), racine, ici))));
    }))));
}

/** › d'une étape qui cite une fiche ou une routine (séance en cours, séance prévue). @param {string} etape @param {() => void} retour */
export function boutonFiche(etape, retour) {
  const f = ficheCitee(etape, listeLegere());
  const r = f ? undefined : routineCitee(etape);
  if (!f && !r) return null;
  return h('button.btn.petit-btn.discret.vers-fiche', { 'aria-label': B.voir(f?.nom ?? r?.nom ?? ''), on: { click: (/** @type {Event} */ e) => { e.stopPropagation(); if (f) ecranFiche(racineApp(), f.id, retour); else if (r) ecranRoutine(racineApp(), r.id, retour); } } }, '›');
}
/** Les fiches sans relire les séances (pour reconnaître un nom). */
const listeLegere = () => mesFiches(coffre.liste('fiche'), []);

/** Choisir un exercice dans la bibliothèque. @param {(nom: string, id: string) => void|Promise<void>} choisir */
export function choisirExercice(choisir) {
  panneau(B.choisir, fermer => {
    const toutes = mesExercices();
    const zone = h('div', { style: 'display:flex;flex-direction:column;gap:8px' });
    const pris = (/** @type {FicheSuivie} */ f) => () => { fermer(); void choisir(f.nom, f.id); };
    const dessiner = () => {
      const l = champ.value.trim() ? filtrer(toutes, { ...f0(), texte: champ.value }) : toutes;
      const fav = toutes.filter(x => x.favori);
      zone.replaceChildren(...[
        !champ.value.trim() && fav.length > 0 && h('div.groupe', h('span.titre', B.favoris), h('div.lignes', ...fav.map(f => ligneFiche(f, racineApp(), () => {}, pris(f))))),
        ...(l.length ? rangees(l, f => ligneFiche(f, racineApp(), () => {}, pris(f)), !!champ.value.trim()) : [h('p.aide', B.aucun)])
      ].filter(x => x instanceof Node));
    };
    const champ = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'search', placeholder: B.chercher, 'aria-label': B.chercher, on: { input: () => dessiner() } }));
    dessiner();
    return [champ, zone];
  });
}

/** Un exercice à soi, ou sa version d'une fiche de l'app (Q112). @param {HTMLElement} racine @param {() => void} retour @param {FicheSuivie} [f] */
function editeurFiche(racine, retour, f) {
  const v = { disciplines: [...(f?.disciplines ?? ['maison'])], niveau: f?.niveau ?? 1, minutes: f?.minutes ?? 10, qualites: [...(f?.qualites ?? [])] };
  const nom = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'text', maxlength: 80, value: f?.nom ?? '', 'aria-label': B.nom }));
  /** @type {Record<string, HTMLTextAreaElement>} */
  const champs = {};
  for (const k of /** @type {const} */ (['but', 'comment', 'dose', 'reussi', 'securite', 'erreurs', 'facile', 'difficile'])) { champs[k] = /** @type {HTMLTextAreaElement} */ (h('textarea.texte', { rows: k === 'comment' ? 5 : 2, maxlength: 2000, 'aria-label': B[k] })); champs[k].value = f?.[k] ?? ''; champs[k].style.minHeight = k === 'comment' ? '120px' : '64px'; }
  const err = h('p.erreur', { role: 'alert' });
  const zone = h('div', { style: 'display:flex;flex-direction:column;gap:12px' });
  const bascule = (/** @type {string[]} */ l, /** @type {string} */ x) => l.includes(x) ? l.filter(y => y !== x) : [...l, x];
  const d = () => zone.replaceChildren(
    h('div.groupe', h('span.titre', B.discipline), h('div.boites', { style: 'grid-template-columns:repeat(4,1fr)' }, ...['bloc', 'voie', 'maison', 'course'].map(k => h('button.boite', { 'aria-pressed': String(v.disciplines.includes(k)), on: { click: () => { v.disciplines = bascule(v.disciplines, k); d(); } } }, T.seance.activites[/** @type {'bloc'} */ (k)])))),
    h('div.groupe', h('span.titre', B.niveau), h('div.segments', ...B.niveaux.map((x, i) => h('button', { 'aria-pressed': String(v.niveau === i + 1), on: { click: () => { v.niveau = i + 1; d(); } } }, x)))),
    h('div.lignes', h('button.ligne', { on: { click: () => roue(B.minutes, [{ valeurs: [2, 3, 5, 10, 15, 20, 30, 45, 60, 90, 180].map(n => ({ v: n, t: B.min(n) })), choix: v.minutes }], ([x]) => { v.minutes = Number(x); d(); }) } }, h('span.lib', B.minutes), h('span.val', B.min(v.minutes)), h('span.val', '›'))),
    h('div.groupe', h('span.titre', B.qualites), h('div.boites', { style: 'grid-template-columns:repeat(3,1fr)' }, ...QUALITES.map(q => h('button.boite', { 'aria-pressed': String(v.qualites.includes(q)), on: { click: () => { v.qualites = bascule(v.qualites, q); d(); } } }, T.capacites.qualites[q])))));
  d();
  const enregistrer = async () => {
    const n = nom.value.trim();
    if (!n) { err.textContent = B.nomManque; return; }
    if (mesExercices().some(x => x.id !== f?.id && normal(x.nom) === normal(n))) { err.textContent = B.nomPris; return; }
    /** @type {Record<string, unknown>} */
    let val = { nom: n, ...v, ...Object.fromEntries(Object.entries(champs).map(([k, c]) => [k, c.value.trim()])) };
    if (f && !f.amoi) {
      // seulement ce qui diffère de l'original : une fiche corrigée dans l'app continue de suivre
      const o = /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (FICHES.find(x => x.id === f.id)));
      val = Object.fromEntries(Object.entries(val).map(([k, x]) => [k, JSON.stringify(x) === JSON.stringify(o[k]) ? null : x]));
      await suivre(f, val);
    } else if (f) await changer(f.elements[0], val);
    else await ajouter('fiche', { base: '', ...val });
    retour();
  };
  afficher(racine, h('section.ecran', { 'data-nom': 'editeur-fiche' },
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('h1', f ? B.modifier : B.plus)),
    h('div.contenu', h('label.champ', B.nom, nom), err, zone, ...Object.entries(champs).map(([k, c]) => h('label.champ', k === 'comment' ? `${B.comment} · ${B.uneParLigne}` : B[/** @type {'but'} */ (k)], c))),
    h('div.bas.rangee', h('button.btn', { on: { click: retour } }, T.cycle.annuler), h('button.btn.principal', { on: { click: enregistrer } }, T.enregistrer))));
}
