// Exercices (Gᴿ 1.1, Q244, Q111, Q112) : la bibliothèque en familles et catégories repliables, avec ses
// filtres, le suivi de chaque fiche, les favoris, les routines, et les exercices à soi. Une fiche citée entre
// « » dans une étape s'ouvre depuis la séance ; cocher l'étape compte l'exercice comme fait.

import { h, afficher, ligneSigne, panneau, message } from './dom.js';
import { T } from '../textes.js';
import * as coffre from '../stockage/coffre.js';
import { ajouter, changer, ensemble, supprimer } from '../session.js';
import { ETATS, FAMILLES, CONTENU, ficheCitee, isoJour, mesFiches, nomsCites, normal, routineCitee } from '../noyau/fiches.js';
import { FICHES, ROUTINES } from '../noyau/bibliotheque.js';
import { QUALITES } from '../noyau/capacites.js';
import { section } from './tuiles.js';
import { roue } from './roue.js';
import { barreFiltres } from './filtres.js';
import { date, mesDeparts, mesExercices } from './plancommun.js';
import { ordreFiches, rangGrimpeur } from '../noyau/entrainement.js';
import { mesNiveaux } from './parties.js';
import { cartesProgression } from './charges.js';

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
  && (!f.etat || x.etat === f.etat || (f.etat === 'essaye' && x.etat === 'reussi')) && (!f.favori || x.favori) && (!f.qualite || x.qualites.includes(f.qualite)));

/** Une liste de fiches dans l'ordre choisi (PR12) ; « tous » : l'ordre de la bibliothèque. @param {FicheSuivie[]} l */
const ranger = (l) => { const q = mesDeparts().exercices, rg = rangGrimpeur(mesNiveaux()); return [...l].sort((a, b) => ordreFiches(a, b, q, rg)); };
/** Les catégories d'une famille, repliables (une seule : ses fiches). @param {string} cle @param {FicheSuivie[]} l @param {(f: FicheSuivie) => HTMLElement} ligne */
function rangees(cle, l, ligne) {
  const quoi = mesDeparts().exercices, rg = rangGrimpeur(mesNiveaux()), cats = [...new Set(l.map(x => x.categorie))];
  // 1.9 (PR12) : « exercices montrés d'abord »
  const fiches = (/** @type {string} */ c) => l.filter(x => x.categorie === c).sort((a, b) => ordreFiches(a, b, quoi === 'tous' ? 'debutant' : quoi, rg)).map(ligne);
  return cats.length > 1 ? cats.map(c => section(`biblio:${cle}:${c}`, c, String(l.filter(x => x.categorie === c).length), () => fiches(c))) : [h('div.lignes', ...fiches(cats[0]))];
}
/** Une famille et ses catégories. @param {HTMLElement} racine @param {string} fam @param {() => void} retour */
function ecranFamille(racine, fam, retour) {
  const ici = () => ecranFamille(racine, fam, retour), l = mesExercices().filter(x => x.famille === fam);
  if (!l.length) { retour(); return; }
  afficher(racine, h('section.ecran', { 'data-nom': 'famille', 'data-ecran': `famille:${fam}` },
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('h1', B.familles[/** @type {'force'} */ (fam)])),
    h('div.contenu', ...rangees(fam, l, f => ligneFiche(f, racine, ici)))));
}
/** Les routines, par genre. @param {HTMLElement} racine @param {() => void} retour */
function ecranRoutines(racine, retour) {
  const ici = () => ecranRoutines(racine, retour);
  afficher(racine, h('section.ecran', { 'data-nom': 'routines', 'data-ecran': 'routines' },
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('h1', B.routines)),
    h('div.contenu', ...Object.entries(B.genres).map(([g, lib]) => { const r = ROUTINES.filter(x => x.genre === g); return section(`biblio:routines:${g}`, lib, String(r.length), () => r.map(x => h('button.ligne', { on: { click: () => ecranRoutine(racine, x.id, ici) } }, h('span.lib', x.nom), h('span.val', '›')))); }))));
}
const SIGNE_FAMILLE = { technique: 'M4 19l3-9 5-4 6 3 2 10z', force: 'M4 9v6M7 6v12M17 6v12M20 9v6M7 12h10', methode: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l2 2M10 2h4', prevention: 'M12 21c0-6 2-10 8-12 0 7-3 11-8 12zM12 21c0-4-2-7-7-8 0 5 3 7 7 8z', tests: 'M4 20V11M10 20V4M16 20v-6M22 20H2', amoi: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-5 4-7 8-7s8 2 8 7' };

/**
 * Exercices (1.7, R49, toile page 33, Y27) : chercher, filtrer (Tout, ★ Favoris, et le reste derrière « Plus »), mon suivi en trois
 * cases qui filtrent aussi, puis les familles. @param {HTMLElement} racine @param {() => void} retour @param {{qualite?: string}} [o]
 */
export function ecranBibliotheque(racine, retour, o = {}) {
  if (o.qualite) filtre = { ...f0(), qualite: o.qualite };
  const ici = () => ecranBibliotheque(racine, retour);
  const toutes = mesExercices();
  const zone = h('div', { style: 'display:flex;flex-direction:column;gap:11px' });
  const actif = () => Object.values(filtre).some(Boolean);
  const dessiner = () => {
    const l = filtrer(toutes, filtre), n = (/** @type {string[]} */ ...e) => toutes.filter(x => e.includes(x.etat)).length;
    const mettre = (/** @type {Partial<typeof filtre>} */ v) => { filtre = { ...f0(), texte: filtre.texte, ...v }; dessiner(); };
    const nb = (/** @type {Partial<typeof filtre>} */ v) => filtrer(toutes, { ...f0(), ...v }).length;
    const plus = [...Object.entries(B.disciplines).map(([k, lib]) => ({ k: `d:${k}`, lib, n: nb({ discipline: k }) })), ...B.niveaux.map((lib, i) => ({ k: `n:${i + 1}`, lib, n: nb({ niveau: i + 1 }) })), { k: 'q', lib: filtre.qualite ? T.capacites.qualites[/** @type {'doigts'} */ (filtre.qualite)] : B.uneQualite }];
    const choisi = filtre.favori ? 'fav' : filtre.discipline ? `d:${filtre.discipline}` : filtre.niveau ? `n:${filtre.niveau}` : filtre.qualite ? 'q' : filtre.etat ? '-' : '';
    const choisir = (/** @type {string} */ k) => { const [t, v] = k.split(':'); if (k === 'q') roue(B.qualites, [{ valeurs: QUALITES.map(q => ({ v: q, t: T.capacites.qualites[q] })), choix: filtre.qualite || QUALITES[0] }], ([q]) => mettre({ qualite: String(q) })); else mettre(k === 'fav' ? { favori: true } : t === 'd' ? { discipline: v } : t === 'n' ? { niveau: Number(v) } : {}); };
    const case_ = (/** @type {string} */ k, /** @type {string} */ lib, /** @type {number} */ v) => h('button.etat-suivi', { class: k, 'aria-pressed': String(filtre.etat === k), on: { click: () => mettre({ etat: filtre.etat === k ? '' : k }) } }, h('b', String(v)), lib);
    const part = (/** @type {number} */ v) => `width:${(v / Math.max(1, toutes.length) * 100).toFixed(1)}%`;
    zone.replaceChildren(...[
      barreFiltres({ aria: B.filtrer, visibles: [{ k: '', lib: T.carnet.tout }, { k: 'fav', lib: `★ ${B.favoris}` }], plus, choisi, choisir }),
      h('section.carte', { 'data-nom': 'mon-suivi' }, h('h2', B.monSuivi, h('span.petit', B.nFiches(toutes.length))),
        h('div.barre-suivi', { 'aria-hidden': 'true' }, h('span.maitrise', { style: part(n('maitrise')) }), h('span.essaye', { style: part(n('essaye', 'reussi')) })),
        h('div.etats-suivi', case_('maitrise', B.maitrises, n('maitrise')), case_('essaye', B.essayes, n('essaye', 'reussi')), case_('decouvrir', B.aDecouvrir, n('decouvrir')))),
      ...(actif() ? [h('div.ligne-titre-carte', h('span.petit', B.nFiches(l.length)), h('button.btn.petit-btn', { on: { click: () => { filtre = f0(); champ.value = ''; dessiner(); } } }, B.toutEffacer)),
        l.length ? h('div.lignes', ...ranger(l).map(f => ligneFiche(f, racine, ici))) : h('p.aide', B.aucun)]
        : [h('section.carte', { 'data-nom': 'familles' }, h('h2', B.lesFamilles),
          ...FAMILLES.map(fam => { const m = toutes.filter(x => x.famille === fam).length; return m ? ligneSigne(SIGNE_FAMILLE[fam], B.familles[fam], B.nFiches(m), () => ecranFamille(racine, fam, ici), { nom: `famille-${fam}` }) : null; }),
          ligneSigne('M4 6l1.500 1.500L8 5M4 12l1.500 1.500L8 11M4 18l1.500 1.500L8 17M11 6h9M11 12h9M11 18h9', B.routines, B.nRoutines(ROUTINES.length), () => ecranRoutines(racine, ici), { nom: 'routines' }))])
    ].filter(x => x instanceof Node));
  };
  const champ = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'search', placeholder: B.chercher, value: filtre.texte, 'aria-label': B.chercher, on: { input: () => { filtre = { ...filtre, texte: champ.value }; dessiner(); } } }));
  dessiner();
  afficher(racine, h('section.ecran', { 'data-nom': 'bibliotheque', 'data-ecran': 'exercices' },
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: () => { if (o.qualite) filtre = f0(); retour(); } } }, '‹'), h('h1', B.titre), h('button.icone', { 'aria-label': B.plus, on: { click: () => editeurFiche(racine, ici) } }, '+')),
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
    await ensemble(async () => {
      await suivre(f, { dates: miennes.includes(auj) ? miennes.filter(d => d !== auj) : [...miennes, auj].sort() });
      for (const e of f.elements.slice(1)) if (/** @type {string[]} */ (e.champs.dates?.v ?? []).includes(auj)) await changer(e, { dates: /** @type {string[]} */ (e.champs.dates.v).filter(d => d !== auj) });
    });
    ici();
  };
  const options = () => panneau(f.nom, fermer => [h('div.lignes',
    h('button.ligne', { on: { click: () => { fermer(); editeurFiche(racine, ici, f); } } }, h('span.lib', B.modifier), h('span.val', '›')),
    f.changee && h('button.ligne', { on: { click: async () => { fermer(); await ensemble(async () => { for (const e of f.elements) await changer(e, Object.fromEntries(CONTENU.map(k => [k, null]))); }); ici(); } } }, h('span.lib', B.originale), h('span.val', '›')),
    f.amoi && h('button.ligne', { on: { click: async () => { fermer(); const r = await supprimer(f.elements); retour(); message(B.supprime, { annuler: async () => { await r(); retour(); } }); } } }, h('span.lib', { style: 'color:var(--echec-texte)' }, B.supprimer)))]);
  afficher(racine, h('section.ecran', { 'data-nom': 'fiche', 'data-ecran': `fiche:${id}` },
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('h1', f.nom),
      h('button.icone', { 'aria-label': f.favori ? B.retirerFavori : B.ajouterFavori, 'aria-pressed': String(f.favori), on: { click: async () => { await ensemble(async () => { for (const e of f.elements.slice(1)) if (e.champs.favori?.v) await changer(e, { favori: false }); await suivre(f, { favori: !f.favori }); }); ici(); } } }, f.favori ? '★' : '☆'),
      h('button.icone', { 'aria-label': T.options, on: { click: options } }, '⋯')),
    h('div.contenu',
      h('span.petit', [f.disciplines.map(d => T.seance.activites[/** @type {'bloc'} */ (d)] ?? d).join(' et '), B.niveaux[f.niveau - 1], f.minutes ? B.min(f.minutes) : '', f.amoi ? B.amoi : f.changee ? B.changee : ''].filter(Boolean).join(' · ')),
      h('section.carte', h('div.ligne-titre-carte', h('b', B.monSuivi), h('span.petit', B.nFois(f.dates.length, f.dates.length ? date(new Date(`${f.dates.at(-1)}T12:00`).getTime(), { day: 'numeric', month: 'short', year: 'numeric' }) : ''))),
        h('div.boites', { style: 'grid-template-columns:1fr 1fr', role: 'group', 'aria-label': B.monSuivi }, ...ETATS.map(e => h('button.boite', { 'aria-pressed': String(f.etat === e), style: 'min-height:44px', on: { click: async () => { await suivre(f, { etat: e }); ici(); } } }, B.etats[e]))),
        h('button.btn.tonal', { 'data-nom': 'fait-aujourdhui', 'aria-pressed': String(faitAuj), on: { click: faire } }, faitAuj ? B.dejaAujourdhui : B.faitAujourdhui)),
      ...cartesProgression(f, v => suivre(f, v), ici),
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
        ...(!l.length ? [h('p.aide', B.aucun)] : champ.value.trim() ? [h('div.lignes', ...l.map(f => ligneFiche(f, racineApp(), () => {}, pris(f))))]
          : FAMILLES.filter(fam => l.some(x => x.famille === fam)).map(fam => { const m = l.filter(x => x.famille === fam); return section(`biblio:${fam}`, B.familles[fam], String(m.length), () => rangees(fam, m, f => ligneFiche(f, racineApp(), () => {}, pris(f)))); }))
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
