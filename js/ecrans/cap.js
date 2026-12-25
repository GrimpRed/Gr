// Cap (Gᴿ 0.3, D15, D16, toile page 23) : où l'athlète va, sur des années.
// Trois vues : Carte (Cap1, Q266 : objectifs en cours et à venir, reliés ; appui long pour relier, Q267.1),
// Liste (tous, par état) et Saisons (Cap4 : frise des cycles, objectifs datés, bilans).
// Fiche d'un objectif (Cap2), Nouvel objectif (Cap3, critères selon la sorte, Q264),
// Construire la saison (Cap5, Q265 : à rebours, cycles « à construire », Q267.2 et Q267.3).

import { h, afficher, panneau, message, picto } from './dom.js';
import { T } from '../textes.js';
import * as coffre from '../stockage/coffre.js';
import { proprietaire, ajouter, changer, supprimer } from '../session.js';
import { lire } from '../noyau/modele.js';
import { COMMUNE, INCLINAISONS } from '../noyau/echelles.js';
import { JOUR } from '../noyau/calculs.js';
import * as PL from '../noyau/plan.js';
import * as K from '../noyau/cap.js';
import { detailCompetition, nomCompetition } from './competition.js';
import { entreesReliees } from './memoire.js';
import { barrePages, ICO } from './tuiles.js';
import { champDate } from './champdate.js';
import { affiche, date, jourMois, nomAct, nomPhase, mesSeances, mesReussites, mesPrevues, mesCycles, mesObjectifs, activitesProposees, mesMesures, mesTests, mesBilans, sousObjectif, bandePhases, nomCycle } from './plancommun.js';
import { ficheCycle, assistant } from './assistant.js';
import { seancePassee } from './journal.js';
import { iso, depuisIso, fichePrevue } from './prevue.js';
import { ecranSeance } from './seance.js';
import { ecranBilan } from './bilan.js';
import { coteDepart, segLieu } from './falaise.js';
import { colonneTaux, roue, roueEnLigne, nombres } from './roue.js';

/** @typedef {import('../noyau/modele.js').Element} Element */
/** @typedef {import('../noyau/cap.js').Critere} Critere */
/** @typedef {import('../noyau/cap.js').Sorte} Sorte */
/** @typedef {{revenir: () => void}} Nav */

const K_ = T.cap;
const CR = T.cap.c;

/** La vue choisie et la saison regardée, gardées tant que l'app tourne. */
const etat = { vue: /** @type {'objectifs'|'saison'} */ ('objectifs'), saison: 0, passes: false };

/** Ce que les critères regardent (le carnet affiché). @returns {import('../noyau/cap.js').Contexte} */
export function contexte() {
  return { passages: mesReussites(), seances: mesSeances(), mesures: mesMesures(), trouver: coffre.trouver };
}

/** Mois de début de saison (profil, septembre par défaut, Q267.4). */
export function moisSaison() {
  const p = coffre.liste('profil').find(x => x.carnet === proprietaire());
  return Math.max(1, Math.min(12, Number(p ? lire(p, 'debutSaison', 9) : 9) || 9));
}

/**
 * À l'ouverture de Cap (et de Plan) : déchiffre les années dont les objectifs ont besoin.
 * 1.0 (Q307) : plus rien n'est marqué atteint ici ; un objectif dont tous les critères sont remplis
 * est « à confirmer », et c'est l'athlète qui le confirme.
 * Renvoie vrai s'il a fallu ouvrir une année (l'écran se redessine alors).
 */
export async function majObjectifs() {
  const objs = mesObjectifs();
  if (!objs.length) return false;
  let change = false;
  const an = new Date().getFullYear();
  const debut = Math.min(...objs.map(o => Number(lire(o, 'debut', 0)) || Date.now()));
  for (let a = new Date(debut).getFullYear(); a < an; a++) if (!coffre.anneeOuverte(a)) { await coffre.ouvrirAnnee(a); change = true; }
  return change;
}

/** Le texte d'un critère. @param {Critere} c */
export function phraseCritere(c) {
  if (c.type === 'cote') return CR.phraseCote(c.n, c.cote, c.discipline, c.inclinaison ? INCLINAISONS[/** @type {'dalle'} */ (c.inclinaison)]?.nom.toLowerCase() ?? '' : '', K.semainesCote(c), c.lieu === 'falaise') + T.auTaux(c.taux ?? 0);
  if (c.type === 'coche') return c.texte;
  if (c.type === 'test') return CR.phraseTest(c.test, String(c.cible).replace('.', ','), c.unite ?? '', c.sens === 'bas');
  if (c.type === 'regularite') return CR.phraseRegularite(c.n, c.activite ? nomAct(c.activite).toLowerCase() : '', c.semaines ?? K.SEMAINES_REGULARITE);
  if (c.type === 'classement') { const e = c.competition ? coffre.trouver(c.competition) : undefined; return CR.phraseClassement(c.n, c.competition ? (e ? nomCompetition(e) : T.competition.sansNom) : ''); }
  if (c.type === 'auto') return CR.phraseAuto(c.cible);
  return CR.phraseAcquis;
}

/** Pastille d'état. @param {K.EtatObjectif} e */
const pastilleEtat = (e) => h('span.etat-obj', { class: e }, K_.etats[e]);
/** Barre d'avancement. @param {number} part @param {string} [classe] */
const barre = (part, classe = '') => h('span.barre-obj', { class: classe, 'aria-hidden': 'true' }, h('span', { style: `width:${Math.round(Math.max(0, Math.min(1, part)) * 100)}%` }));
/** Titre d'un objectif. @param {Element} o */
const titreDe = (o) => String(lire(o, 'titre', '')) || K_.nouvelTitre;
/** @param {Element} o */
const servis = (o) => (/** @type {string[]} */ (lire(o, 'sert', []))).map(i => coffre.trouver(i)).filter(x => x && !lire(x, 'supprime', false)).map(x => /** @type {Element} */ (x));

/**
 * L'onglet Cap.
 * @param {HTMLElement} racine @param {Nav} nav
 * @returns {HTMLElement[]}
 */
export function ongletCap(racine, nav) {
  majObjectifs().then(c => { if (c && document.querySelector('.ecran[data-onglet="cap"]')) nav.revenir(); }).catch(() => {});
  const vues = /** @type {Array<[string, string]>} */ ([['objectifs', K_.objectifs], ['saison', K_.saisonVue]]);
  const corps = etat.vue === 'saison' ? vueSaisons(racine, nav) : vueObjectifs(racine, nav);
  return [
    h('header.entete.avec-barre', h('div.titres', h('h1.grand', K_.titre), h('span.sous-titre', K_.sousTitre)),
      h('button.icone', { 'aria-label': K_.nouvelTitre, 'data-nom': 'nouvel-objectif', on: { click: () => editeurObjectif(racine, nav.revenir) } }, '+'),
      barrePages(K_.vues, 'vues-cap', vues, etat.vue, k => { etat.vue = /** @type {'saison'} */ (k); nav.revenir(); })),
    h('div.contenu',
      ...corps)
  ];
}

/** Toucher ouvre, appui long fait autre chose (relier). @param {HTMLElement} el @param {() => void} court @param {() => void} long */
function toucherOuAppuyer(el, court, long) {
  let minuterie = 0, longFait = false;
  el.addEventListener('pointerdown', () => { longFait = false; minuterie = window.setTimeout(() => { longFait = true; long(); }, 550); });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) el.addEventListener(ev, () => clearTimeout(minuterie));
  el.addEventListener('contextmenu', e => e.preventDefault());
  el.addEventListener('click', () => { if (!longFait) court(); longFait = false; });
  return el;
}

/** Une carte d'objectif (Carte). @param {HTMLElement} racine @param {Nav} nav @param {Element} o @param {ReturnType<typeof contexte>} x @param {Element[]} tous */
function carteObjectif(racine, nav, o, x, tous) {
  const e = K.etatObjectif(o, x);
  const a = K.avancement(o, x);
  const sert = servis(o);
  const n = K.servants(o, tous).length + K.cyclesDe(o, mesCycles()).length;
  const sorte = /** @type {Sorte} */ (lire(o, 'sorte', 'resultat'));
  const b = h('button.carte-obj', { class: `${K.horizonDe(o)} ${e}`, 'data-nom': 'objectif', 'aria-label': `${titreDe(o)} · ${K_.etats[e]}` },
    h('span.tete-obj', h('b.titre-obj', titreDe(o)), pastilleEtat(e)),
    h('span.sous-obj', [sousObjectif(o), K_.sorteCourt[sorte], n ? K_.servi(n) : ''].filter(Boolean).join(' · ')),
    a.evalue && h('span.ligne-barre', barre(a.part, e), h('span.petit', a.criteres.length === 1 ? a.criteres[0].compte : `${a.criteres.filter(c => c.atteint).length} / ${a.criteres.length}`)),
    sert.length > 0 && h('span.sert-obj', `${K_.sert} ↑ ${sert.map(titreDe).join(' · ')}`));
  return toucherOuAppuyer(b, () => ficheObjectif(racine, o.id, nav.revenir), () => panneauRelier(o, nav.revenir));
}

/**
 * Objectifs (Q330, Red, 24/12 : Carte et Liste réunies) : ce qui est en cours et à venir, par horizon ;
 * les objectifs passés (atteints, non atteints, abandonnés) repliés en bas.
 * @param {HTMLElement} racine @param {Nav} nav
 */
function vueObjectifs(racine, nav) {
  const tous = mesObjectifs();
  const x = contexte();
  if (!tous.length) return [h('section.vide', { 'data-nom': 'cap-vide' }, picto('M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM15.5 8.5l-2 5-5 2 2-5z', { taille: 30 }), h('strong', K_.videTitre), h('span', K_.vide),
    h('button.btn.principal', { on: { click: () => editeurObjectif(racine, nav.revenir) } }, K_.premier))];
  const vivants = tous.filter(o => ['aconfirmer', 'encours', 'avenir', 'nonevalue'].includes(K.etatObjectif(o, x)));
  const aConf = K.aConfirmer(tous, x);
  const passes = tous.filter(o => !vivants.includes(o));
  const ordre = (/** @type {Element} */ a, /** @type {Element} */ b) => (Number(lire(a, 'echeance', 0)) || 9e15) - (Number(lire(b, 'echeance', 0)) || 9e15);
  /** @type {HTMLElement[]} */
  const out = [];
  for (const hz of K.HORIZONS) {
    const l = vivants.filter(o => K.horizonDe(o) === hz).sort(ordre);
    if (!l.length) continue;
    out.push(h('section.groupe-cap', { class: hz, 'data-horizon': hz }, h('h2.tete-horizon', K_.horizons[hz]), ...l.map(o => carteObjectif(racine, nav, o, x, tous))));
  }
  return [
    aConf.length > 0 && blocAConfirmer(racine, nav, aConf),
    ...out,
    vivants.length > 0 ? h('p.petit', { style: 'margin:0' }, K_.aideCarte) : h('p.aide', K_.aucunVivant),
    passes.length > 0 && h('section.repli', { 'data-nom': 'objectifs-passes', ...(etat.passes ? { 'open-repli': true } : {}) },
      h('button.tete', { 'aria-expanded': String(etat.passes), on: { click: () => { etat.passes = !etat.passes; nav.revenir(); } } },
        h('span', { style: 'color:var(--gris)', 'aria-hidden': 'true' }, etat.passes ? '▾' : '▸'), h('span', { style: 'flex:1' }, K_.passes), h('span.resume', String(passes.length))),
      etat.passes && h('div.corps-repli', ...groupesPasses(racine, nav, passes, x)))
  ];
}

/**
 * « Atteint ? Confirmer » (1.0, Q307) : les objectifs dont tous les critères sont remplis attendent
 * l'accord de l'athlète ; rien n'est marqué sans lui.
 * @param {HTMLElement} racine @param {Nav} nav @param {Element[]} l
 */
function blocAConfirmer(racine, nav, l) {
  return h('section.rappel.a-confirmer', { 'data-nom': 'a-confirmer' },
    h('b', K_.aConfirmerTitre(l.length)), h('span.petit', K_.aConfirmerAide),
    ...l.map(o => h('div.ligne-confirmer', h('span.lib', titreDe(o), h('span.petit', sousObjectif(o))),
      h('button.btn.petit-btn', { on: { click: () => ficheObjectif(racine, o.id, nav.revenir) } }, K_.voir),
      h('button.btn.principal.petit-btn', { 'data-nom': 'confirmer-atteint', on: { click: async () => { await confirmerAtteint(o); nav.revenir(); } } }, K_.confirmer))));
}

/** L'athlète confirme : l'objectif est atteint, une fois pour toutes (Rouvrir dans le ⋯). @param {Element} o */
export async function confirmerAtteint(o) {
  await changer(coffre.trouver(o.id) ?? o, { atteintLe: Date.now() });
  message(K_.confirme);
}

/** Les objectifs passés, par état. @param {HTMLElement} racine @param {Nav} nav @param {Element[]} passes @param {ReturnType<typeof contexte>} x */
function groupesPasses(racine, nav, passes, x) {
  /** @type {K.EtatObjectif[]} */
  const ordre = ['atteint', 'nonatteint', 'abandonne'];
  return ordre.map(e => {
    const l = passes.filter(o => K.etatObjectif(o, x) === e).sort((a, b) => (Number(lire(b, 'echeance', 0)) || 9e15) - (Number(lire(a, 'echeance', 0)) || 9e15));
    if (!l.length) return null;
    return h('div', { 'data-etat': e }, h('span.etiquette', `${K_.groupes[e]} · ${l.length}`),
      h('div.lignes.lignes-plates', ...l.map(o => {
        const a = K.avancement(o, x);
        const fini = Number(lire(o, 'atteintLe', 0));
        return h('button.ligne', { on: { click: () => ficheObjectif(racine, o.id, nav.revenir) } },
          h('span.lib', titreDe(o), h('span.petit', [sousObjectif(o), fini ? K_.atteintLe(date(fini, { day: 'numeric', month: 'short', year: 'numeric' })) : ''].filter(Boolean).join(' · '))),
          a.evalue && e !== 'atteint' && h('span.val', `${Math.round(a.part * 100)} %`), h('span.val', '›'));
      })));
  }).filter(/** @returns {y is HTMLElement} */ y => y !== null);
}

// ---- Saisons (Cap4) ----

/** @param {HTMLElement} racine @param {Nav} nav */
function vueSaisons(racine, nav) {
  const m = moisSaison();
  const courante = K.saisonDe(Date.now(), m);
  if (!etat.saison) etat.saison = courante.nom;
  const s = K.saisonNommee(etat.saison, m);
  const cycles = K.cyclesDeSaison(mesCycles(), s);
  const x = contexte();
  const objs = mesObjectifs().filter(o => { const e = Number(lire(o, 'echeance', 0)); return e >= s.debut && e < s.fin && !lire(o, 'abandonne', false); })
    .sort((a, b) => Number(lire(a, 'echeance', 0)) - Number(lire(b, 'echeance', 0)));
  const semaines = Math.round((s.fin - s.debut) / (7 * JOUR));
  const pos = (/** @type {number} */ t) => `${Math.max(0, Math.min(100, (t - s.debut) / (s.fin - s.debut) * 100)).toFixed(2)}%`;
  const auj = Date.now();
  const enCours = cycles.find(c => PL.genreCycle(c) === 'encours');
  const eC = enCours ? PL.etatCycle(enCours, [], [], auj) : null;
  const bilan = mesBilans().find(b => Number(lire(b, 'saison', 0)) === s.nom && String(lire(b, 'horizon', 'saison')) === 'saison');
  const bilanAvant = mesBilans().find(b => Number(lire(b, 'saison', 0)) === s.nom - 1);
  const moisFin = date(new Date(new Date(s.fin).getFullYear(), new Date(s.fin).getMonth() - 1, 1).getTime(), { month: 'long' });
  const finie = s.fin <= auj;
  const ligneCycle = (/** @type {Element} */ c) => {
    const g = PL.genreCycle(c);
    const ac = Boolean(lire(c, 'aConstruire', false));
    const n = Number(lire(c, 'semaines', 0));
    return h('button.ligne', { 'data-nom': ac ? 'cycle-a-construire' : 'cycle-saison', on: { click: () => ficheCycle(racine, c.id, nav.revenir) } },
      h('span.ico-ajout', { 'aria-hidden': 'true' }, '▦'),
      h('span.lib', nomCycle(c), h('span.petit', [ac ? K_.aConstruire(n) : g === 'encours' ? K_.enCours : g === 'passe' ? K_.fait : K_.aVenir, PL.minuit(Number(lire(c, 'debut', 0))) ? jourMois(Number(lire(c, 'debut', 0))) : ''].filter(Boolean).join(' · '))),
      h('span.val', '›'));
  };
  return [
    h('div.nav-saison', h('button.btn.petit-btn', { 'aria-label': K_.saison(s.nom - 1), on: { click: () => { etat.saison = s.nom - 1; nav.revenir(); } } }, '‹'),
      h('b', K_.saison(s.nom), h('span.petit', K_.saisonDu(date(s.debut, { month: 'short', year: 'numeric' }), date(s.fin - JOUR, { month: 'short', year: 'numeric' })))),
      h('button.btn.petit-btn', { 'aria-label': K_.saison(s.nom + 1), on: { click: () => { etat.saison = s.nom + 1; nav.revenir(); } } }, '›')),
    h('section.carte-cycle-nuit.carte-saison', { 'data-nom': 'plan-saison' },
      h('span.sur-nuit', K_.planSaison), h('b.titre-jour', K_.nSemaines(semaines)),
      h('div.frise-saison', { 'aria-hidden': 'true' },
        ...cycles.map(c => {
          const d = Number(lire(c, 'debut', 0)); const f = PL.finCycle(c);
          /** @type {string[]} */
          const ph = lire(c, 'phases', []);
          return h('span.frise-cycle', { class: lire(c, 'aConstruire', false) ? 'a-construire' : '', style: `left:${pos(d)};width:calc(${pos(f)} - ${pos(d)})` }, ...ph.map(p => h('span', { class: p })));
        }),
        auj >= s.debut && auj < s.fin && h('span.frise-auj', { style: `left:${pos(auj)}` }),
        ...objs.map(o => h('span.frise-obj', { style: `left:${pos(Number(lire(o, 'echeance', 0)))}` }, '◆'))),
      auj >= s.debut && auj < s.fin && h('span.sous-jour', eC && enCours ? K_.aujourdhuiS(eC.semaine + 1, nomPhase(eC.phase)) : K_.aujourdhui),
      // Q330 : les objectifs datés n'apparaissent qu'ici, sous la frise, et se touchent
      ...objs.map(o => h('button.jour-prochaine', { 'data-nom': 'objectif-date', on: { click: () => ficheObjectif(racine, o.id, nav.revenir) } },
        h('span', `◆ ${titreDe(o)}`, h('span.petit-nuit', ` · ${K_.etats[K.etatObjectif(o, x)]}`)), h('span', `${jourMois(Number(lire(o, 'echeance', 0)))} ›`)))),
    h('section.carte', { style: 'gap:4px' }, h('h2', K_.cyclesSaison, h('span.petit', String(cycles.length))),
      cycles.length ? h('div.lignes.lignes-plates', ...cycles.map(ligneCycle)) : h('p.aide', K_.aucunCycleSaison)),
    h('div.lignes', h('button.ligne', { 'data-nom': 'construire-saison', on: { click: () => construireSaison(racine, nav.revenir) } },
      h('span.ico-ajout', { 'aria-hidden': 'true' }, '⇤'), h('span.lib', K_.construire, h('span.petit', K_.construireAide)), h('span.val', '›'))),
    h('section.carte', { style: 'gap:4px', 'data-nom': 'bilans' }, h('h2', K_.bilans),
      h('div.lignes.lignes-plates',
        h('button.ligne', { on: { click: () => ecrireBilanSaison(s.nom - 1, nav.revenir) } }, h('span.losange', bilanAvant ? '✓' : '○'), h('span.lib', K_.bilanSaison(s.nom - 1)),
          h('span.val', bilanAvant ? K_.bilanEcrit(jourMois(Number(lire(bilanAvant, 'date', 0)))) : K_.bilanAEcrire), h('span.val', '›')),
        h('button.ligne', { 'data-nom': 'bilan-saison', on: { click: () => ecrireBilanSaison(s.nom, nav.revenir) } }, h('span.losange', bilan ? '✓' : '★'), h('span.lib', K_.bilanSaison(s.nom)),
          h('span.val', bilan ? K_.bilanEcrit(jourMois(Number(lire(bilan, 'date', 0)))) : finie ? K_.bilanAEcrire : K_.bilanAFaire(moisFin)), h('span.val', '›')))),
    h('div.lignes', h('button.ligne', { on: { click: () => reglerDebutSaison(nav.revenir) } }, h('span.lib', K_.debutSaison, h('span.petit', K_.debutSaisonAide)),
      h('span.val', date(new Date(2026, m - 1, 1).getTime(), { month: 'long' })), h('span.val', '›')))
  ];
}

/** Le mois où commence une saison (Q267.4). @param {() => void} apres */
function reglerDebutSaison(apres) {
  const mois = Array.from({ length: 12 }, (_, i) => ({ v: i + 1, t: date(new Date(2026, i, 1).getTime(), { month: 'long' }) }));
  roue(K_.reglerDebut, [{ valeurs: mois, choix: moisSaison() }], async ([v]) => {
    const p = coffre.liste('profil').find(x => x.carnet === proprietaire());
    if (p) await changer(p, { debutSaison: Number(v) }); else await ajouter('profil', { debutSaison: Number(v) });
    etat.saison = 0;
    apres();
  });
}

/** Le bilan écrit d'une saison. @param {number} nom @param {() => void} apres */
function ecrireBilanSaison(nom, apres) {
  const b = mesBilans().find(x => Number(lire(x, 'saison', 0)) === nom && String(lire(x, 'horizon', 'saison')) === 'saison');
  panneau(K_.ecrireBilan(nom), fermer => {
    const t = /** @type {HTMLTextAreaElement} */ (h('textarea.texte', { rows: 7, maxlength: 4000, 'aria-label': K_.ecrireBilan(nom) }));
    t.value = b ? String(lire(b, 'texte', '')) : '';
    return [h('p.petit', { style: 'margin:0' }, K_.bilanQuestions), t,
      h('button.btn.principal', { on: { click: async () => {
        const v = { texte: t.value.trim(), date: Date.now() };
        if (b) await changer(b, v); else await ajouter('bilan', { horizon: 'saison', saison: nom, ...v });
        fermer(); message(K_.bilanEnregistre); apres();
      } } }, T.enregistrer)];
  });
}

// ---- Relier (Q236b : une carte, pas un arbre ; Q267.1 : appui long) ----

/** @param {Element} o @param {() => void} apres */
function panneauRelier(o, apres) {
  const tous = mesObjectifs().filter(x => x.id !== o.id);
  panneau(K_.relier, fermer => {
    const zone = h('div.lignes');
    const dessiner = () => {
      const cur = coffre.trouver(o.id) ?? o;
      /** @type {string[]} */
      const sert = lire(cur, 'sert', []);
      zone.replaceChildren(...tous.map(x => {
        const lie = sert.includes(x.id);
        const boucle = !lie && K.feraitBoucle(o.id, x.id, mesObjectifs());
        return h('button.ligne', { role: 'switch', 'aria-checked': String(lie), disabled: boucle, on: { click: async () => {
          await changer(cur, { sert: lie ? sert.filter(i => i !== x.id) : [...sert, x.id] });
          message(lie ? K_.delie : K_.relie); dessiner();
        } } }, h('span.lib', titreDe(x), h('span.petit', boucle ? K_.relierBoucle : sousObjectif(x))), h('span.interrupteur', { 'aria-hidden': 'true' }));
      }));
    };
    dessiner();
    return [h('p.petit', { style: 'margin:0' }, K_.relierAide(titreDe(o))), tous.length ? zone : h('p.aide', K_.rien),
      h('button.btn', { on: { click: () => { fermer(); apres(); } } }, T.fermer)];
  });
}

// ---- Fiche d'un objectif (Cap2) ----

/** Texte « comment c'est calculé » d'un critère. @param {Critere} c */
const infoDe = (c) => c.type === 'cote' ? CR.infoCote : c.type === 'test' ? CR.infoTest : c.type === 'regularite' ? CR.infoRegularite : c.type === 'auto' ? CR.infoAuto : c.type === 'classement' ? CR.infoClassement : CR.infoCoche;

/**
 * @param {HTMLElement} racine @param {string} id @param {() => void} retour
 */
export function ficheObjectif(racine, id, retour) {
  const o = coffre.trouver(id);
  if (!o || lire(o, 'supprime', false)) { retour(); return; }
  const ici = () => ficheObjectif(racine, id, retour);
  const x = contexte();
  const e = K.etatObjectif(o, x);
  const a = K.avancement(o, x);
  const sorte = /** @type {Sorte} */ (lire(o, 'sorte', 'resultat'));
  const ech = Number(lire(o, 'echeance', 0));
  const fini = Number(lire(o, 'atteintLe', 0));
  const debut = Number(lire(o, 'debut', 0));
  const sert = servis(o);
  const sv = K.servants(o, mesObjectifs());
  const cycles = K.cyclesDe(o, mesCycles());
  /** @type {Critere[]} */
  const crit = lire(o, 'criteres', []);
  const dans = ech ? dansCombien(ech) : '';
  // 1.3 : les compétitions prévues ou faites qui servent cet objectif, et ce que le journal y relie
  const pour = (/** @type {Element} */ e) => String(lire(e, 'activite', '')) === 'competition' && (lire(e, 'objectifs', /** @type {string[]} */ ([])).includes(id) || crit.some(c => c.type === 'classement' && K.viseCompetition(c, e)));
  const comps = [...mesPrevues().filter(p => pour(p) && !PL.seanceDe(p, mesSeances())).map(p => ({ t: Number(lire(p, 'jour', 0)), e: p, f: () => fichePrevue(racine, p.id, ici, sid => ecranSeance(racine, sid, { retour: ici, bilan: i => ecranBilan(racine, i, ici) })) })), ...mesSeances().filter(s => lire(s, 'fin', 0) && pour(s)).map(s => ({ t: Number(lire(s, 'debut', 0)), e: s, f: () => seancePassee(racine, s.id, ici) }))].sort((p, q) => p.t - q.t);
  const journal = entreesReliees(racine, id, ici);

  // séances du Carnet où un passage a compté (critères de cote)
  /** @type {Set<string>} */
  const idsSeances = new Set();
  for (const c of crit) if (c.type === 'cote') {
    const f = K.fenetreCote(c, o, Date.now());
    const ids = K.blocsReussis(c, x.passages, x.trouver, f.de, f.a);
    for (const p of x.passages) { const t = Number(lire(p, 'heure', 0)); if (ids.has(String(lire(p, 'bloc', ''))) && lire(p, 'resultat') === 'ok' && t >= f.de && t <= f.a) { const s = String(lire(p, 'seance', '')); if (s) idsSeances.add(s); } }
  }
  const seances = [...idsSeances].map(i => coffre.trouver(i)).filter(s => s && !lire(s, 'supprime', false)).map(s => /** @type {Element} */ (s))
    .sort((p, q) => Number(lire(q, 'debut', 0)) - Number(lire(p, 'debut', 0))).slice(0, 6);

  const changerCritere = async (/** @type {number} */ i, /** @type {Partial<Critere>} */ v) => {
    const l = crit.map((c, j) => j === i ? /** @type {Critere} */ ({ ...c, ...v }) : c);
    await changer(coffre.trouver(id) ?? o, { criteres: l }); ici();
  };

  const quand = (/** @type {number} */ t) => date(t, { day: 'numeric', month: 'short', year: 'numeric' });
  const ligneCritere = (/** @type {typeof a.criteres[number]} */ ec, /** @type {number} */ i) => {
    const c = ec.critere;
    /** @type {HTMLElement[]} */
    const plus = [];
    if (c.type === 'test') {
      const m = K.derniereMesure(c.test, x.mesures);
      plus.push(h('span.petit', m ? CR.derniere(jourMois(Number(lire(m, 'date', 0)))) : CR.aucuneValeur),
        h('button.btn.tonal.petit-btn', { 'data-nom': 'noter-valeur', on: { click: () => noterValeur(c.test, c.unite ?? '', ici) } }, K_.noterValeur));
    }
    if (c.type === 'auto') plus.push(h('div.boites', { style: 'grid-template-columns:repeat(5,1fr)', role: 'group', 'aria-label': K_.autoEval },
      ...[1, 2, 3, 4, 5].map(n => h('button.boite', { 'aria-pressed': String(Number(lire(o, 'auto', 0)) === n), on: { click: async () => { await changer(coffre.trouver(id) ?? o, { auto: n }); ici(); } } }, String(n)))));
    const coche = c.type === 'coche' || c.type === 'acquis';
    const corps = [h('span.feu', { class: ec.atteint ? 'vert' : '' }, ec.atteint ? '✓' : ''), h('span.lib', phraseCritere(c), h('span.petit', infoDe(c))), !coche && h('b', ec.compte)];
    return h('div.critere-obj', { 'data-critere': c.type },
      coche
        ? h('button.ligne-feu', { role: 'switch', 'aria-checked': String(ec.atteint), on: { click: () => c.type === 'coche' ? changerCritere(i, { fait: !c.fait }) : changer(coffre.trouver(id) ?? o, { acquis: !lire(o, 'acquis', false) }).then(ici) } }, ...corps)
        : h('div.ligne-feu', ...corps),
      ...plus);
  };

  const menu = () => panneau(K_.fiche, fermer => [h('div.lignes',
    h('button.ligne', { on: { click: () => { fermer(); editeurObjectif(racine, ici, o); } } }, h('span.lib', K_.modifierTitre), h('span.val', '›')),
    h('button.ligne', { on: { click: () => { fermer(); panneauRelier(o, ici); } } }, h('span.lib', K_.relier), h('span.val', '›')),
    !lire(o, 'abandonne', false) && h('button.ligne', { 'data-nom': fini ? 'rouvrir' : 'marquer-atteint', on: { click: async () => { fermer(); await changer(coffre.trouver(id) ?? o, { atteintLe: fini ? 0 : Date.now() }); ici(); } } }, h('span.lib', fini ? K_.rouvrir : K_.marquerAtteint)),
    h('button.ligne', { on: { click: async () => { fermer(); await changer(coffre.trouver(id) ?? o, { abandonne: !lire(o, 'abandonne', false) }); ici(); } } }, h('span.lib', lire(o, 'abandonne', false) ? K_.reprendre : K_.abandonner)),
    h('button.ligne', { on: { click: () => { fermer(); supprimerObjectif(o, retour); } } }, h('span.lib', { style: 'color:var(--echec-texte)' }, K_.supprimer)))]);

  afficher(racine, h('section.ecran', { 'data-ecran': `objectif:${id}` },
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'),
      h('div.titres', h('h1', K_.fiche), h('span.sous-titre', `${K_.horizonsCourt[K.horizonDe(o)]} · ${K_.sorteCourt[sorte]}`)),
      h('button.icone', { 'aria-label': K_.fiche, 'data-nom': 'menu-objectif', on: { click: menu } }, '⋯')),
    h('div.contenu',
      h('section.carte-obj-tete', { class: e },
        h('span.sur-nuit', K_.sortes[sorte][0]),
        h('b.titre-jour', titreDe(o)),
        h('span.sous-jour', [ech ? date(ech, { day: 'numeric', month: 'long', year: 'numeric' }) : K_.sansDate, dans, `${K_.horizon.toLowerCase()} : ${K_.horizonsCourt[K.horizonDe(o)]}`].filter(Boolean).join(' · ')),
        h('span.tete-obj', pastilleEtat(e), fini ? h('span.sous-jour', K_.atteintLe(date(fini, { day: 'numeric', month: 'short', year: 'numeric' }))) : null),
        a.evalue && barre(a.part, 'nuit'),
        e === 'aconfirmer' && h('div.confirmer-fiche', h('span.sous-jour', K_.confirmerAide),
          h('button.btn.principal', { 'data-nom': 'confirmer-atteint', on: { click: async () => { await confirmerAtteint(o); ici(); } } }, K_.confirmerAtteint)),
        sert.length > 0 && h('span.sous-jour', `${K_.sert} : ${sert.map(titreDe).join(' · ')}`),
        String(lire(o, 'note', '')) && h('span.sous-jour', { style: 'font-style:italic' }, String(lire(o, 'note', '')))),
      h('div.lignes', h('button.ligne', { 'data-nom': 'corriger-dates', on: { click: () => corrigerDates(o, ici) } }, picto(ICO.jours, { taille: 20 }),
        h('span.lib', debut ? K_.duAu(ech && new Date(ech).getFullYear() === new Date(debut).getFullYear() ? jourMois(debut) : quand(debut), ech ? quand(ech) : '') : ech ? K_.jusquau(quand(ech)) : K_.sansDate, debut > Date.now() && h('span.petit', K_.pasCommence)), h('span.val', K_.corriger))),
      h('section.carte', { 'data-nom': 'criteres' }, h('h2', K_.criteres, h('span.petit', a.evalue ? `${a.criteres.filter(c => c.atteint).length} / ${a.criteres.length}` : '')),
        ...(crit.length ? a.criteres.map(ligneCritere) : [h('p.aide', K_.aucunCritere)]),
        debut > 0 && crit.some(c => c.type === 'cote' && K.semainesCote(c) === 0) && h('span.petit', K_.depuisLe(date(debut, { day: 'numeric', month: 'short', year: 'numeric' }))),
        e === 'aconfirmer' && h('span.petit', K_.pasEncore)),
      h('section.carte', { style: 'gap:4px', 'data-nom': 'travaille' }, h('h2', K_.ceQuiYTravaille),
        cycles.length || sv.length || comps.length ? h('div.lignes.lignes-plates',
          ...comps.map(c => h('button.ligne', { 'data-nom': 'competition-servie', on: { click: c.f } }, h('span.ico-ajout', '◆'), h('span.lib', `${T.competition.deLobjectif} · ${nomCompetition(c.e)}`, h('span.petit', [date(c.t, { day: 'numeric', month: 'short', year: 'numeric' }), c.e.type === 'seance' ? detailCompetition(c.e) : K_.aVenir].filter(Boolean).join(' · '))), h('span.val', '›'))),
          ...cycles.map(c => { const g = PL.genreCycle(c); const ec = PL.etatCycle(c, [], [], Date.now());
            return h('button.ligne', { on: { click: () => ficheCycle(racine, c.id, ici) } }, h('span.ico-ajout', '▦'),
              h('span.lib', `${K_.cycleServi} · ${nomCycle(c)}`, h('span.petit', lire(c, 'aConstruire', false) ? K_.aConstruire(Number(lire(c, 'semaines', 0))) : g === 'encours' ? `S${ec.semaine + 1} / ${ec.semaines}` : g === 'passe' ? K_.fait : K_.aVenir)), h('span.val', '›')); }),
          ...sv.map(s => { const as = K.avancement(s, x); const es = K.etatObjectif(s, x);
            return h('button.ligne', { on: { click: () => ficheObjectif(racine, s.id, ici) } }, h('span.losange', '◎'),
              h('span.lib', `${K_.serviPar} · ${titreDe(s)}`, h('span.petit', K_.etats[es])), as.evalue && h('span.val', `${Math.round(as.part * 100)} %`), h('span.val', '›')); }))
          : h('p.aide', K_.rien)),
      journal.length > 0 && h('div.groupe', h('span.titre', T.memoire.relieDansJournal), ...journal),
      crit.some(c => c.type === 'cote') && h('section.carte', { style: 'gap:4px' }, h('h2', K_.dansLeCarnet, h('span.petit', String(idsSeances.size))),
        seances.length ? h('div.lignes.lignes-plates', ...seances.map(s => h('button.ligne', { on: { click: () => seancePassee(racine, s.id, ici) } },
          h('span.lib', nomAct(String(lire(s, 'activite', 'bloc'))), h('span.petit', K_.carnetAide)), h('span.val', date(Number(lire(s, 'debut', 0)), { day: 'numeric', month: 'short' })), h('span.val', '›'))))
          : h('p.aide', K_.aucuneSeance)))));
}

/** « 8 mois », « 3 semaines », « 5 jours ». @param {number} t */
function dansCombien(t) {
  const j = Math.round((PL.minuit(t) - PL.minuit(Date.now())) / JOUR);
  if (j < 0) return '';
  if (j < 14) return K_.dansN(`${j} jour${j > 1 ? 's' : ''}`);
  if (j < 70) return K_.dansN(`${Math.round(j / 7)} semaines`);
  const m = Math.round(j / 30.4);
  return K_.dansN(m < 24 ? `${m} mois` : `${Math.round(m / 12)} ans`);
}

/** Noter une valeur d'un test (une mesure, donnée de santé, D3 modifiée). @param {string} test @param {string} unite @param {() => void} apres */
export function noterValeur(test, unite, apres) {
  panneau(`${test}`, fermer => {
    const v = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'text', inputmode: 'decimal', 'aria-label': `${K_.valeur}${unite ? ` (${unite})` : ''}`, placeholder: unite }));
    const d = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'date', value: iso(Date.now()), 'aria-label': T.cap.quand }));
    const err = h('p.erreur', { role: 'alert' });
    return [h('label.champ', `${K_.valeur}${unite ? ` (${unite})` : ''}`, v), h('label.champ', K_.quand, d), err,
      h('button.btn.principal', { on: { click: async () => {
        const n = Number(v.value.replace(',', '.'));
        if (!v.value.trim() || !Number.isFinite(n)) { err.textContent = K_.valeur; return; }
        await ajouter('mesure', { date: d.value ? depuisIso(d.value) : PL.minuit(Date.now()), test, valeur: n, unite });
        fermer(); message(K_.mesureNotee); apres();
      } } }, T.enregistrer)];
  });
}

/** @param {Element} o @param {() => void} retour */
function supprimerObjectif(o, retour) {
  panneau(K_.supprimer, fermer => [h('p', { style: 'margin:0;line-height:1.45' }, K_.supprimerAide),
    h('div.rangee', h('button.btn', { on: { click: fermer } }, K_.annuler), h('button.btn.danger', { on: { click: async () => {
      // les liens vers lui disparaissent aussi (objectifs qui le servaient, cycles qui le visaient)
      for (const x of mesObjectifs()) { const l = /** @type {string[]} */ (lire(x, 'sert', [])); if (l.includes(o.id)) await changer(x, { sert: l.filter(i => i !== o.id) }); }
      for (const c of mesCycles()) { const l = /** @type {string[]} */ (lire(c, 'objectifs', [])); if (l.includes(o.id)) await changer(c, { objectifs: l.filter(i => i !== o.id) }); }
      const r = await supprimer([o]);
      fermer(); retour(); message(K_.supprime, { annuler: async () => { await r(); retour(); } });
    } } }, K_.supprimerOui))]);
}

// ---- Nouvel objectif, modifier (Cap3) ----

/**
 * @param {HTMLElement} racine @param {() => void} retour @param {Element} [existant]
 * @param {{echeance?: number, apres?: () => Promise<void>}} [o] 1.5 : une recommandation prépare une nouvelle date
 */
export function editeurObjectif(racine, retour, existant, o = {}) {
  const v = {
    titre: existant ? String(lire(existant, 'titre', '')) : '',
    sorte: /** @type {Sorte} */ (existant ? lire(existant, 'sorte', 'resultat') : 'resultat'),
    criteres: /** @type {Critere[]} */ (structuredClone(existant ? lire(existant, 'criteres', []) : [])),
    echeance: o.echeance ?? (existant ? Number(lire(existant, 'echeance', 0)) : 0),
    horizon: existant ? String(lire(existant, 'horizon', '')) : '',
    debut: existant ? Number(lire(existant, 'debut', 0)) : PL.minuit(Date.now()),
    sert: /** @type {string[]} */ ([...(existant ? lire(existant, 'sert', []) : [])]),
    note: existant ? String(lire(existant, 'note', '')) : ''
  };
  const autres = mesObjectifs().filter(x => x.id !== existant?.id && !lire(x, 'abandonne', false));
  const zone = h('div.contenu');
  const titreEl = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'text', maxlength: 80, placeholder: K_.enMotsAide, 'aria-label': K_.enMots, 'data-nom': 'titre-objectif', on: { input: (/** @type {Event} */ ev) => { v.titre = /** @type {HTMLInputElement} */ (ev.target).value; } } }));
  titreEl.value = v.titre;
  const noteEl = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'text', maxlength: 200, placeholder: K_.noteAide, 'aria-label': K_.note, on: { input: (/** @type {Event} */ ev) => { v.note = /** @type {HTMLInputElement} */ (ev.target).value; } } }));
  noteEl.value = v.note;
  const err = h('p.erreur', { role: 'alert' });
  // 1.5.3 (R33) : les dates ne se redessinent jamais ; ce qui en dépend (horizon, avertissement, critères) se redessine à côté
  const carteQuand = h('section.carte', { style: 'gap:8px', 'data-nom': 'quand' });
  /** Les critères dont la fenêtre n'a pas été choisie à la main : elle suit l'échéance. @type {Set<Critere>} */
  const deBase = new Set();
  const changerDates = () => {
    for (const c of deBase) if (c.type === 'cote') c.semaines = fenetreDeBase(v.echeance);
    dessinerQuand(); if (deBase.size) dessinerCriteres();
  };
  const dates = deuxDates(v, changerDates), suiteQuand = h('div', { style: 'display:flex;flex-direction:column;gap:8px' });
  carteQuand.append(h('h2', K_.quand), dates, suiteQuand);
  const dessinerQuand = () => {
    const hz = /** @type {K.Horizon} */ (K.HORIZONS.includes(/** @type {any} */ (v.horizon)) ? v.horizon : K.horizonDeduit(v.echeance));
    suiteQuand.replaceChildren(
      h('div.lignes.lignes-plates', h('button.ligne', { 'data-nom': 'horizon', on: { click: () => roue(K_.horizon, [{ valeurs: [{ v: '', t: K_.horizonAuto }, ...K.HORIZONS.map(x => ({ v: x, t: K_.horizons[x] }))], choix: v.horizon }], ([x]) => { v.horizon = String(x); dessinerQuand(); }) } },
        h('span.lib', K_.horizon), h('span.val', v.horizon ? K_.horizonChoisi(K_.horizonsCourt[hz]) : K_.horizonDeduit(K_.horizonsCourt[hz])), h('span.val', '›'))),
      h('p.petit', { style: 'margin:0' }, K_.horizonAide));
  };
  const zoneCriteres = h('section.carte', { style: 'gap:8px', 'data-nom': 'criteres-editeur' });

  const dessinerCriteres = () => {
    const permis = /** @type {readonly string[]} */ (K.CRITERES_DE[v.sorte]);
    zoneCriteres.replaceChildren(h('h2', `${K_.critere} · ${K_.sorteCourt[v.sorte]}`),
        v.criteres.length ? h('div.lignes.lignes-plates', ...v.criteres.map((c, i) => h('div.ligne', h('span.lib', phraseCritere(c)),
          c.type === 'cote' && h('button.btn.petit-btn', { style: 'border-width:1px', 'data-nom': 'fenetre-critere', 'aria-label': `${CR.fenetre} : ${CR.fenetreVal(K.semainesCote(c))}`,
            on: { click: () => choisirFenetre(K.semainesCote(c), n => { deBase.delete(c); v.criteres[i] = { ...c, semaines: n }; dessinerCriteres(); }) } }, CR.fenetreCourt(K.semainesCote(c))),
          h('button.btn.petit-btn', { style: 'border-width:1px', on: { click: () => { deBase.delete(c); v.criteres.splice(i, 1); dessinerCriteres(); } } }, K_.retirer)))) : '',
        h('div.rangee', { style: 'flex-wrap:wrap' }, ...permis.filter(t => t !== 'classement' || affiche('competition')).map(t => h('button.btn.tonal', { 'data-critere': t, on: { click: () => editeurCritere(/** @type {Critere['type']} */ (t), (c, deLApp) => { v.criteres.push(c); if (deLApp) deBase.add(c); dessinerCriteres(); }, v.debut, v.echeance) } },
          `+ ${(/** @type {Record<string, string>} */ (/** @type {unknown} */ (CR)))[t === 'cote' ? 'typeCote' : t]}`))));
  };
  const dessiner = () => {
    dessinerCriteres(); dessinerQuand();
    zone.replaceChildren(
      h('label.champ', K_.enMots, titreEl),
      h('section.carte', { style: 'gap:8px' }, h('h2', K_.sorte),
        h('div.boites.sortes', { role: 'group', 'aria-label': K_.sorte, style: 'grid-template-columns:1fr 1fr' },
          ...K.SORTES.map(s => h('button.boite.sorte', { 'aria-pressed': String(v.sorte === s), 'data-sorte': s, on: { click: () => {
            v.sorte = s; v.criteres = v.criteres.filter(c => (/** @type {readonly string[]} */ (K.CRITERES_DE[s])).includes(c.type)); dessiner(); } } },
            h('b', K_.sortes[s][0]), h('span.petit', K_.sortes[s][1]))))),
      zoneCriteres,
      carteQuand,
      h('section.carte', { style: 'gap:6px' }, h('h2', K_.ilSert),
        autres.length ? h('div.lignes.lignes-plates', ...autres.map(x => {
          const lie = v.sert.includes(x.id);
          const boucle = !lie && existant ? K.feraitBoucle(existant.id, x.id, mesObjectifs()) : false;
          return h('button.ligne', { role: 'switch', 'aria-checked': String(lie), disabled: boucle, on: { click: () => { v.sert = lie ? v.sert.filter(i => i !== x.id) : [...v.sert, x.id]; dessiner(); } } },
            h('span.lib', titreDe(x), h('span.petit', boucle ? K_.relierBoucle : sousObjectif(x))), h('span.interrupteur', { 'aria-hidden': 'true' }));
        })) : h('p.aide', K_.rien)),
      h('label.champ', K_.note, noteEl),
      err);
  };
  dessiner();

  const enregistrer = async () => {
    if (!v.titre.trim()) { err.textContent = K_.titreManque; titreEl.focus(); return; }
    if (v.echeance && v.echeance < v.debut) { carteQuand.scrollIntoView({ block: 'center' }); return; }
    const champs = { titre: v.titre.trim(), sorte: v.sorte, criteres: v.criteres, echeance: v.echeance, horizon: v.horizon, debut: v.debut, sert: v.sert, note: v.note.trim() };
    if (existant) await changer(coffre.trouver(existant.id) ?? existant, champs);
    else await ajouter('objectif', { ...champs, atteintLe: 0, abandonne: false, auto: 0, acquis: false });
    await o.apres?.();
    message(K_.enregistre);
    retour();
  };
  afficher(racine, h('section.ecran', { 'data-nom': 'editeur-objectif' },
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'),
      h('div.titres', h('h1', existant ? K_.modifierTitre : K_.nouvelTitre), h('span.sous-titre', K_.toutFacultatif))),
    zone,
    h('div.bas.rangee', h('button.btn', { on: { click: retour } }, K_.annuler), h('button.btn.principal', { 'data-nom': 'enregistrer-objectif', on: { click: enregistrer } }, T.enregistrer))));
}

/** 1.5.3 (change Q306, Red) : avec une échéance, un critère compte depuis le début de l'objectif ; sans, sur 4 semaines. @param {number} echeance */
const fenetreDeBase = (echeance) => echeance > 0 ? 0 : K.SEMAINES_RESULTAT;

/**
 * « Du … Au … » côte à côte (1.5.3, R34) : « Réinitialiser » remet aujourd'hui dans « Du » et vide « Au » (sans échéance).
 * @param {{debut: number, echeance: number}} v @param {() => void} apres
 */
function deuxDates(v, apres) {
  const futur = h('div.rappel.meme-temps', { role: 'status', 'data-nom': 'debut-futur' }), faux = h('p.erreur', { role: 'status', 'data-nom': 'dates-fausses' });
  const dire = () => {
    futur.hidden = !(v.debut > PL.minuit(Date.now())); futur.textContent = futur.hidden ? '' : K_.debutFutur(date(v.debut, { day: 'numeric', month: 'long', year: 'numeric' }));
    faux.hidden = !(v.echeance > 0 && v.echeance < v.debut); faux.textContent = faux.hidden ? '' : K_.datesFausses;
  };
  const du = champDate({ valeur: v.debut, aria: K_.commence, nom: 'debut-objectif', repos: () => PL.minuit(Date.now()), change: t => { v.debut = t; dire(); apres(); } });
  const au = champDate({ valeur: v.echeance, aria: K_.echeance, nom: 'echeance', change: t => { v.echeance = t; dire(); apres(); } });
  dire();
  return h('div', { style: 'display:flex;flex-direction:column;gap:8px' }, h('div.rangee.deux-dates', h('label.champ', K_.du, du), h('label.champ', K_.au, au)), futur, faux, h('p.petit', { style: 'margin:0' }, K_.datesAide));
}

/** Corriger les dates d'un objectif sans ouvrir tout l'éditeur (1.5.3, R34). @param {Element} o @param {() => void} apres */
function corrigerDates(o, apres) {
  const v = { debut: Number(lire(o, 'debut', 0)) || PL.minuit(Date.now()), echeance: Number(lire(o, 'echeance', 0)) };
  panneau(K_.corrigerDates, fermer => [deuxDates(v, () => {}), h('button.btn.principal', { 'data-nom': 'enregistrer-dates', on: { click: async () => {
    if (v.echeance && v.echeance < v.debut) return;
    await changer(coffre.trouver(o.id) ?? o, { debut: v.debut, echeance: v.echeance }); fermer(); message(K_.enregistre); apres();
  } } }, T.enregistrer)]);
}

/** La fenêtre d'un critère de résultat (1.0, Q306). @param {number} choix @param {(n: number) => void} fini */
function choisirFenetre(choix, fini) {
  roue(CR.fenetre, [{ valeurs: K.FENETRES_RESULTAT.map(n => ({ v: n, t: CR.fenetreVal(n) })), choix }], ([n]) => fini(Number(n)));
}

/**
 * Régler un critère (Q264), puis le rendre.
 * @param {Critere['type']} type @param {(c: Critere, deLApp?: boolean) => void} fini deLApp : sa fenêtre est celle proposée
 * @param {number} debut d'où compte l'objectif @param {number} echeance
 */
function editeurCritere(type, fini, debut, echeance) {
  if (type === 'acquis') { fini({ type: 'acquis' }); return; }
  const titre = (/** @type {Record<string, string>} */ (/** @type {unknown} */ (CR)))[type === 'cote' ? 'typeCote' : type];
  panneau(titre, fermer => {
    const zone = h('div', { style: 'display:flex;flex-direction:column;gap:10px' });
    const ok = (/** @type {Critere} */ c, deLApp = false) => { fermer(); fini(c, deLApp); };
    if (type === 'cote') {
      const c = { discipline: /** @type {'bloc'|'voie'} */ ('bloc'), cote: '6A', n: 3, inclinaison: '', semaines: fenetreDeBase(echeance), lieu: /** @type {'salle'|'falaise'} */ ('salle'), taux: 0 };
      let deLApp = true;
      const d = () => zone.replaceChildren(
        h('div.segments', { role: 'group', 'aria-label': CR.discipline }, ...(/** @type {const} */ (['bloc', 'voie'])).map(x => h('button', { 'aria-pressed': String(c.discipline === x), on: { click: () => { c.discipline = x; c.cote = coteDepart(x, c.cote); d(); } } }, CR[x]))),
        segLieu(c.lieu, l => { c.lieu = l; d(); }),
        h('div.lignes',
          h('button.ligne', { on: { click: () => roue(CR.cote, [{ valeurs: COMMUNE[c.discipline].map(k => ({ v: k, t: k })), choix: c.cote }], ([k]) => { c.cote = String(k); d(); }) } }, h('span.lib', CR.cote), h('span.val', c.cote), h('span.val', '›')),
          h('button.ligne', { on: { click: () => roue(CR.combien, [{ valeurs: nombres(1, 50), choix: c.n }], ([k]) => { c.n = Number(k); d(); }) } }, h('span.lib', CR.combien), h('span.val', String(c.n)), h('span.val', '›')),
          h('button.ligne', { 'data-nom': 'taux', on: { click: () => roue(T.stats.tauxTitre, [colonneTaux(c.taux)], ([v]) => { c.taux = Number(v); d(); }, { aide: T.stats.tauxAide }) } }, h('span.lib', T.stats.tauxTitre), h('span.val', c.taux ? `${c.taux} %` : T.stats.tauxSans), h('span.val', '›')),
          h('button.ligne', { 'data-nom': 'fenetre', on: { click: () => choisirFenetre(c.semaines, n => { c.semaines = n; deLApp = false; d(); }) } }, h('span.lib', CR.fenetre, h('span.petit', CR.fenetreAide)), h('span.val', CR.fenetreVal(c.semaines)), h('span.val', '›'))),
        h('span.petit', CR.inclinaison),
        h('div.boites', { style: 'grid-template-columns:repeat(5,1fr)', role: 'group', 'aria-label': CR.inclinaison },
          h('button.boite', { 'aria-pressed': String(!c.inclinaison), on: { click: () => { c.inclinaison = ''; d(); } } }, CR.toute),
          ...Object.entries(INCLINAISONS).map(([k, i]) => h('button.boite', { 'aria-pressed': String(c.inclinaison === k), on: { click: () => { c.inclinaison = k; d(); } } }, i.nom))),
        h('p.petit', { style: 'margin:0' }, phraseCritere({ type: 'cote', ...c })),
        h('button.btn.principal', { 'data-nom': 'ok-critere', on: { click: () => ok({ type: 'cote', discipline: c.discipline, cote: coteDepart(c.discipline, c.cote), n: c.n, ...(c.lieu === 'falaise' ? { lieu: c.lieu } : {}), ...(c.inclinaison ? { inclinaison: c.inclinaison } : {}), ...(c.taux ? { taux: c.taux } : {}), semaines: c.semaines }, deLApp) } }, T.enregistrer));
      d();
    } else if (type === 'classement') {
      // 1.4.1 (Ac5) : celles qui viennent, et celles faites depuis le début de l'objectif
      const c = { n: 10, competition: '' }, seances = mesSeances();
      const quand = (/** @type {number} */ t) => date(t, { day: 'numeric', month: 'long', year: 'numeric' });
      const comps = [...mesPrevues().filter(p => String(lire(p, 'activite', '')) === 'competition' && ['aujourdhui', 'avenir'].includes(PL.statut(p, seances))).map(p => ({ id: p.id, t: Number(lire(p, 'jour', 0)), nom: nomCompetition(p), sous: CR.prevueDansPlan })),
        ...seances.filter(s => String(lire(s, 'activite', '')) === 'competition' && lire(s, 'fin', 0) && Number(lire(s, 'debut', 0)) >= debut).map(s => ({ id: s.id, t: Number(lire(s, 'debut', 0)), nom: nomCompetition(s), sous: CR.dejaFaite }))].sort((p, q) => p.t - q.t);
      const choix = (/** @type {string} */ id, /** @type {string} */ nom, /** @type {string} */ sous) => h('button.choix-periode', { 'aria-pressed': String(c.competition === id), on: { click: () => { c.competition = id; d(); } } }, h('span', h('b', nom), h('span.petit', sous)), c.competition === id && h('span', { 'aria-hidden': 'true' }, '✓'));
      const phrase = h('b'), dire = () => { phrase.textContent = phraseCritere({ type: 'classement', ...c }); };
      const d = () => zone.replaceChildren(
        h('div.ligne-roue', h('b', CR.dansLes), roueEnLigne(CR.dansLes, [{ valeurs: nombres(1, 300), choix: c.n }], ([n]) => { c.n = Number(n); dire(); }, { nom: 'rang-vise' })),
        h('span.etiquette', CR.quelleCompetition), choix('', CR.nimporte, CR.nimporteAide), ...comps.map(x => choix(x.id, x.nom, `${quand(x.t)} · ${x.sous}`)),
        h('div.apercu-regle', phrase, h('span.petit', CR.classementAide)),
        h('button.btn.principal', { 'data-nom': 'ok-critere', on: { click: () => ok({ type: 'classement', n: c.n, ...(c.competition ? { competition: c.competition } : {}) }) } }, T.enregistrer));
      dire(); d();
    } else if (type === 'coche') {
      const t = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'text', maxlength: 160, placeholder: CR.texteAide, 'aria-label': CR.texte }));
      zone.append(h('label.champ', CR.texte, t), h('button.btn.principal', { 'data-nom': 'ok-critere', on: { click: () => { if (t.value.trim()) ok({ type: 'coche', texte: t.value.trim(), fait: false }); } } }, T.enregistrer));
    } else if (type === 'test') {
      const connus = [...mesTests().map(t => ({ test: t.nom, unite: t.unite, sens: t.sens })), ...K.testsConnus(mesMesures()).map(t => ({ ...t, sens: 'haut' }))].filter((t, i, l) => l.findIndex(x => x.test.toLowerCase() === t.test.toLowerCase()) === i);
      const liste = h('datalist', { id: 'tests-connus' }, ...connus.map(c => h('option', { value: c.test })));
      const nom = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'text', maxlength: 60, list: 'tests-connus', placeholder: CR.nomTestAide, 'aria-label': CR.nomTest,
        on: { change: () => { const c = connus.find(x => x.test.toLowerCase() === nom.value.trim().toLowerCase()); if (c && !unite.value) unite.value = c.unite; if (c) { s.sens = c.sens === 'bas' ? 'bas' : 'haut'; ds(); } } } }));
      const cible = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'text', inputmode: 'decimal', 'aria-label': CR.cible }));
      const unite = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'text', maxlength: 12, placeholder: CR.uniteAide, 'aria-label': CR.unite }));
      const s = { sens: /** @type {'haut'|'bas'} */ ('haut') };
      const seg = h('div.segments', { role: 'group', 'aria-label': CR.sens });
      const ds = () => seg.replaceChildren(...(/** @type {const} */ (['haut', 'bas'])).map(k => h('button', { 'aria-pressed': String(s.sens === k), on: { click: () => { s.sens = k; ds(); } } }, CR[k])));
      ds();
      zone.append(liste, h('label.champ', CR.nomTest, nom), h('label.champ', CR.cible, cible), h('label.champ', CR.unite, unite), h('span.petit', CR.sens), seg,
        h('button.btn.principal', { 'data-nom': 'ok-critere', on: { click: () => { const n = Number(cible.value.replace(',', '.')); if (!nom.value.trim() || !Number.isFinite(n) || !cible.value.trim()) return; ok({ type: 'test', test: nom.value.trim(), cible: n, unite: unite.value.trim(), sens: s.sens }); } } }, T.enregistrer));
    } else if (type === 'regularite') {
      const c = { n: 3, activite: '' };
      const d = () => zone.replaceChildren(
        h('div.lignes', h('button.ligne', { on: { click: () => roue(CR.seancesSem, [{ valeurs: nombres(1, 10), choix: c.n }], ([k]) => { c.n = Number(k); d(); }) } }, h('span.lib', CR.seancesSem), h('span.val', String(c.n)), h('span.val', '›'))),
        h('span.petit', CR.activite),
        h('div.boites', { style: `grid-template-columns:repeat(${activitesProposees().length <= 4 ? activitesProposees().length + 1 : 3},1fr)`, role: 'group', 'aria-label': CR.activite },
          h('button.boite', { 'aria-pressed': String(!c.activite), on: { click: () => { c.activite = ''; d(); } } }, CR.toutes),
          ...activitesProposees().map(a => h('button.boite', { 'aria-pressed': String(c.activite === a.cle), on: { click: () => { c.activite = a.cle; d(); } } }, a.nom))),
        h('p.petit', { style: 'margin:0' }, phraseCritere({ type: 'regularite', ...c })),
        h('button.btn.principal', { 'data-nom': 'ok-critere', on: { click: () => ok({ type: 'regularite', n: c.n, ...(c.activite ? { activite: c.activite } : {}), semaines: K.SEMAINES_REGULARITE }) } }, T.enregistrer));
      d();
    } else {
      const c = { cible: 4 };
      const d = () => zone.replaceChildren(h('span.petit', CR.cibleAuto),
        h('div.boites', { style: 'grid-template-columns:repeat(5,1fr)', role: 'group', 'aria-label': CR.cibleAuto }, ...[1, 2, 3, 4, 5].map(n => h('button.boite', { 'aria-pressed': String(c.cible === n), on: { click: () => { c.cible = n; d(); } } }, String(n)))),
        h('button.btn.principal', { 'data-nom': 'ok-critere', on: { click: () => ok({ type: 'auto', cible: c.cible }) } }, T.enregistrer));
      d();
    }
    return [zone];
  });
}

// ---- Construire la saison (Cap5, Q265) ----

/**
 * @param {HTMLElement} racine @param {() => void} retour @param {string} [idObjectif]
 */
export function construireSaison(racine, retour, idObjectif) {
  const cycles = mesCycles();
  const depart = K.departSaison(cycles);
  const apres = cycles.filter(c => PL.genreCycle(c) !== 'passe').sort((a, b) => PL.finCycle(b) - PL.finCycle(a))[0];
  const dates = mesObjectifs().filter(o => Number(lire(o, 'echeance', 0)) > depart && !lire(o, 'abandonne', false) && !Number(lire(o, 'atteintLe', 0)))
    .sort((a, b) => Number(lire(a, 'echeance', 0)) - Number(lire(b, 'echeance', 0)));
  const ici = (/** @type {string} */ id) => construireSaison(racine, retour, id);
  const cible = dates.find(o => o.id === idObjectif) ?? dates.find(o => K.horizonDe(o) === 'saison') ?? dates[0];
  const tete = (/** @type {...import('./dom.js').Enfant} */ ...corps) => afficher(racine, h('section.ecran', { 'data-nom': 'construire-saison' },
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('div.titres', h('h1', K_.construireTitre), h('span.sous-titre', K_.construireAide))), ...corps));
  if (!cible) { tete(h('div.contenu', h('section.vide', h('strong', K_.choisirObjectif), h('span', K_.aucunObjectifDate), h('button.btn.principal', { on: { click: () => editeurObjectif(racine, () => construireSaison(racine, retour)) } }, K_.nouvelTitre)))); return; }
  const ech = Number(lire(cible, 'echeance', 0));
  const dispo = K.semainesJusqua(depart, ech);
  if (dispo < 1) { tete(h('div.contenu', h('section.vide', h('strong', titreDe(cible)), h('span', K_.tropCourt)))); return; }
  const noms = K_.noms;
  /** @type {import('../noyau/cap.js').LigneSaison[]} */
  let lignes = K.proposerSaison(dispo, noms);
  const zone = h('div.contenu');

  const dessiner = () => {
    const poses = K.poserSaison(lignes, depart);
    const total = lignes.reduce((n, x) => n + x.semaines, 0);
    const autres = mesObjectifs().filter(o => o.id !== cible.id && Number(lire(o, 'echeance', 0)) && !lire(o, 'abandonne', false));
    const conseils = K.conseilsSaison(lignes, depart, ech, autres);
    zone.replaceChildren(
      h('section.carte', { style: 'gap:6px' }, h('h2', K_.jusqua),
        h('div.lignes.lignes-plates', h('button.ligne', { 'data-nom': 'objectif-saison', on: { click: () => panneau(K_.choisirObjectif, fermer => [h('div.lignes', ...dates.map(o => h('button.ligne', { 'aria-pressed': String(o.id === cible.id), on: { click: () => { fermer(); ici(o.id); } } },
            h('span.losange', '◆'), h('span.lib', titreDe(o), h('span.petit', sousObjectif(o))), h('span.val', o.id === cible.id ? '✓' : '›'))))]) } },
          h('span.losange', '◆'), h('span.lib', titreDe(cible), h('span.petit', date(ech, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }))), h('span.val', '›'))),
        h('span.petit', K_.depuis(date(depart, { weekday: 'long', day: 'numeric', month: 'long' }), apres ? nomCycle(apres) : '', dispo))),
      h('section.carte', { style: 'gap:8px', 'data-nom': 'proposition' }, h('h2', K_.proposition, h('span.petit', K_.nSemaines(total))),
        bandePhases(lignes.flatMap(x => Array(x.semaines).fill(x.phase))),
        h('div.lignes.lignes-plates', ...poses.map((x, i) => h('div.ligne.ligne-saison', { class: x.phase },
          h('span.lib', x.nom, h('span.petit', K_.saisonDu(jourMois(x.debut), jourMois(x.fin - JOUR)))),
          h('button.btn.petit-btn', { 'aria-label': `${K_.moins} : ${x.nom}`, disabled: x.semaines <= 1, on: { click: () => { lignes[i].semaines--; dessiner(); } } }, '−'),
          h('b.nb-sem', String(x.semaines)),
          h('button.btn.petit-btn', { 'aria-label': `${K_.plus} : ${x.nom}`, on: { click: () => { lignes[i].semaines++; dessiner(); } } }, '+'),
          lignes.length > 1 && h('button.btn.petit-btn', { 'aria-label': `${K_.retirerLigne} : ${x.nom}`, on: { click: () => { lignes.splice(i, 1); dessiner(); } } }, '×')))),
        h('button.btn.tonal', { on: { click: () => panneau(K_.ajouterLigne, fermer => [h('div.lignes', ...(/** @type {const} */ (['base', 'construction', 'realisation', 'decharge', 'respiration'])).map(p => h('button.ligne', { on: { click: () => {
          lignes.splice(Math.max(0, lignes.length - 1), 0, { nom: noms[p], phase: p, semaines: p === 'respiration' || p === 'decharge' ? 1 : 2 }); fermer(); dessiner(); } } }, h('span.lib', noms[p]), h('span.val', '+'))))]) } }, K_.ajouterLigne)),
      conseils.length > 0 ? h('section.rappel', { 'data-nom': 'conseil-saison' }, h('b', K_.conseil),
        ...conseils.map(c => h('span', c.code === 'objectif' ? K_.conseilObjectif(titreDe(c.objectif), jourMois(Number(lire(c.objectif, 'echeance', 0))), c.semaine, noms[/** @type {'base'} */ (c.phase)] ?? c.phase) : c.code === 'depasse' ? K_.conseilDepasse(c.n) : K_.conseilManque(c.n))),
        h('span.petit', K_.conseilFin)) : '',
      h('p.petit', { style: 'margin:0' }, K_.creerAide));
  };
  dessiner();

  const creer = async () => {
    const poses = K.poserSaison(lignes, depart);
    for (const x of poses) {
      await ajouter('cycle', { nom: K_.nomCycle(x.nom, titreDe(cible)), source: 'moi', coach: '', texteCoach: '', depart: 'zero', debut: x.debut, semaines: x.semaines,
        phases: Array(x.semaines).fill(x.phase), jours: {}, objectif: '', objectifs: [cible.id], filRouge: '', seances: {}, exceptions: {}, feux: [], termine: 0, aConstruire: true, bilan: '' });
    }
    message(K_.cyclesCrees(poses.length));
    etat.vue = 'saison'; etat.saison = 0;
    retour();
  };
  tete(zone, h('div.bas', h('button.btn', { on: { click: retour } }, K_.annuler), h('button.btn.principal', { 'data-nom': 'creer-cycles', on: { click: creer } }, K_.creerCycles)));
}

/** Pour d'autres écrans : ouvrir un cycle « à construire » dans l'assistant. @param {HTMLElement} racine @param {Element} c @param {() => void} retour */
export function remplirCycle(racine, c, retour) { assistant(racine, retour, { cycle: c, etape: 0 }); }
