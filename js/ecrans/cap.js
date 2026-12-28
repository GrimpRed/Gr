// Cap (Gᴿ 0.3, D15, D16, toile page 23) : où l'athlète va, sur des années.
// 1.6 (Q469, Q474, toile page 32, W18) : une seule page, quatre groupes rangés d'après la date (Un jour, Dans 3 à 5 ans, Cette
// saison, Ce cycle), chacun avec sa durée à régler, et « Construire mon programme ». La saison (W19) s'ouvre depuis Plan › Cycles.
// Fiche d'un objectif (Cap2), Nouvel objectif (Cap3, critères selon la sorte, Q264),
// Construire la saison (Cap5, Q265 : à rebours, cycles « à construire », Q267.2 et Q267.3).

import * as RV from '../noyau/rendezvous.js';
import { choixImportance, mesDates } from './rendezvous.js';
import { monReglage } from './reglerici.js';
import { memeNom } from '../noyau/capacites.js';
import { noterUneValeur } from './saisirtest.js';
import { h, afficher, panneau, message, picto } from './dom.js';
import { T } from '../textes.js';
import * as coffre from '../stockage/coffre.js';
import { ajouter, changer, ensemble, proprietaire, supprimer } from '../session.js';
import { lire } from '../noyau/modele.js';
import { COMMUNE, INCLINAISONS } from '../noyau/echelles.js';
import { JOUR, joursEntre } from '../noyau/calculs.js';
import * as PL from '../noyau/plan.js';
import * as K from '../noyau/cap.js';
import { detailCompetition, nomCompetition } from './competition.js';
import { entreesReliees } from './memoire.js';
import { ICO } from './tuiles.js';
import { ecranProgramme } from './programme.js';
import { champDate } from './champdate.js';
import { affiche, date, jourMois, nomAct, mesSeances, mesReussites, mesPrevues, mesCycles, mesObjectifs, activitesProposees, bornesCap, dureesCap, groupeDe, moisSaison, mesMesures, mesTests, mesBilans, sousObjectif, bandePhases, nomCycle } from './plancommun.js';
import { ficheCycle } from './assistant.js';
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

/** Ce qui est déplié, gardé tant que l'app tourne. */
const etat = { passes: false };
export { moisSaison };

/** Ce que les critères regardent (le carnet affiché). @returns {import('../noyau/cap.js').Contexte} */
export function contexte() {
  return { passages: mesReussites(), seances: mesSeances(), mesures: mesMesures(), trouver: coffre.trouver };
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
  if (c.type === 'cote') return CR.phraseCote(c.n, c.cote, c.discipline, c.inclinaison ? INCLINAISONS[/** @type {'dalle'} */ (c.inclinaison)]?.nom.toLowerCase() ?? '' : '', K.semainesCote(c), c.lieu === 'falaise', c.assurage === 'tete') + T.auTaux(c.taux ?? 0);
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
 * La page Cap de Data (1.7, R42) : seulement son contenu, sous l'en-tête de Data.
 * @param {HTMLElement} racine @param {Nav} nav
 * @returns {Array<HTMLElement|false|null>}
 */
export function ongletCap(racine, nav) {
  majObjectifs().then(c => { if (c && document.querySelector('.ecran[data-onglet="data"] [data-page="cap"]')) nav.revenir(); }).catch(() => {});
  return vueObjectifs(racine, nav);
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

/** Une carte d'objectif. @param {HTMLElement} racine @param {Nav} nav @param {Element} o @param {ReturnType<typeof contexte>} x */
function carteObjectif(racine, nav, o, x) {
  const e = K.etatObjectif(o, x), a = K.avancement(o, x), sert = servis(o), fin = Number(lire(o, 'echeance', 0));
  // un seul critère : son compte (« 2 / 3 ») ; plusieurs : combien sont remplis
  const compte = !a.evalue ? '' : a.criteres.length === 1 ? a.criteres[0].compte : `${a.criteres.filter(c => c.atteint).length} / ${a.criteres.length}`;
  const b = h('button.carte-obj', { class: `${groupeDe(o)} ${e}`, 'data-nom': 'objectif', 'aria-label': `${titreDe(o)} · ${K_.etats[e]}` },
    h('span.tete-obj', h('b.titre-obj', titreDe(o)), compte && h('b.compte-obj', compte), h('span.fleche-obj', { 'aria-hidden': 'true' }, '›')),
    a.evalue && barre(a.part, e),
    h('span.sous-obj', [fin ? date(fin, { day: 'numeric', month: 'short', ...(new Date(fin).getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) }) : '', ['avenir', 'aconfirmer', 'nonevalue'].includes(e) && groupeDe(o) !== 'vision' ? K_.etats[e] : '', sert.length ? `${K_.sert} : ${sert.map(titreDe).join(' · ')}` : ''].filter(Boolean).join(' · ')));
  return toucherOuAppuyer(b, () => ficheObjectif(racine, o.id, nav.revenir), () => panneauRelier(o, nav.revenir));
}

/** Le nom d'un groupe, avec ses années. @param {K.Horizon} g */
export const nomGroupe = (g) => g === 'annees' ? K_.annees(dureesCap().de, dureesCap().a) : K_.horizons[g];

/** Jusqu'où va un groupe : une boîte à toucher, pour régler sa durée (Red). @param {K.Horizon} g @param {() => void} apres */
function boutonDuree(g, apres) {
  if (g === 'vision' || g === 'semaine') return h('span.petit', g === 'vision' ? K_.sansDate : '');
  const b = bornesCap(), t = g === 'cycle' ? K_.jusquA(jourMois(b.cycle - JOUR / 2)) : g === 'saison' ? K_.jusquA(date(b.saison - JOUR / 2, { day: 'numeric', month: 'short', ...(new Date(b.saison - JOUR / 2).getFullYear() > new Date().getFullYear() + 1 ? { year: 'numeric' } : {}) })) : K_.jusquEn(new Date(b.annees).getFullYear());
  return h('button.btn-duree', { 'data-nom': `duree-${g}`, 'aria-label': `${K_.dureeDe(nomGroupe(g))} : ${t}`, on: { click: () => reglerDuree(g, apres) } }, t, h('span', { 'aria-hidden': 'true' }, ' ›'));
}
/** @param {K.Horizon} g @param {() => void} apres */
function reglerDuree(g, apres) {
  const d = dureesCap(), titre = K_.dureeDe(nomGroupe(g));
  const garder = async (/** @type {Partial<K.Durees>} */ v) => { const p = coffre.liste('profil').find(x => x.carnet === proprietaire()), n = K.lireDurees({ ...d, ...v }); if (p) await changer(p, { dureesCap: n }); else await ajouter('profil', { dureesCap: n }); apres(); };
  if (g === 'annees') roue(titre, [{ valeurs: nombres(1, 19, 1, K_.nAns), choix: d.de }, { valeurs: nombres(2, 20, 1, K_.nAns), choix: d.a }], ([de, a]) => garder({ de: Number(de), a: Number(a) }), { entetes: [K_.deEntete, K_.aEntete], aide: K_.dureesAide });
  else if (g === 'saison') roue(titre, [{ valeurs: [{ v: 0, t: K_.finSaison }, ...nombres(4, 24, 1, K_.nMois)], choix: d.saison }], ([v]) => garder({ saison: Number(v) }), { aide: K_.dureesAide });
  else roue(titre, [{ valeurs: nombres(1, 6, 1, K_.nMois), choix: d.cycle }], ([v]) => garder({ cycle: Number(v) }), { aide: K_.dureesAide });
}

/**
 * Les objectifs en cours et à venir, dans leur groupe ; les passés (atteints, non atteints, abandonnés) repliés en bas.
 * @param {HTMLElement} racine @param {Nav} nav
 */
function vueObjectifs(racine, nav) {
  const tous = mesObjectifs(), x = contexte();
  const construire = h('button.btn.principal', { 'data-nom': 'construire-programme', on: { click: () => ecranProgramme(racine, nav.revenir) } }, T.programme.titre);
  if (!tous.length) return [h('section.vide', { 'data-nom': 'cap-vide' }, picto('M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM15.5 8.5l-2 5-5 2 2-5z', { taille: 30 }), h('strong', K_.videTitre), h('span', K_.vide),
    h('button.btn', { on: { click: () => editeurObjectif(racine, nav.revenir) } }, K_.premier)), construire];
  const vivants = tous.filter(o => ['aconfirmer', 'encours', 'avenir', 'nonevalue'].includes(K.etatObjectif(o, x)));
  const aConf = K.aConfirmer(tous, x), passes = tous.filter(o => !vivants.includes(o));
  const ordre = (/** @type {Element} */ a, /** @type {Element} */ b) => (Number(lire(a, 'echeance', 0)) || 9e15) - (Number(lire(b, 'echeance', 0)) || 9e15);
  return [
    aConf.length > 0 && blocAConfirmer(racine, nav, aConf),
    ...K.HORIZONS.map(g => { const l = vivants.filter(o => groupeDe(o) === g).sort(ordre); if (!l.length) return null;
      return h('section.carte.groupe-cap', { class: g, 'data-horizon': g }, h('h2', nomGroupe(g), boutonDuree(g, nav.revenir)), ...l.map(o => carteObjectif(racine, nav, o, x))); }).filter(y => y !== null),
    vivants.length > 0 ? null : h('p.aide', K_.aucunVivant),
    construire,
    passes.length > 0 && h('section.repli', { 'data-nom': 'objectifs-passes', ...(etat.passes ? { 'open-repli': true } : {}) },
      h('button.tete', { 'aria-expanded': String(etat.passes), on: { click: () => { etat.passes = !etat.passes; nav.revenir(); } } },
        h('span', { style: 'color:var(--gris)', 'aria-hidden': 'true' }, etat.passes ? '▾' : '▸'), h('span', { style: 'flex:1' }, K_.passes), h('span.resume', String(passes.length))),
      etat.passes && h('div.corps-repli', ...groupesPasses(racine, nav, passes, x))),
    vivants.length > 1 && h('p.petit', { style: 'margin:0' }, K_.aideCarte)
  ];
}

/**
 * « Atteint ? Confirmer » (1.0, Q307) : les objectifs dont tous les critères sont remplis attendent
 * l'accord de l'athlète ; rien n'est marqué sans lui.
 * @param {HTMLElement} racine @param {Nav} nav @param {Element[]} l
 */
function blocAConfirmer(racine, nav, l) {
  return h('section.carte-auber.a-confirmer.relief', { 'data-nom': 'a-confirmer' },
    ...l.flatMap(o => [h('span.sur-titre', K_.objectifAtteintQ), h('b.nom-atteint', titreDe(o)), h('span.sur-titre', sousObjectif(o)),
      h('div.rangee', h('button.btn', { on: { click: () => ficheObjectif(racine, o.id, nav.revenir) } }, K_.voir),
        h('button.btn.principal', { 'data-nom': 'confirmer-atteint', on: { click: async () => { await confirmerAtteint(o); ecranAtteint(racine, o.id, nav.revenir, () => ficheObjectif(racine, o.id, nav.revenir)); } } }, K_.confirmer))]),
    h('span.sur-titre', K_.aConfirmerAide));
}

/** L'athlète confirme : l'objectif est atteint, une fois pour toutes (Rouvrir dans le ⋯). @param {Element} o */
export async function confirmerAtteint(o) { await changer(coffre.trouver(o.id) ?? o, { atteintLe: Date.now() }); }

/**
 * L'objectif atteint, sur tout l'écran (1.8, STYLE-FINAL §4) : son nom, ce qu'il demandait, le jour, ce qu'il sert.
 * @param {HTMLElement} racine @param {string} id @param {() => void} continuer @param {() => void} voir
 */
export function ecranAtteint(racine, id, continuer, voir) {
  const o = coffre.trouver(id);
  if (!o) { continuer(); return; }
  const nom = titreDe(o), sert = servis(o), crit = /** @type {Critere[]} */ (lire(o, 'criteres', []));
  // sans h1 : cet écran ne compte pas dans le chemin (« Data › Cap »)
  afficher(racine, h('section.ecran.fete.relief', { 'data-nom': 'objectif-atteint' },
    h('div.haut-fete', h('span.sur-titre', K_.atteint),
      h('div.nom-fete', { class: nom.length > 28 ? 'long' : '', role: 'heading', 'aria-level': '1', 'data-titre': '' }, nom),
      crit.length > 0 && h('ul', ...crit.map(c => h('li', h('span', phraseCritere(c))))),
      h('span.quand', K_.leJour(date(Number(lire(o, 'atteintLe', 0)) || Date.now(), { day: 'numeric', month: 'long', year: 'numeric' }))),
      sert.length > 0 && h('span.sert', K_.sertA(sert.map(titreDe).join(' · ')))),
    h('button.btn.principal', { 'data-nom': 'continuer', on: { click: continuer } }, K_.continuer),
    h('button.btn', { 'data-nom': 'voir-objectif', on: { click: voir } }, K_.voirObjectif)));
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

// ---- La fiche d'une saison (W19) ----

/** « 2026-2027 », ou « 2027 » quand elle suit l'année civile. @param {number} nom */
export const nomSaison = (nom) => moisSaison() === 1 ? String(nom) : `${nom - 1}-${nom}`;
/** Les objectifs datés d'une saison, dans l'ordre. @param {{debut: number, fin: number}} s */
export const objectifsDeSaison = (s) => mesObjectifs().filter(o => { const e = Number(lire(o, 'echeance', 0)); return e >= s.debut && e < s.fin && !lire(o, 'abandonne', false); }).sort((a, b) => Number(lire(a, 'echeance', 0)) - Number(lire(b, 'echeance', 0)));
/** Le but d'une saison : son dernier objectif daté rangé dans « Cette saison » (ou le dernier daté). @param {{debut: number, fin: number}} s */
export const butDeSaison = (s) => { const l = objectifsDeSaison(s); return l.filter(o => groupeDe(o) === 'saison').at(-1) ?? l.at(-1); };

/** @param {HTMLElement} racine @param {number} nom @param {() => void} retour */
export function ficheSaison(racine, nom, retour) {
  const m = moisSaison(), s = K.saisonNommee(nom, m), x = contexte(), auj = Date.now(), ici = () => ficheSaison(racine, nom, retour);
  const objs = objectifsDeSaison(s), but = butDeSaison(s), av = but ? K.avancement(but, x) : null, cycles = K.cyclesDeSaison(mesCycles(), s);
  const bilan = mesBilans().find(b => Number(lire(b, 'saison', 0)) === nom && String(lire(b, 'horizon', 'saison')) === 'saison');
  const moisFin = date(new Date(new Date(s.fin).getFullYear(), new Date(s.fin).getMonth() - 1, 1).getTime(), { month: 'long' }), reste = Math.max(0, Math.ceil(joursEntre(auj, s.fin) / 7));
  const ligne = (/** @type {string} */ t, /** @type {string} */ sous, /** @type {() => void} */ f, /** @type {Record<string, string>} */ a = {}) => h('button.ligne', { ...a, on: { click: f } }, h('span.lib', t, sous && h('span.petit', sous)), h('span.val', '›'));
  afficher(racine, h('section.ecran', { 'data-nom': 'fiche-saison', 'data-ecran': `saison:${nom}` },
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('h1', K_.ficheSaison(nomSaison(nom)))),
    h('div.contenu',
      but && av && h('button.carte-obj-tete.but-saison', { on: { click: () => ficheObjectif(racine, but.id, ici) } }, h('span.sur-nuit', K_.monBut), h('b.titre-jour', titreDe(but)), av.evalue && barre(av.part, 'nuit'),
        h('span.sous-jour', [av.criteres.length === 1 ? av.criteres[0].compte : av.evalue ? `${av.criteres.filter(c => c.atteint).length} / ${av.criteres.length}` : '', s.fin > auj && s.debut <= auj ? K_.encoreSemaines(reste) : ''].filter(Boolean).join(' · '))),
      h('section.carte', { style: 'gap:4px', 'data-nom': 'objectifs-saison' }, h('h2', K_.objectifsDates, h('span.petit', String(objs.length))),
        objs.length ? h('div.lignes.lignes-plates', ...objs.map(o => ligne(titreDe(o), `${jourMois(Number(lire(o, 'echeance', 0)))} · ${K_.etats[K.etatObjectif(o, x)]}`, () => ficheObjectif(racine, o.id, ici), { 'data-nom': 'objectif-date' }))) : h('p.aide', K_.aucunDate)),
      h('section.carte', { style: 'gap:4px', 'data-nom': 'cycles-saison' }, h('h2', K_.cyclesSaison, h('span.petit', String(cycles.length))),
        cycles.length ? h('div.lignes.lignes-plates', ...cycles.map(c => { const g = PL.genreCycle(c), n = Number(lire(c, 'semaines', 0));
          return ligne(nomCycle(c), [lire(c, 'aConstruire', false) ? K_.aConstruire(n) : g === 'encours' ? K_.enCours : g === 'passe' ? K_.fait : K_.aVenir, jourMois(Number(lire(c, 'debut', 0))), lire(c, 'bilan', '') ? K_.bilanEcritCourt : ''].filter(Boolean).join(' · '), () => ficheCycle(racine, c.id, ici), { 'data-nom': lire(c, 'aConstruire', false) ? 'cycle-a-construire' : 'cycle-saison' }); })) : h('p.aide', K_.aucunCycleSaison)),
      h('section.carte', { style: 'gap:4px', 'data-nom': 'bilans' }, h('h2', K_.bilans),
        h('div.lignes.lignes-plates', ligne(K_.bilanSaison(nom), bilan ? K_.bilanEcrit(jourMois(Number(lire(bilan, 'date', 0)))) : s.fin <= auj ? K_.bilanAEcrire : K_.bilanAFaire(moisFin), () => ecrireBilanSaison(nom, ici), { 'data-nom': 'bilan-saison' })),
        bilan && h('span', { style: 'white-space:pre-line;line-height:1.45' }, String(lire(bilan, 'texte', '')))),
      s.fin > auj && h('button.btn.ajout', { 'data-nom': 'construire-saison', on: { click: () => construireSaison(racine, ici) } }, K_.construire),
      h('div.lignes', h('button.ligne', { on: { click: () => reglerDebutSaison(ici) } }, h('span.lib', K_.debutSaison, h('span.petit', K_.debutSaisonAide)), h('span.val', date(new Date(2026, m - 1, 1).getTime(), { month: 'long' })), h('span.val', '›')),
        ligne(K_.saisonAvant, nomSaison(nom - 1), () => ficheSaison(racine, nom - 1, retour), { 'data-nom': 'saison-avant' }), ligne(K_.saisonApres, nomSaison(nom + 1), () => ficheSaison(racine, nom + 1, retour), { 'data-nom': 'saison-apres' })))));
}

/** Le mois où commence une saison (Q267.4). @param {() => void} apres */
function reglerDebutSaison(apres) {
  const mois = Array.from({ length: 12 }, (_, i) => ({ v: i + 1, t: date(new Date(2026, i, 1).getTime(), { month: 'long' }) }));
  roue(K_.reglerDebut, [{ valeurs: mois, choix: moisSaison() }], async ([v]) => {
    const p = coffre.liste('profil').find(x => x.carnet === proprietaire());
    if (p) await changer(p, { debutSaison: Number(v) }); else await ajouter('profil', { debutSaison: Number(v) });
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
    const corps = [h('span.feu', { class: ec.atteint ? 'vert' : '' }, ec.atteint ? '✓' : ''), h('span.lib', phraseCritere(c)), !coche && h('b', ec.compte)];
    return h('div.critere-obj', { 'data-critere': c.type },
      coche
        ? h('button.ligne-feu', { role: 'switch', 'aria-checked': String(ec.atteint), on: { click: () => c.type === 'coche' ? changerCritere(i, { fait: !c.fait }) : changer(coffre.trouver(id) ?? o, { acquis: !lire(o, 'acquis', false) }).then(ici) } }, ...corps)
        : h('div.ligne-feu', ...corps, h('button.info', { 'aria-label': T.aide.commentCalcule, on: { click: () => panneau(T.aide.commentCalcule, () => [h('p', { style: 'margin:0;line-height:1.5' }, infoDe(c))]) } }, 'ⓘ')),
      ...plus);
  };

  const menu = () => panneau(K_.fiche, fermer => [h('div.lignes',
    h('button.ligne', { on: { click: () => { fermer(); editeurObjectif(racine, ici, o); } } }, h('span.lib', K_.modifierTitre), h('span.val', '›')),
    h('button.ligne', { on: { click: () => { fermer(); panneauRelier(o, ici); } } }, h('span.lib', K_.relier), h('span.val', '›')),
    !lire(o, 'abandonne', false) && h('button.ligne', { 'data-nom': fini ? 'rouvrir' : 'marquer-atteint', on: { click: async () => { fermer(); await changer(coffre.trouver(id) ?? o, { atteintLe: fini ? 0 : Date.now() }); ici(); } } }, h('span.lib', fini ? K_.rouvrir : K_.marquerAtteint)),
    h('button.ligne', { on: { click: async () => { fermer(); await changer(coffre.trouver(id) ?? o, { abandonne: !lire(o, 'abandonne', false) }); ici(); } } }, h('span.lib', lire(o, 'abandonne', false) ? K_.reprendre : K_.abandonner)),
    h('button.ligne', { on: { click: () => { fermer(); supprimerObjectif(o, retour); } } }, h('span.lib', { style: 'color:var(--echec-texte)' }, K_.supprimer)))]);

  afficher(racine, h('section.ecran', { 'data-ecran': `objectif:${id}`, 'data-barre': '1' },
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'),
      h('h1', K_.fiche),
      h('button.icone', { 'aria-label': K_.fiche, 'data-nom': 'menu-objectif', on: { click: menu } }, '⋯')),
    h('div.contenu',
      h('section.carte-obj-tete', { class: e },
        h('span.sous-jour', `${nomGroupe(groupeDe(o))} · ${K_.sorteCourt[sorte]}`),
        h('b.titre-jour', titreDe(o)),
        a.evalue && h('span.barre-obj.epaisse', { 'aria-hidden': 'true' }, h('span', { style: `width:${Math.round(Math.max(0, Math.min(1, a.part)) * 100)}%` })),
        h('span.compte-dans', a.evalue && h('b', a.criteres.length === 1 ? a.criteres[0].compte : `${a.criteres.filter(c => c.atteint).length} / ${a.criteres.length}`), h('span', [ech ? date(ech, { day: 'numeric', month: 'long', year: 'numeric' }) : K_.sansDate, dans].filter(Boolean).join(' · '))),
        h('span.tete-obj', pastilleEtat(e), fini ? h('span.sous-jour', K_.atteintLe(date(fini, { day: 'numeric', month: 'short', year: 'numeric' }))) : null),
        e === 'aconfirmer' && h('div.confirmer-fiche', h('span.sous-jour', K_.confirmerAide),
          h('button.btn.principal', { 'data-nom': 'confirmer-atteint', on: { click: async () => { await confirmerAtteint(o); ecranAtteint(racine, id, retour, ici); } } }, K_.confirmerAtteint)),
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
  const connu = mesTests().find(x => memeNom(x.nom, test));
  if (connu) { noterUneValeur(connu, connu.nom, () => { message(K_.mesureNotee); apres(); }); return; }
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
      const r = await ensemble(async () => {
        for (const x of mesObjectifs()) { const l = /** @type {string[]} */ (lire(x, 'sert', [])); if (l.includes(o.id)) await changer(x, { sert: l.filter(i => i !== o.id) }); }
        for (const c of mesCycles()) { const l = /** @type {string[]} */ (lire(c, 'objectifs', [])); if (l.includes(o.id)) await changer(c, { objectifs: l.filter(i => i !== o.id) }); }
        const r = await supprimer([o]); return r;
      });
      fermer(); retour(); message(K_.supprime, { annuler: async () => { await r(); retour(); } });
    } } }, K_.supprimerOui))]);
}

// ---- Nouvel objectif, modifier (Cap3) ----

/**
 * @param {HTMLElement} racine @param {() => void} retour @param {Element} [existant]
 * @param {{echeance?: number, titre?: string, criteres?: Critere[], apres?: () => Promise<void>}} [o] 1.5 : une recommandation prépare une nouvelle date ; 1.6 : « Construire mon programme » le remplit
 */
export function editeurObjectif(racine, retour, existant, o = {}) {
  const v = {
    titre: existant ? String(lire(existant, 'titre', '')) : o.titre ?? '',
    sorte: /** @type {Sorte} */ (existant ? lire(existant, 'sorte', 'resultat') : 'resultat'),
    criteres: /** @type {Critere[]} */ (structuredClone(existant ? lire(existant, 'criteres', []) : o.criteres ?? [])),
    echeance: o.echeance ?? (existant ? Number(lire(existant, 'echeance', 0)) : 0),
    horizon: existant ? String(lire(existant, 'horizon', '')) : '',
    debut: existant ? Number(lire(existant, 'debut', 0)) : PL.minuit(Date.now()),
    sert: /** @type {string[]} */ ([...(existant ? lire(existant, 'sert', []) : [])]),
    note: existant ? String(lire(existant, 'note', '')) : '', importance: existant ? String(lire(existant, 'importance', '')) : ''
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
    const hz = /** @type {K.Horizon} */ (K.HORIZONS.includes(/** @type {any} */ (v.horizon)) ? v.horizon : K.horizonDeduit(v.echeance, Date.now(), bornesCap()));
    suiteQuand.replaceChildren(
      h('div.lignes.lignes-plates', h('button.ligne', { 'data-nom': 'horizon', on: { click: () => roue(K_.horizon, [{ valeurs: [{ v: '', t: K_.horizonAuto }, ...K.HORIZONS.map(x => ({ v: x, t: nomGroupe(x) }))], choix: v.horizon }], ([x]) => { v.horizon = String(x); dessinerQuand(); }) } },
        h('span.lib', K_.horizon), h('span.val', v.horizon ? K_.horizonChoisi(nomGroupe(hz)) : K_.horizonDeduit(nomGroupe(hz))), h('span.val', '›'))),
      h('p.petit', { style: 'margin:0' }, K_.horizonAide), v.echeance ? choixImportance(v.importance, k => { v.importance = k; dessinerQuand(); }) : '');
  };
  const zoneCriteres = h('section.carte', { style: 'gap:8px', 'data-nom': 'criteres-editeur' });

  const dessinerCriteres = () => {
    const permis = /** @type {readonly string[]} */ (K.CRITERES_DE[v.sorte]);
    zoneCriteres.replaceChildren(h('h2', `${K_.critere} · ${K_.sorteCourt[v.sorte]}`),
        v.criteres.length ? h('div.lignes.lignes-plates', ...v.criteres.map((c, i) => h('div.ligne', h('span.lib', phraseCritere(c)),
          c.type === 'cote' && h('button.btn.petit-btn', { 'data-nom': 'fenetre-critere', 'aria-label': `${CR.fenetre} : ${CR.fenetreVal(K.semainesCote(c))}`,
            on: { click: () => choisirFenetre(K.semainesCote(c), n => { deBase.delete(c); v.criteres[i] = { ...c, semaines: n }; dessinerCriteres(); }) } }, CR.fenetreCourt(K.semainesCote(c))),
          h('button.btn.petit-btn', { on: { click: () => { deBase.delete(c); v.criteres.splice(i, 1); dessinerCriteres(); } } }, K_.retirer)))) : '',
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
    const champs = { titre: v.titre.trim(), sorte: v.sorte, criteres: v.criteres, echeance: v.echeance, horizon: v.horizon, debut: v.debut, sert: v.sert, note: v.note.trim(), ...(v.importance ? { importance: v.importance } : {}) };
    if (existant) await changer(coffre.trouver(existant.id) ?? existant, champs);
    else await ajouter('objectif', { ...champs, atteintLe: 0, abandonne: false, auto: 0, acquis: false });
    await o.apres?.();
    message(K_.enregistre);
    retour();
  };
  afficher(racine, h('section.ecran', { 'data-nom': 'editeur-objectif' },
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'),
      h('div.titres', h('h1', existant ? K_.modifierTitre : K_.nouvelTitre))),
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
      const c = { discipline: /** @type {'bloc'|'voie'} */ ('bloc'), cote: '6A', n: 3, inclinaison: '', semaines: fenetreDeBase(echeance), lieu: /** @type {'salle'|'falaise'} */ ('salle'), taux: 0, tete: false };
      let deLApp = true;
      const d = () => zone.replaceChildren(
        h('div.segments', { role: 'group', 'aria-label': CR.discipline }, ...(/** @type {const} */ (['bloc', 'voie'])).map(x => h('button', { 'aria-pressed': String(c.discipline === x), on: { click: () => { c.discipline = x; c.cote = coteDepart(x, c.cote); d(); } } }, CR[x]))),
        segLieu(c.lieu, l => { c.lieu = l; d(); }),
        h('div.lignes',
          h('button.ligne', { on: { click: () => roue(CR.cote, [{ valeurs: COMMUNE[c.discipline].map(k => ({ v: k, t: k })), choix: c.cote }], ([k]) => { c.cote = String(k); d(); }) } }, h('span.lib', CR.cote), h('span.val', c.cote), h('span.val', '›')),
          h('button.ligne', { on: { click: () => roue(CR.combien, [{ valeurs: nombres(1, 50), choix: c.n }], ([k]) => { c.n = Number(k); d(); }) } }, h('span.lib', CR.combien), h('span.val', String(c.n)), h('span.val', '›')),
          h('button.ligne', { 'data-nom': 'taux', on: { click: () => roue(T.stats.tauxTitre, [colonneTaux(c.taux)], ([v]) => { c.taux = Number(v); d(); }, { aide: T.stats.tauxAide }) } }, h('span.lib', T.stats.tauxTitre), h('span.val', c.taux ? `${c.taux} %` : T.stats.tauxSans), h('span.val', '›')),
          h('button.ligne', { 'data-nom': 'fenetre', on: { click: () => choisirFenetre(c.semaines, n => { c.semaines = n; deLApp = false; d(); }) } }, h('span.lib', CR.fenetre, h('span.petit', CR.fenetreAide)), h('span.val', CR.fenetreVal(c.semaines)), h('span.val', '›'))),
        c.discipline === 'voie' && c.lieu === 'salle' ? h('div.lignes', h('button.ligne', { role: 'switch', 'aria-checked': String(c.tete), 'data-nom': 'en-tete', on: { click: () => { c.tete = !c.tete; d(); } } }, h('span.lib', `${T.parties.enTete} seulement`, h('span.petit', T.programme.enTeteAide)), h('span.interrupteur', { 'aria-hidden': 'true' }))) : '',
        h('span.petit', CR.inclinaison),
        h('div.boites', { style: 'grid-template-columns:repeat(5,1fr)', role: 'group', 'aria-label': CR.inclinaison },
          h('button.boite', { 'aria-pressed': String(!c.inclinaison), on: { click: () => { c.inclinaison = ''; d(); } } }, CR.toute),
          ...Object.entries(INCLINAISONS).map(([k, i]) => h('button.boite', { 'aria-pressed': String(c.inclinaison === k), on: { click: () => { c.inclinaison = k; d(); } } }, i.nom))),
        h('p.petit', { style: 'margin:0' }, phraseCritere({ type: 'cote', ...c, ...(c.tete && c.discipline === 'voie' && c.lieu === 'salle' ? { assurage: 'tete' } : {}) })),
        h('button.btn.principal', { 'data-nom': 'ok-critere', on: { click: () => ok({ type: 'cote', discipline: c.discipline, cote: coteDepart(c.discipline, c.cote), n: c.n, ...(c.lieu === 'falaise' ? { lieu: c.lieu } : {}), ...(c.inclinaison ? { inclinaison: c.inclinaison } : {}), ...(c.taux ? { taux: c.taux } : {}), ...(c.tete && c.discipline === 'voie' && c.lieu === 'salle' ? { assurage: 'tete' } : {}), semaines: c.semaines }, deLApp) } }, T.enregistrer));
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
  const cible = dates.find(o => o.id === idObjectif) ?? dates.find(o => groupeDe(o) === 'saison') ?? dates[0];
  const tete = (/** @type {...import('./dom.js').Enfant} */ ...corps) => afficher(racine, h('section.ecran', { 'data-nom': 'construire-saison' },
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('div.titres', h('h1', K_.construireTitre))), ...corps));
  if (!cible) { tete(h('div.contenu', h('section.vide', h('strong', K_.choisirObjectif), h('span', K_.aucunObjectifDate), h('button.btn.principal', { on: { click: () => editeurObjectif(racine, () => construireSaison(racine, retour)) } }, K_.nouvelTitre)))); return; }
  // 1.9 (PR9) : tous les grands rendez-vous d'ici la fin ; celui qu'on a choisi en est toujours un
  const rdvs = mesDates().filter(r => r.jour > depart), parId = new Map(rdvs.map(r => [r.id, r]));
  const choisi = { id: cible.id, jour: PL.minuit(Number(lire(cible, 'echeance', 0))) }, grands = [choisi, ...rdvs.filter(r => r.importance === 'grand' && r.jour !== choisi.jour)].sort((a, b) => a.jour - b.jour);
  const dernier = grands[grands.length - 1];
  const nomRdv = (/** @type {string} */ i) => parId.get(i)?.titre || (i === cible.id ? titreDe(cible) : '') || T.rendezvous.uneDate;
  const ech = dernier.jour;
  const dispo = K.semainesJusqua(depart, ech);
  if (dispo < 1) { tete(h('div.contenu', h('section.vide', h('strong', titreDe(cible)), h('span', K_.tropCourt)))); return; }
  const noms = K_.noms;
  const propose = RV.saisonVers(depart, grands, { ...noms, ...T.rendezvous.saison }, { leger: monReglage('semainesGrand'), ecart: monReglage('ecartGrands') });
  const lignes = propose.lignes;
  const zone = h('div.contenu');
  /** @param {string} i */
  const importanceDe = (i) => { const el = coffre.trouver(i); if (el) panneau(nomRdv(i), fermer => [choixImportance(String(lire(el, 'importance', '')), async k => { fermer(); await changer(coffre.trouver(i) ?? el, { importance: k }); ici(cible.id); })]); };

  const dessiner = () => {
    const poses = K.poserSaison(lignes, depart);
    const total = lignes.reduce((n, x) => n + x.semaines, 0);
    const autres = mesObjectifs().filter(o => !grands.some(g => g.id === o.id) && Number(lire(o, 'echeance', 0)) && !lire(o, 'abandonne', false));
    const conseils = K.conseilsSaison(lignes, depart, ech, autres);
    zone.replaceChildren(
      h('section.carte', { style: 'gap:6px' }, h('h2', K_.jusqua),
        h('div.lignes.lignes-plates', h('button.ligne', { 'data-nom': 'objectif-saison', on: { click: () => panneau(K_.choisirObjectif, fermer => [h('div.lignes', ...dates.map(o => h('button.ligne', { 'aria-pressed': String(o.id === cible.id), on: { click: () => { fermer(); ici(o.id); } } },
            h('span.losange', '◆'), h('span.lib', titreDe(o), h('span.petit', sousObjectif(o))), h('span.val', o.id === cible.id ? '✓' : '›'))))]) } },
          h('span.losange', '◆'), h('span.lib', titreDe(cible), h('span.petit', date(choisi.jour, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }))), h('span.val', '›')),
          ...grands.filter(g => g.id !== cible.id).map(g => h('button.ligne', { 'data-nom': 'autre-grand', on: { click: () => importanceDe(g.id) } }, h('span.losange', '◆'), h('span.lib', nomRdv(g.id), h('span.petit', date(g.jour, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }))), h('span.val', '›')))),
        rdvs.length > grands.length && h('button.btn', { 'data-nom': 'plus-grand', on: { click: () => panneau(T.rendezvous.autreGrand, fermer => [h('p.petit', { style: 'margin:0' }, T.rendezvous.autreGrandAide), h('div.lignes', ...rdvs.filter(r => !grands.some(g => g.id === r.id)).map(r => h('button.ligne', { on: { click: async () => { fermer(); await changer(coffre.trouver(r.id) ?? r.el, { importance: 'grand' }); if (!lire(cible, 'importance', '')) await changer(coffre.trouver(cible.id) ?? cible, { importance: 'grand' }); ici(cible.id); } } }, h('span.lib', r.titre || T.rendezvous.uneDate, h('span.petit', date(r.jour, { weekday: 'short', day: 'numeric', month: 'long' }))), h('span.val', '+'))))]) } }, T.rendezvous.plusGrand),
        h('span.petit', K_.depuis(date(depart, { weekday: 'long', day: 'numeric', month: 'long' }), apres ? nomCycle(apres) : '', dispo))),
      h('section.carte', { style: 'gap:8px', 'data-nom': 'proposition' }, h('h2', K_.proposition, h('span.petit', K_.nSemaines(total))),
        bandePhases(lignes.flatMap(x => Array(x.semaines).fill(x.phase))),
        h('div.lignes.lignes-plates', ...poses.map((x, i) => h('div.ligne.ligne-saison', { class: x.phase },
          h('span.lib', x.nom, h('span.petit', K_.saisonDu(jourMois(x.debut), jourMois(x.fin - JOUR)), grands.length > 1 ? ` · ${T.rendezvous.vers(nomRdv(String(lignes[i].vers ?? cible.id)))}` : '')),
          h('button.btn.petit-btn', { 'aria-label': `${K_.moins} : ${x.nom}`, disabled: x.semaines <= 1, on: { click: () => { lignes[i].semaines--; dessiner(); } } }, '−'),
          h('b.nb-sem', String(x.semaines)),
          h('button.btn.petit-btn', { 'aria-label': `${K_.plus} : ${x.nom}`, on: { click: () => { lignes[i].semaines++; dessiner(); } } }, '+'),
          lignes.length > 1 && h('button.btn.petit-btn', { 'aria-label': `${K_.retirerLigne} : ${x.nom}`, on: { click: () => { lignes.splice(i, 1); dessiner(); } } }, '×')))),
        h('button.btn.tonal', { on: { click: () => panneau(K_.ajouterLigne, fermer => [h('div.lignes', ...(/** @type {const} */ (['base', 'construction', 'realisation', 'decharge', 'respiration'])).map(p => h('button.ligne', { on: { click: () => {
          lignes.splice(Math.max(0, lignes.length - 1), 0, { vers: lignes.at(-1)?.vers, nom: noms[p], phase: p, semaines: p === 'respiration' || p === 'decharge' ? 1 : 2 }); fermer(); dessiner(); } } }, h('span.lib', noms[p]), h('span.val', '+'))))]) } }, K_.ajouterLigne)),
      propose.proches.length > 0 ? h('section.rappel', { 'data-nom': 'trop-proches' }, ...propose.proches.map(([a, b, n]) => h('span', T.rendezvous.proches(nomRdv(a), nomRdv(b), n)))) : '',
      conseils.length > 0 ? h('section.rappel', { 'data-nom': 'conseil-saison' }, h('b', K_.conseil),
        ...conseils.map(c => h('span', c.code === 'objectif' ? K_.conseilObjectif(titreDe(c.objectif), jourMois(Number(lire(c.objectif, 'echeance', 0))), c.semaine, noms[/** @type {'base'} */ (c.phase)] ?? c.phase) : c.code === 'depasse' ? K_.conseilDepasse(c.n) : K_.conseilManque(c.n))),
        h('span.petit', K_.conseilFin)) : '',
      h('p.petit', { style: 'margin:0' }, K_.creerAide));
  };
  dessiner();

  const creer = async () => {
    const poses = K.poserSaison(lignes, depart);
    await ensemble(async () => {
      for (const [i, x] of poses.entries()) {
        const vers = String(lignes[i].vers ?? cible.id), el = coffre.trouver(vers), sert = el?.type === 'objectif' ? [el.id] : el ? /** @type {string[]} */ (lire(el, 'objectifs', [])) : [];
        await ajouter('cycle', { nom: K_.nomCycle(x.nom, nomRdv(vers)), source: 'moi', coach: '', texteCoach: '', depart: 'zero', debut: x.debut, semaines: x.semaines,
          phases: Array(x.semaines).fill(x.phase), jours: {}, objectif: '', objectifs: sert, filRouge: '', seances: {}, exceptions: {}, feux: [], termine: 0, aConstruire: true, bilan: '' });
      }
    });
    message(K_.cyclesCrees(poses.length));
    retour();
  };
  tete(zone, h('div.bas', h('button.btn', { on: { click: retour } }, K_.annuler), h('button.btn.principal', { 'data-nom': 'creer-cycles', on: { click: creer } }, K_.creerCycles)));
}
