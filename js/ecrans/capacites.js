// Capacités et batterie de tests (Gᴿ 1.1, Q237, Q273, toile pages 24 et 25, Moi2 et Out2).
// Le profil compare l'athlète à lui-même ; chaque qualité montre son test, sa valeur, celle d'avant et sa
// tendance ; la batterie se modifie entièrement et accueille des tests à soi.

import { memesPeriodes } from '../noyau/anpasse.js';
import { h, afficher, panneau, message } from './dom.js';
import { T } from '../textes.js';
import * as coffre from '../stockage/coffre.js';
import { ajouter, changer, ensemble, monCarnet, supprimer } from '../session.js';
import { lire } from '../noyau/modele.js';
import { JOUR } from '../noyau/calculs.js';
import { statut, minuit } from '../noyau/plan.js';
import { AUTO, BATTERIE, CLE_AUTO, QUALITES, autoActive, ecrire, lireValeur, meilleur, memeNom, part, profil, tendance, valeurs, versionDe } from '../noyau/capacites.js';
import { parQualite } from '../noyau/fiches.js';
import { ecartCotes, sansPoids } from '../noyau/mesures.js';
import { champPoids, lirePoids, noterUneValeur } from './saisirtest.js';
import { roue, nombres } from './roue.js';
import { radar, courbe } from './graphes.js';
import { date, elementsTests, mesExercices, mesMesures, mesMesuresBrutes, mesObjectifs, mesPrevues, mesSeances, mesTests, pastilleMot, touteLaCarriere } from './plancommun.js';
import { iso, depuisIso, fichePrevue } from './prevue.js';
import { nouvelleJourneeTests, prevoirTests } from './tests.js';
import { ecranBibliotheque, ligneFiche } from './bibliotheque.js';

/** @typedef {import('../noyau/capacites.js').Test} Test */
/** @typedef {import('../noyau/capacites.js').Qualite} Qualite */

const C = T.capacites, B = T.batterie;
const etat = { vue: /** @type {'profil'|'qualite'|'historique'} */ ('profil') };
const jma = (/** @type {number} */ t) => date(t, { day: 'numeric', month: 'short', year: 'numeric' });
/** Le nom court d'une ligne d'auto-évaluation. @param {string} n */
const court = (n) => T.tests.autoLignes[/** @type {'Lecture · auto-évaluation'} */ (n)]?.[0] ?? n;

/** Le radar du profil. @param {Test[]} tests @param {number} [taille] */
export function dessinProfil(tests, taille) {
  return radar(profil(tests, mesMesures()).map(p => ({ lib: C.qualites[p.qualite], part: p.part, avant: p.avant })), C.profilAria, { taille });
}

/** La prochaine journée tests prévue. */
export const prochaineJournee = () => mesPrevues().filter(p => String(lire(p, 'activite', '')) === 'tests' && ['aujourdhui', 'avenir'].includes(statut(p, mesSeances()))).sort((a, b) => Number(lire(a, 'jour', 0)) - Number(lire(b, 'jour', 0)))[0];

/**
 * @param {HTMLElement} racine @param {() => void} retour @param {(id: string) => void} ouvrirSeance
 */
export function ecranCapacites(racine, retour, ouvrirSeance) {
  const ici = () => ecranCapacites(racine, retour, ouvrirSeance);
  touteLaCarriere('[data-nom="capacites"]', ici);
  const tests = mesTests();
  const mesures = mesMesures();
  const avecValeurs = tests.map(t => ({ t, vs: valeurs(t.nom, mesures) }));
  const autos = AUTO.map(a => ({ a, vs: valeurs(a.nom, mesures) }));
  const p = profil(tests, mesures);
  const travail = parQualite(mesExercices(), Date.now() - 91 * JOUR);
  const derniere = Math.max(0, ...avecValeurs.flatMap(x => x.vs.map(v => v.date)), ...autos.flatMap(x => x.vs.map(v => v.date)), ...mesures.map(m => Number(lire(m, 'date', 0))));

  /** Une ligne « nom, mot, barre, valeur, avant ». @param {string} nom @param {Array<{v: number}>} vs @param {string} unite @param {'haut'|'bas'} sens @param {() => void} f @param {number} [sur5] */
  const ligneValeur = (nom, vs, unite, sens, f, sur5) => {
    const l = vs.map(x => x.v), v = l.at(-1), n = Math.min(4, l.length), av = l.length > 1 ? l.at(-n) : undefined;   // 1.9 (PB1) : la valeur à laquelle le mot compare
    const ec = (/** @type {number} */ x) => sur5 ? `${x} / 5` : ecrire(x, unite);
    return h('button.ligne-capacite', { on: { click: f } },
      h('span.tete-capacite', h('span.lib', nom), v === undefined ? h('span.petit', C.aucuneValeur) : pastilleMot(tendance(vs, sens).mot), h('span.fleche', '›')),
      v !== undefined && h('span.barre-capacite', h('span.barre-obj.tests', h('span', { style: `width:${Math.round((sur5 ? v / 5 : part(v, l, sens)) * 100)}%` })), h('b', ec(v)), av !== undefined && h('span.petit', n > 2 ? C.ilYaTests(ec(av), n - 1) : C.avant(ec(av)))));
  };
  const parQual = () => QUALITES.map(q => {
    const ts = avecValeurs.filter(x => x.t.qualite === q && (x.t.actif || x.vs.length));
    const as = autos.filter(x => x.a.qualite === q);
    if (!ts.length && !as.length) return null;
    const vides = !ts.some(x => x.vs.length) && !as.some(x => x.vs.length);
    return h('section.carte', { class: vides ? 'grise' : '', style: 'gap:4px' }, h('div.ligne-titre-carte', h('b', C.qualites[q]), travail[q] ? h('button.btn.petit-btn.discret', { on: { click: () => ecranBibliotheque(racine, ici, { qualite: q }) } }, C.travail(travail[q])) : null),
      ...ts.map(({ t, vs }) => ligneValeur(t.nom, vs, t.unite, t.sens, () => ficheTest(racine, t.cle, ici))),
      ...as.map(({ a, vs }) => ligneValeur(court(a.nom), vs, '/ 5', 'haut', () => ficheTest(racine, a.nom, ici), 5)));
  });
  const historique = () => {
    /** @type {Map<string, Array<{nom: string, v: string, t: number}>>} */
    const jours = new Map();
    for (const { t, vs } of avecValeurs) for (const v of vs) { const k = iso(v.date); jours.set(k, [...(jours.get(k) ?? []), { nom: t.nom, v: ecrire(v.v, t.unite), t: v.date }]); }
    for (const { a, vs } of autos) for (const v of vs) { const k = iso(v.date); jours.set(k, [...(jours.get(k) ?? []), { nom: court(a.nom), v: `${v.v} / 5`, t: v.date }]); }
    // 1.2 (Q344) : les valeurs d'un test renommé ou supprimé restent lisibles ici, sous leur ancien nom
    const connus = [...tests.map(t => t.nom), ...AUTO.map(a => a.nom)];
    for (const m of mesures) { const nom = String(lire(m, 'test', '')), t = Number(lire(m, 'date', 0)); if (!nom || !t || connus.some(c => memeNom(c, nom))) continue; const k = iso(t); jours.set(k, [...(jours.get(k) ?? []), { nom: `${nom} (${B.ancienTest})`, v: ecrire(Number(lire(m, 'valeur', 0)), String(lire(m, 'unite', ''))), t }]); }
    return [...jours].sort((a, b) => b[0].localeCompare(a[0])).map(([k, l]) => h('section.carte', { style: 'gap:6px' }, h('b', jma(depuisIso(k))), ...l.map(x => h('div.ligne-resultat', h('span', x.nom), h('b', x.v)))));
  };
  const vide = h('section.vide', h('b', C.vide), h('span', C.videAide));
  const prochaine = prochaineJournee();
  const corps = !derniere ? [vide] : etat.vue === 'historique' ? historique() : [
    etat.vue === 'profil' && h('section.carte.centre', dessinProfil(tests, 340), p.filter(x => x.part !== null).length < 3 && h('b', C.profilVide),
      h('p.petit', { style: 'margin:0' }, C.legende), h('button.btn.petit-btn.discret', { on: { click: () => panneau(T.aide.commentCalcule, () => [h('p', { style: 'margin:0;line-height:1.5' }, C.calcul)]) } }, `ⓘ ${T.aide.commentCalcule}`)),
    ...(etat.vue === 'qualite' ? parQual() : [])];
  afficher(racine, h('section.ecran', { 'data-nom': 'capacites', 'data-ecran': `capacites|${etat.vue}` },
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('div.titres', h('h1', C.titre), derniere && h('span.sous-titre', T.moi.dernierTest(jma(derniere))))),
    h('div.contenu',
      h('div.segments', { role: 'group', 'aria-label': C.titre }, ...(/** @type {const} */ (['profil', 'qualite', 'historique'])).map(k => h('button', { 'aria-pressed': String(etat.vue === k), on: { click: () => { etat.vue = k; ici(); } } }, C.vues[k]))),
      ...corps,
      h('div.lignes',
        h('button.ligne', { 'data-nom': 'faire-tests', on: { click: async () => { const s = await nouvelleJourneeTests(); ouvrirSeance(s.id); } } }, h('span.lettre-act.tests', { 'aria-hidden': 'true' }, 'T'), h('span.lib', C.journee, h('span.petit', C.journeeAide)), h('span.val', '›')),
        prochaine ? h('button.ligne', { on: { click: () => fichePrevue(racine, prochaine.id, ici, ouvrirSeance) } }, h('span.lib', C.prochaine), h('span.val', date(Number(lire(prochaine, 'jour', 0)), { weekday: 'short', day: 'numeric', month: 'short' })), h('span.val', '›'))
          : h('button.ligne', { on: { click: () => prevoirTests(ici) } }, h('span.lib', C.prevoir), h('span.val', '›')),
        h('button.ligne', { 'data-nom': 'batterie', on: { click: () => ecranBatterie(racine, ici) } }, h('span.lib', C.batterie), h('span.val', C.nTests(tests.filter(t => t.actif).length)), h('span.val', '›'))))));
}

/** Un test : sa courbe, ses valeurs, son protocole. @param {HTMLElement} racine @param {string} cle celle du test, ou le nom d'une ligne d'auto-évaluation @param {() => void} retour */
export function ficheTest(racine, cle, retour) {
  const auto = AUTO.find(a => a.nom === cle);
  const t = mesTests().find(x => x.cle === cle);
  if (!t && !auto) { retour(); return; }
  const ici = () => ficheTest(racine, cle, retour);
  touteLaCarriere('[data-nom="fiche-test"]', ici);
  const nom = t?.nom ?? cle, unite = t?.unite ?? '/ 5', sens = t?.sens ?? 'haut';
  const vs = valeurs(nom, mesMesures());
  const l = vs.map(x => x.v);
  const ec = (/** @type {number} */ v) => auto ? `${v} / 5` : ecrire(v, unite);
  const fiches = t ? mesExercices().filter(f => f.tests.some(x => memeNom(x, BATTERIE.find(b => b.cle === t.cle)?.nom ?? t.nom))) : [];
  const td = tendance(vs, sens), dernierV = vs.at(-1), ecart = dernierV ? ecartCotes(dernierV.g, dernierV.d, sens) : null, seules = t ? sansPoids(mesMesuresBrutes(), t) : [];
  const cotesDe = (/** @type {{g?: number, d?: number}} */ x) => [x.g !== undefined ? C.gauche(ec(x.g)) : '', x.d !== undefined ? C.droite(ec(x.d)) : ''].filter(Boolean).join(' · ');
  const noter = () => t ? noterUneValeur(t, nom, () => { message(T.cap.mesureNotee); ici(); }) : panneau(nom, fermer => {
    const v = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'text', inputmode: 'decimal', maxlength: 8, 'aria-label': T.tests.valeur(unite) }));
    const d = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'date', value: iso(Date.now()), max: iso(Date.now()), 'aria-label': T.cap.quand }));
    const err = h('p.erreur', { role: 'alert' });
    return [h('label.champ', T.tests.valeur(unite), v), h('label.champ', T.cap.quand, d), err, h('button.btn.principal', { on: { click: async () => {
      const n = lireValeur(v.value, unite);
      if (n === null || (auto && (n < 1 || n > 5))) { err.textContent = T.tests.valeurFausse; return; }
      const j = d.value ? depuisIso(d.value) : minuit(Date.now());
      await ajouter('mesure', { date: j === minuit(Date.now()) ? Date.now() : j, test: nom, valeur: n, unite });
      fermer(); message(T.cap.mesureNotee); ici();
    } } }, T.enregistrer)];
  });
  afficher(racine, h('section.ecran', { 'data-nom': 'fiche-test', 'data-ecran': `test:${cle}` },
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('h1', auto ? court(nom) : nom), t && h('button.icone', { 'aria-label': B.modifier, on: { click: () => editeurTest(racine, ici, t) } }, '✎')),
    h('div.contenu',
      h('section.carte', h('div.ligne-titre-carte', h('b', t ? C.qualites[t.qualite] : C.auto), pastilleMot(vs.length ? td.mot : '')),
        vs.length > 0 && h('div.grande-valeur', h('b', ec(l[l.length - 1])), h('span.petit', `${jma(vs[vs.length - 1].date)}${l.length > 1 ? ` · ${C.avant(ec(l[l.length - 2]))}` : ''} · ${C.record} : ${ec(meilleur(l, sens))}`)),
        vs.length > 1 ? courbe(vs.map(x => ({ t: x.date, v: x.v })), { min: auto ? 1 : Math.min(...l), max: auto ? 5 : Math.max(...l), classe: 'tests', haut: 90, aria: `${nom} : ${vs.map(x => ec(x.v)).join(', ')}` }) : null,
        dernierV && cotesDe(dernierV) && h('div.deux-cotes', { 'data-nom': 'deux-cotes' }, ...(/** @type {const} */ (['g', 'd'])).map(k => h('div.un-cote', { class: ecart && ecart.pct && ecart.faible === k ? 'faible' : '' }, h('span.petit', T.seance.cotes[k === 'g' ? 'gauche' : 'droite']), h('b', dernierV[k] === undefined ? '–' : ec(Number(dernierV[k])))))),
        ecart && h('span.petit', { 'data-nom': 'ecart' }, ecart.pct ? C.ecart(ecart.pct, ecart.faible === 'g') : C.sansEcart),
        t?.relatif && h('span.petit', C.relatifAide),
        !vs.length && h('span.petit', C.aucuneValeur),
        // 1.9 (PR18)
        ...memesPeriodes(vs).slice(0, 3).map(({ ans, x }) => h('div.ligne-resultat', { 'data-nom': 'an-passe' }, h('span', ans === 1 ? T.anPasse.test : T.anPasse.ilYa(ans), h('span.petit', ` ${jma(x.date)}`)), h('b', ec(x.v)))),
        h('button.btn.tonal', { 'data-nom': 'noter-valeur', on: { click: noter } }, C.noter)),
      t && t.protocole && h('section.carte', h('h2', C.protocole), conditions(t) && h('b', { 'data-nom': 'conditions' }, conditions(t)), h('span', { style: 'line-height:1.5' }, t.protocole), h('span.petit', t.sens === 'bas' ? B.moins : B.plus)),
      t?.doigts && h('div.rappel', { style: 'padding:10px 12px' }, h('span', B.doigtsAide)),
      vs.length > 0 && h('section.carte', { style: 'gap:2px' }, h('h2', C.valeursTitre), h('div.lignes.lignes-plates', ...[...vs].reverse().map(x => {
        const calcul = x.id.startsWith('calcul-');
        return calcul ? h('div.ligne', h('span.lib', jma(x.date), h('span.petit', C.deMonJour)), h('b', ec(x.v)))
          : h('button.ligne', { on: { click: () => panneau(`${ec(x.v)} · ${jma(x.date)}`, fermer => [h('button.btn.danger', { on: { click: async () => { const m = (x.ids ?? [x.id]).map(i => coffre.trouver(i)).filter(y => y !== undefined); fermer(); if (!m.length) return; const r = await supprimer(m); ici(); message(C.supprimee, { annuler: async () => { await r(); ici(); } }); } } }, C.supprimer)]) } }, h('span.lib', jma(x.date), (cotesDe(x) || t?.cotes) && h('span.petit', cotesDe(x) || C.sansCote)), h('b', ec(x.v)), h('span.val', '›'));
      }))),
      seules.length > 0 && h('section.carte', { style: 'gap:2px', 'data-nom': 'sans-poids' }, h('h2', C.sansPoids), h('p.petit', { style: 'margin:0' }, C.sansPoidsAide), h('div.lignes.lignes-plates', ...seules.map(m => h('button.ligne', { on: { click: () => poserPoids(m, ici) } }, h('span.lib', jma(Number(lire(m, 'date', 0))), lire(m, 'cote', '') && h('span.petit', T.seance.cotes[String(lire(m, 'cote', '')) === 'g' ? 'gauche' : 'droite'].toLowerCase())), h('b', ecrire(Number(lire(m, 'valeur', 0)), t?.uniteSaisie ?? '')), h('span.val', '›'))))),
      fiches.length > 0 && h('section.carte', { style: 'gap:2px' }, h('h2', C.exercices), h('div.lignes.lignes-plates', ...fiches.map(f => ligneFiche(f, racine, ici)))))));
}

/** Ajouter le poids de ce jour-là à une valeur notée sans lui. @param {import('../noyau/modele.js').Element} m @param {() => void} apres */
function poserPoids(m, apres) {
  panneau(`${ecrire(Number(lire(m, 'valeur', 0)), String(lire(m, 'unite', '')))} · ${jma(Number(lire(m, 'date', 0)))}`, fermer => {
    const p = champPoids(0), err = h('p.erreur', { role: 'alert' });
    return [h('label.champ', C.poidsCeJour, p), err, h('button.btn.principal', { 'data-nom': 'poser-poids', on: { click: async () => { const k = lirePoids(p); if (!k) { err.textContent = T.tests.poidsFaux; return; } fermer(); await changer(coffre.trouver(m.id) ?? m, { corps: k }); apres(); } } }, T.enregistrer),
      h('button.btn.danger', { on: { click: async () => { fermer(); const r = await supprimer([m]); apres(); message(C.supprimee, { annuler: async () => { await r(); apres(); } }); } } }, C.supprimer)];
  });
}
/** « Prise de 20 mm · 10 s » (1.9). @param {{prise: number, tenue: number}} t */
export const conditions = (t) => [t.prise ? B.prise(t.prise) : '', t.tenue ? ecrire(t.tenue, 's') : ''].filter(Boolean).join(' · ');

/** La batterie (Out2). @param {HTMLElement} racine @param {() => void} retour */
export function ecranBatterie(racine, retour) {
  const ici = () => ecranBatterie(racine, retour);
  const tests = mesTests();
  const cocher = async (/** @type {Test} */ t) => {
    const suite = async () => { const e = t.amoi ? coffre.trouver(t.cle) : versionDe(elementsTests(), t.cle); if (e) await changer(e, { actif: !t.actif }); else await ajouter('test', { base: t.cle, actif: !t.actif }); ici(); };
    if (t.doigts && !t.actif) { panneau(B.doigtsTitre, fermer => [h('p', { style: 'margin:0;line-height:1.5' }, B.doigtsAide), h('button.btn', { 'data-nom': 'doigts-oui', on: { click: async () => { fermer(); await suite(); } } }, B.doigtsOui)]); return; }
    await suite();
  };
  const boite = (/** @type {boolean} */ oui, /** @type {string} */ nom, /** @type {() => void} */ f) => h('button.coche-batterie', { role: 'checkbox', 'aria-checked': String(oui), 'aria-label': B.cocher(nom), on: { click: f } }, h('span.case-cochee', { class: oui ? 'oui' : '', 'aria-hidden': 'true' }, oui ? '✓' : ''));
  const auto = autoActive(elementsTests());
  afficher(racine, h('section.ecran', { 'data-nom': 'batterie' },
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('div.titres', h('h1', B.titre)), h('button.icone', { 'aria-label': B.nouveau, on: { click: () => editeurTest(racine, ici) } }, '+')),
    h('div.contenu',
      ...QUALITES.map(q => { const l = tests.filter(t => t.qualite === q); return l.length ? h('div.groupe', h('span.titre', C.qualites[q]), h('div.lignes', ...l.map(t => h('div.ligne-batterie', boite(t.actif, t.nom, () => cocher(t)),
        h('button.ligne', { on: { click: () => ficheTest(racine, t.cle, ici) } }, h('span.lib', t.nom, h('span.petit', [t.unite, t.sens === 'bas' ? B.moins : B.plus, t.amoi ? B.amoi : t.change ? B.change : ''].filter(Boolean).join(' · '))), h('span.val', '›')))))) : null; }),
      h('div.groupe', h('span.titre', B.technique), h('div.lignes', h('div.ligne-batterie', boite(auto, B.auto, async () => { const e = versionDe(elementsTests(), CLE_AUTO); if (e) await changer(e, { actif: !auto }); else await ajouter('test', { base: CLE_AUTO, actif: !auto }); ici(); }),
        h('div.ligne', h('span.lib', B.auto, h('span.petit', B.autoAide)))))),
      h('p.petit', { style: 'margin:0' }, B.aide))));
}

/** Créer un test à soi, ou changer un test (celui de l'app garde son original). @param {HTMLElement} racine @param {() => void} retour @param {Test} [t] */
function editeurTest(racine, retour, t) {
  const v = { qualite: /** @type {Qualite} */ (t?.qualite ?? 'tirage'), sens: t?.sens ?? 'haut', essais: t?.essais ?? 1, repos: t?.repos ?? 120, cotes: t?.cotes ?? false, relatif: t?.relatif ?? false, prise: t?.prise ?? 0, tenue: t?.tenue ?? 0 };
  const nom = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'text', maxlength: 60, value: t?.nom ?? '', 'aria-label': B.nom }));
  const unite = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'text', maxlength: 12, value: t?.uniteSaisie ?? '', placeholder: B.uniteAide, 'aria-label': B.unite, on: { change: () => d() } }));
  const interrupteur = (/** @type {'cotes'|'relatif'} */ k) => h('button.ligne', { role: 'switch', 'aria-checked': String(v[k]), 'data-nom': `test-${k}`, on: { click: () => { v[k] = !v[k]; d(); } } }, h('span.lib', B[k], h('span.petit', B.aides[k])), h('span.interrupteur', { 'aria-hidden': 'true' }));
  const condition = (/** @type {'prise'|'tenue'} */ k, /** @type {number[]} */ l, /** @type {(n: number) => string} */ dire) => h('button.ligne', { 'data-nom': `test-${k}`, on: { click: () => roue(B[k === 'prise' ? 'laPrise' : 'laTenue'], [{ valeurs: [...new Set([0, v[k], ...l])].sort((a, b) => a - b).map(n => ({ v: n, t: n ? dire(n) : '—' })), choix: v[k] }], ([x]) => { v[k] = Number(x); d(); }) } }, h('span.lib', B[k === 'prise' ? 'laPrise' : 'laTenue']), h('span.val', v[k] ? dire(v[k]) : '—'), h('span.val', '›'));
  const protocole = /** @type {HTMLTextAreaElement} */ (h('textarea.texte', { rows: 4, maxlength: 1000, placeholder: B.protocoleAide, 'aria-label': B.protocole })); protocole.value = t?.protocole ?? '';
  const err = h('p.erreur', { role: 'alert' });
  const zone = h('div', { style: 'display:flex;flex-direction:column;gap:12px' });
  const d = () => zone.replaceChildren(
    h('div.lignes',
      h('button.ligne', { on: { click: () => roue(B.qualite, [{ valeurs: QUALITES.map(q => ({ v: q, t: C.qualites[q] })), choix: v.qualite }], ([x]) => { v.qualite = /** @type {Qualite} */ (x); d(); }) } }, h('span.lib', B.qualite), h('span.val', C.qualites[v.qualite]), h('span.val', '›')),
      h('button.ligne', { on: { click: () => roue(B.essais, [{ valeurs: nombres(1, 10), choix: v.essais }], ([x]) => { v.essais = Number(x); d(); }) } }, h('span.lib', B.essais), h('span.val', String(v.essais)), h('span.val', '›')),
      h('button.ligne', { on: { click: () => roue(B.repos, [{ valeurs: [0, 30, 60, 90, 120, 180, 240, 300, 600].map(n => ({ v: n, t: n ? ecrire(n, 's') : '—' })), choix: v.repos }], ([x]) => { v.repos = Number(x); d(); }) } }, h('span.lib', B.repos), h('span.val', v.repos ? ecrire(v.repos, 's') : '—'), h('span.val', '›')),
      (v.qualite === 'doigts' || t?.doigts) && condition('prise', nombres(4, 60).map(x => Number(x.v)), n => `${n} mm`),
      (v.qualite === 'doigts' || t?.doigts) && unite.value.trim() !== 's' && condition('tenue', [3, 5, 6, 7, 8, 10, 12, 15, 20, 30], n => ecrire(n, 's')),
      interrupteur('cotes'), unite.value.trim() === 'kg' && interrupteur('relatif')),
    h('div.groupe', h('span.titre', B.sens), h('div.segments', { role: 'group', 'aria-label': B.sens }, ...(/** @type {const} */ (['haut', 'bas'])).map(k => h('button', { 'aria-pressed': String(v.sens === k), on: { click: () => { v.sens = k; d(); } } }, B[k])))));
  d();
  const enregistrer = async () => {
    const n = nom.value.trim();
    if (!n) { err.textContent = B.nomManque; return; }
    if (mesTests().some(x => x.cle !== t?.cle && memeNom(x.nom, n)) || AUTO.some(a => memeNom(a.nom, n))) { err.textContent = B.nomPris; return; }
    const val = { nom: n, unite: unite.value.trim(), protocole: protocole.value.trim(), ...v };
    if (!t) await ajouter('test', { base: '', actif: true, ...val });
    else { const e = t.amoi ? coffre.trouver(t.cle) : versionDe(elementsTests(), t.cle); if (e) await changer(e, val); else await ajouter('test', { base: t.cle, actif: t.actif, ...val }); if (t.nom !== n) { await demanderRenommer(t.nom, n, retour); return; }
      // 1.9 (PR3) : une autre prise ou une autre durée : le même test, ou un nouveau ?
      if (v.prise !== t.prise || v.tenue !== t.tenue) { await demanderConditions(t, retour); return; } }
    retour();
  };
  afficher(racine, h('section.ecran', { 'data-nom': 'editeur-test' },
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('h1', t ? B.modifier : B.nouveau)),
    h('div.contenu', h('label.champ', B.nom, nom), h('label.champ', B.unite, unite), zone, h('label.champ', B.protocole, protocole), err,
      t?.change && h('button.btn', { on: { click: async () => { const e = versionDe(elementsTests(), t.cle); if (!e) return; const o = BATTERIE.find(b => b.cle === t.cle); if (!o) return; await changer(e, { nom: o.nom, qualite: o.qualite, unite: o.unite, sens: o.sens, protocole: o.protocole, essais: o.essais, repos: o.repos, prise: o.prise ?? 0, tenue: o.tenue ?? 0, cotes: false, relatif: false }); if (t.nom !== o.nom) await demanderRenommer(t.nom, o.nom, retour); else retour(); } } }, B.original),
      t?.amoi && h('button.btn.danger', { on: { click: async () => { const e = coffre.trouver(t.cle); if (!e) return; const r = await supprimer([e]); ecranBatterie(racine, retour); message(B.supprime, { annuler: async () => { await r(); ecranBatterie(racine, retour); } }); } } }, B.supprimer), t?.amoi && h('span.petit', B.supprimerAide)),
    h('div.bas.rangee', h('button.btn', { on: { click: retour } }, T.cycle.annuler), h('button.btn.principal', { on: { click: enregistrer } }, T.enregistrer))));
}

/**
 * Q344 (1.2, Red) : un test change de nom ; ses anciennes valeurs suivent-elles ? Demandé à chaque fois qu'il y en a.
 * « Le même test » : valeurs et critères de Cap prennent le nouveau nom ; « le test a changé » : ils gardent l'ancien.
 * @param {string} de @param {string} a @param {() => void} apres
 */
async function demanderRenommer(de, a, apres) {
  await coffre.toutOuvrir();
  const n = coffre.liste('mesure').filter(x => x.carnet === monCarnet() && memeNom(String(lire(x, 'test', '')), de)).length;
  const c = mesObjectifs().reduce((k, o) => k + (/** @type {any[]} */ (lire(o, 'criteres', []))).filter(x => x.type === 'test' && memeNom(x.test, de)).length, 0);
  apres();
  // même nom à la casse près : rien ne se sépare, tout suit
  if ((!n && !c) || memeNom(de, a)) { if (n || c) await renommer(de, a); return; }
  panneau(B.renommer, fermer => [h('p', { style: 'margin:0;line-height:1.45' }, B.renommerAide(de, a, n, c)), h('div.lignes.creuses',
    h('button.ligne', { 'data-nom': 'meme-test', on: { click: async () => { fermer(); await renommer(de, a); apres(); } } }, h('span.lib', B.memeTest, h('span.petit', B.memeTestAide)), h('span.val', '›')),
    h('button.ligne', { 'data-nom': 'autre-test', on: { click: fermer } }, h('span.lib', B.autreTest, h('span.petit', B.autreTestAide(de))), h('span.val', '›')))]);
}

/**
 * 1.9 (PR3) : la prise ou la durée a changé. « Le même test » : rien ne bouge ; « un nouveau test » : les anciennes valeurs
 * gardent le nom du test avec ses anciennes conditions ; les critères de Cap suivent le test d'aujourd'hui. @param {Test} avant @param {() => void} apres
 */
async function demanderConditions(avant, apres) {
  await coffre.toutOuvrir();
  const n = coffre.liste('mesure').filter(x => x.carnet === monCarnet() && memeNom(String(lire(x, 'test', '')), avant.nom)).length, ancien = `${avant.nom} (${conditions(avant) || B.avantLe(jma(Date.now()))})`;
  apres();
  if (!n) return;
  panneau(B.renommer, fermer => [h('p', { style: 'margin:0;line-height:1.45' }, B.conditionsAide(n)), h('div.lignes.creuses',
    h('button.ligne', { 'data-nom': 'meme-test', on: { click: fermer } }, h('span.lib', B.memeTest, h('span.petit', B.memeConditions)), h('span.val', '›')),
    h('button.ligne', { 'data-nom': 'autre-test', on: { click: async () => { fermer(); await renommer(avant.nom, ancien, true); apres(); } } }, h('span.lib', B.autreConditions, h('span.petit', B.autreTestAide(ancien))), h('span.val', '›')))]);
}

/** Le nom relie un test à ses valeurs : le renommer renomme aussi ses mesures et les critères de Cap. @param {string} de @param {string} a @param {boolean} [mesuresSeules] les critères de Cap gardent le nom d'aujourd'hui */
async function renommer(de, a, mesuresSeules = false) {
  await coffre.toutOuvrir();
  await ensemble(async () => {
    for (const m of coffre.liste('mesure').filter(x => x.carnet === monCarnet() && memeNom(String(lire(x, 'test', '')), de))) await changer(m, { test: a });
    if (!mesuresSeules) for (const o of mesObjectifs()) {
      /** @type {any[]} */
      const cr = lire(o, 'criteres', []);
      if (cr.some(c => c.type === 'test' && memeNom(c.test, de))) await changer(o, { criteres: cr.map(c => c.type === 'test' && memeNom(c.test, de) ? { ...c, test: a } : c) });
    }
  });
}
