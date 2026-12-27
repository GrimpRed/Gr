// Carnet (D16, Q260 à Q262 ; 1.7, R48, toile page 33, Y7 à Y9 et Y35) : ce qui a été fait et vécu. Deux pages.
// Journal : la semaine en haut, qui se déplie sur 5, la plus récente d'abord ; seulement le passé. Dessous, un en-tête par jour
// (nuit et forme en petit) puis ses entrées : séances, compétitions, tests, douleurs, épisodes, journal de vie, moments forts.
// Un jour touché se lit seul ; touché encore, tout revient. Bilans (memoire.js) : par saison, ou toute la carrière.
// Moments forts : repérés par l'app (un toucher sur ★ les retire) ou marqués par l'athlète (Q262, Q381).

import { h, panneau, picto, PICTOS } from './dom.js';
import { T } from '../textes.js';
import * as coffre from '../stockage/coffre.js';
import { monCarnet } from '../session.js';
import { lire } from '../noyau/modele.js';
import { duree, hm, lundi, JOUR, resume } from '../noyau/calculs.js';
import { passagesDe } from './seance.js';
import { seancePassee, nouvelleSeancePassee } from './journal.js';
import { zoneCote, signesDuJour, cleDuJour, jourDe, FORME, panneauNuit, panneauForme } from './monjour.js';
import { ICO, barrePages } from './tuiles.js';
import { barreFiltres, rienQue } from './filtres.js';
import { mesuresDe } from './tests.js';
import { ecranCapacites } from './capacites.js';
import { editeurEpisode, ficheEpisode } from './sante.js';
import { activiteDe, lettreAct, mesEpisodes, nomAct, pointsJour } from './plancommun.js';
import { detailsSeance } from '../noyau/activites.js';
import { ecrire } from '../noyau/capacites.js';
import { detailCompetition, ecranTours, nomCompetition, panneauCompetition } from './competition.js';
import { ecranChercher, editeurEntree, estRetire, lettreEntree, ligneEntree, ligneMoment, memoire, panneauRetires, pageBilans, vueMemoire } from './memoire.js';
import { SORTES_ENTREE } from '../noyau/memoire.js';
import { affiche, classeAct, mesEntrees, mesSeances, nomCycle, touteLaCarriere } from './plancommun.js';
import { phaseDeLaSemaine, titreCal } from './plan.js';
import { minuit, plusJours } from '../noyau/plan.js';

/** @typedef {import('../noyau/modele.js').Element} Element */
/** @typedef {'tout'|'etoile'|'seances'|'corps'|'tests'|'vie'} Filtre */

const C = T.carnet;
/** @type {Filtre[]} */
const FILTRES_CARNET = ['tout', 'etoile', 'seances', 'corps', 'tests', 'vie'];
/** La page, la semaine la plus récente affichée (décalage depuis celle-ci), le jour choisi et le filtre, gardés tant que l'app tourne. */
const N_SEMAINES = 5;
const vue = { page: /** @type {'journal'|'bilans'} */ ('journal'), decalage: 0, ouvert: false, jour: 0, filtre: /** @type {Filtre} */ ('tout') };

/** @param {number} t @param {Intl.DateTimeFormatOptions} o */
const date = (t, o) => new Date(t).toLocaleDateString('fr-BE', o);

/**
 * @param {HTMLElement} racine
 * @param {{revenir: () => void, ouvrirSeance: (id: string) => void}} nav
 * @returns {HTMLElement[]}
 */
export function ongletCarnet(racine, nav) {
  const maintenant = Date.now(), n = vue.ouvert ? N_SEMAINES : 1;
  // au milieu de la semaine, puis son lundi : un changement d'heure ne décale rien
  const recente = lundi(lundi(maintenant) + (vue.decalage * 7 + 3) * JOUR), l0 = plusJours(recente, -7 * (n - 1)), l1 = plusJours(recente, 7);
  if (vue.jour && (vue.jour < l0 || vue.jour >= l1)) vue.jour = 0;
  const debut = vue.jour || l0, fin = vue.jour ? plusJours(vue.jour, 1) : l1;
  const X = T.memoire;
  const ajouter = () => panneau(C.ajouter, fermer => {
    const ligneAjout = (/** @type {Node} */ ico, /** @type {string} */ lib, /** @type {string} */ sous, /** @type {() => void} */ f, /** @type {string} */ nom) => h('button.ligne', { 'data-nom': nom, on: { click: () => { fermer(); f(); } } }, ico, h('span.lib', lib, h('span.petit', sous)), h('span.val', '›'));
    return [h('div.lignes',
      ligneAjout(h('span.lettre-act.bloc', picto(PICTOS.lancer, { taille: 15, plein: true, trait: 1.5 })), C.seancePassee, C.seancePasseeAide, () => nouvelleSeancePassee(racine, nav.revenir), 'ajout-seance'),
      ligneAjout(h('span.lettre-act.jour', picto(PICTOS.lune, { taille: 15, trait: 2.2 })), C.unJour, C.unJourAide, () => choisirJour(nav.revenir), 'ajout-jour'),
      affiche('competition') && ligneAjout(h('span.lettre-act.competition', '◆'), T.competition.titre, T.competition.apresCoupAide, () => panneauCompetition('apres', {}, s => ecranTours(racine, s.id, () => seancePassee(racine, s.id, nav.revenir))), 'ajout-competition'),
      ...(affiche('journal') ? SORTES_ENTREE : []).map(s => ligneAjout(lettreEntree(s), X.sortes[s], X.sortesAide[s], () => editeurEntree(racine, s, nav.revenir), `ajout-${s}`)),
      ligneAjout(h('span.lettre-act.douleur', '+'), T.sante.ouvrirEpisode, C.episodeAide, () => editeurEpisode(racine, nav.revenir), 'ajout-episode')),
      h('span.petit', C.ajouterAide)];
  });
  const pages = /** @type {Array<[string, string]>} */ (Object.entries(C.pages));
  const tete = () => h('header.entete.avec-barre',
    h('button.icone', { 'aria-label': X.chercher, 'data-nom': 'chercher', on: { click: () => ecranChercher(racine, nav.revenir) } }, picto(PICTOS.loupe, { taille: 20, trait: 2.4 })),
    h('div.titres', h('h1.grand', C.titre)), h('button.icone', { 'aria-label': C.ajouter, 'data-nom': 'ajouter-carnet', on: { click: ajouter } }, '+'),
    barrePages(C.pagesTitre, 'vues-carnet', pages, vue.page, k => { vue.page = /** @type {'journal'} */ (k); Object.assign(vueMemoire, { saison: 0, mois: '', tous: false }); nav.revenir(); }));
  if (vue.page === 'bilans') return [tete(), h('div.contenu', { 'data-page': 'bilans' }, ...pageBilans(racine, {
    revenir: nav.revenir,
    versSemaine: l => { Object.assign(vue, { page: 'journal', ouvert: false, jour: 0, decalage: Math.round((l - lundi(maintenant)) / (7 * JOUR)) }); nav.revenir(); }
  }).filter(x => x instanceof Node))];
  // Q246 : une semaine d'une autre année se déchiffre à la demande
  const annees = [...new Set([new Date(l0).getFullYear(), new Date(l1 - 1).getFullYear()])];
  if (annees.some(a => !coffre.anneeOuverte(a))) {
    const attente = h('p.aide', { role: 'status' }, T.attente);
    Promise.all(annees.map(a => coffre.ouvrirAnnee(a))).then(() => { if (attente.isConnected) nav.revenir(); }).catch(() => {});   // 1.7.2 (AC23)
    return [tete(), h('div.contenu', attente)];
  }
  // les moments repérés par l'app regardent toute la carrière : ils arrivent dès que toutes les années sont ouvertes
  touteLaCarriere('.ecran[data-onglet="carnet"]', nav.revenir);
  const mem = coffre.estToutOuvert() ? memoire() : null;
  const moments = (mem?.moments ?? []).filter(m => m.app && m.sorte !== 'competition' && m.t >= debut && m.t < fin);
  const dans = (/** @type {number} */ t) => t >= debut && t < fin;
  const seances = coffre.liste('seance').filter(s => s.carnet === monCarnet() && dans(Number(lire(s, 'debut', 0))));
  const douleurs = coffre.liste('douleur').filter(d => d.carnet === monCarnet() && dans(Number(lire(d, 'heure', 0))));
  const ouvrir = (/** @type {Element} */ s) => () => seancePassee(racine, s.id, nav.revenir);

  /** @param {Element} s */
  const entreeSeance = (s) => {
    const act = String(lire(s, 'activite', 'bloc'));
    const comp = act === 'competition';
    const salle = coffre.trouver(String(lire(s, 'salle', '')));
    const r = resume(s, passagesDe(s.id), coffre.trouver);
    const titre = comp ? `${T.competition.titre} · ${nomCompetition(s)}` : [nomAct(act), salle ? String(lire(salle, 'nom', '')) : '', lire(s, 'fin', 0) ? hm(duree(s)) : C.enCours].filter(Boolean).join(' · ');
    const details = [comp ? detailCompetition(s) : '', lire(s, 'falaise', false) ? T.falaise.falaise.toLowerCase() : '', (act === 'bloc' || act === 'voie') && r.passages ? C.essais(r.passages, r.ok) : '', r.meilleure ? C.meilleure(r.meilleure.eq) : '',
      act === 'tests' ? C.nValeurs(mesuresDe(s.id).length) : '', ...detailsSeance(s, activiteDe(act)), lire(s, 'effort', 0) ? C.effort(Number(lire(s, 'effort', 0))) : ''].filter(Boolean).join(' · ');
    const etoile = comp ? Boolean(lire(s, 'fin', 0)) && !estRetire(`competition:${s.id}`) : Boolean(lire(s, 'etoile', false));
    return h('button.entree-fil', { class: etoile ? 'forte' : '', on: { click: ouvrir(s) } },
      lettreAct(act),
      h('span.corps-fil', h('b', titre), details && h('span.petit', details),
        lire(s, 'fin', 0) && !lire(s, 'bilanFait', false) && h('span.petit.a-completer', C.bilanACompleter),
        lire(s, 'appris', '') && h('span.citation', `« ${String(lire(s, 'appris', ''))} »`)),
      etoile && h('span.etoile', { 'aria-label': C.momentFort }, '★'),
      h('span.fleche', '›'));
  };
  /** @param {Element} d */
  const entreeDouleur = (d) => h('div.entree-fil.douleur',
    h('span.lettre-act.douleur', picto(ICO.eclair, { taille: 15, plein: true, trait: 1.2 })),
    h('span.corps-fil', h('b', C.douleur(zoneCote(d), Number(lire(d, 'intensite', 0)))),
      h('span.petit', lire(d, 'suiviDe', '') ? C.encoreMal : lire(d, 'passee', false) ? C.passee : C.horsSeance)));

  const mesures = coffre.liste('mesure').filter(m => m.carnet === monCarnet() && !lire(m, 'seance', '') && dans(Number(lire(m, 'date', 0))));
  const memeJour = (/** @type {number} */ t, /** @type {number} */ d0) => cleDuJour(t) === cleDuJour(d0);
  /** @type {Array<{t: number, titre: string, quoi: string, id: string}>} */
  const evenements = mesEpisodes().flatMap(e => { const de = (/** @type {number} */ t, /** @type {string} */ quoi) => ({ t, titre: String(lire(e, 'titre', '')), quoi, id: e.id });
    return [de(Number(lire(e, 'debut', 0)), T.sante.debut), ...(/** @type {Array<{date: number, sorte: 'avis'}>} */ (lire(e, 'lignes', []))).map(l => de(l.date, T.sante.sortes[l.sorte] ?? '')), de(Number(lire(e, 'fin', 0)), T.sante.fin)]; }).filter(e => dans(e.t));
  /** @param {typeof evenements[number]} e */
  const entreeEpisode = (e) => h('button.entree-fil', { on: { click: () => ficheEpisode(racine, e.id, nav.revenir) } }, h('span.lettre-act.douleur', '+'), h('span.corps-fil', h('b', C.episode(T.sante.episode, e.titre)), h('span.petit', e.quoi)), h('span.fleche', '›'));
  /** @param {Element[]} ms */
  const entreeMesures = (ms) => h('button.entree-fil', { on: { click: () => ecranCapacites(racine, nav.revenir, nav.ouvrirSeance) } }, h('span.lettre-act.tests', 'T'), h('span.corps-fil', h('b', C.nValeurs(ms.length)), h('span.petit', ms.map(m => `${lire(m, 'test', '')} ${ecrire(Number(lire(m, 'valeur', 0)), String(lire(m, 'unite', '')))}`).join(' · '))), h('span.fleche', '›'));

  const vie = mesEntrees().filter(e => dans(Number(lire(e, 'date', 0))));
  const minuitDe = (/** @type {number} */ i) => { const d = new Date(debut); d.setDate(d.getDate() + i); return d.getTime(); };
  const jours = Array.from({ length: 7 }, (_, i) => minuitDe(6 - i)).filter(d0 => d0 <= maintenant);
  if (vue.filtre === 'vie' && !affiche('journal')) vue.filtre = 'tout';
  /** @type {Record<Filtre, number>} */
  const combien = { tout: 0, etoile: 0, seances: 0, corps: 0, tests: 0, vie: 0 };
  const blocs = jours.map(d0 => {
    const cle = cleDuJour(d0), d1 = plusJours(d0, 1);   // 1.7.1 (AC4) : un jour peut durer 23 ou 25 h
    const dsJour = douleurs.filter(d => { const t = Number(lire(d, 'heure', 0)); return t >= d0 && t < d1; });
    const tousSs = seances.filter(s => { const t = Number(lire(s, 'debut', 0)); return t >= d0 && t < d1; }).sort((a, b) => Number(lire(b, 'debut', 0)) - Number(lire(a, 'debut', 0)));
    /** Ce qu'un filtre garde de ce jour. @param {Filtre} f */
    const garde = (f) => {
      let ss = tousSs, ds = dsJour.filter(d => !lire(d, 'seance', ''));
      if (f === 'etoile') { ss = ss.filter(s => String(lire(s, 'activite', '')) === 'competition' ? Boolean(lire(s, 'fin', 0)) && !estRetire(`competition:${s.id}`) : lire(s, 'etoile', false)); ds = []; }
      if (f === 'vie') { ss = []; ds = []; }
      if (f === 'seances') ds = [];
      if (f === 'corps' || f === 'tests') ss = ss.filter(s => f === 'tests' && String(lire(s, 'activite', '')) === 'tests');
      if (f === 'tests') ds = [];
      // 1.1 : valeurs de tests notées hors d'une journée tests, et étapes des épisodes de blessure
      const ms = ['tout', 'tests'].includes(f) ? mesures.filter(m => memeJour(Number(lire(m, 'date', 0)), d0)) : [];
      const es = ['tout', 'corps'].includes(f) ? evenements.filter(e => memeJour(e.t, d0)) : [];
      // 1.3 : le journal de vie et les moments forts repérés par l'app
      const vs = ['tout', 'vie', 'etoile'].includes(f) ? vie.filter(e => memeJour(Number(lire(e, 'date', 0)), d0) && (f !== 'etoile' || lire(e, 'etoile', false))) : [];
      const fs = ['tout', 'etoile'].includes(f) ? moments.filter(m => memeJour(m.t, d0)) : [];
      return { ss, ds, ms, es, vs, fs };
    };
    // 1.5.3 : combien de lignes chaque filtre montre (les valeurs de tests d'un jour font une ligne)
    for (const f of FILTRES_CARNET) { const g = garde(f); if (f === 'tout' && !g.ss.length && !g.ms.length && !g.es.length && !g.vs.length && !g.fs.length) continue; combien[f] += g.ss.length + g.ds.length + (g.ms.length ? 1 : 0) + g.es.length + g.vs.length + g.fs.length; }
    const { ss, ds, ms, es, vs, fs } = garde(vue.filtre);
    const j = jourDe(cle);
    const aJour = !!j && (Number(lire(j, 'nuit', 0)) > 0 || Number(lire(j, 'forme', 0)) > 0);
    // 1.5.1 (Red) : un jour sans séance ni entrée n'apparaît pas ; sa nuit, sa forme et ses douleurs se lisent avec « Corps »
    const vide = !ss.length && !ds.length && !ms.length && !es.length && !vs.length && !fs.length;
    if (vue.filtre === 'tout' && !ss.length && !ms.length && !es.length && !vs.length && !fs.length) return null;
    if (vide && !(vue.filtre === 'corps' && (aJour || dsJour.length))) return null;
    const aujourdhui = cleDuJour(maintenant) === cle;
    return h('section.jour-fil', { 'data-jour': cle },
      h('button.tete-jour', { 'aria-label': C.monJourDe(date(d0, { weekday: 'long', day: 'numeric' })), on: { click: () => panneauJour(cle, nav.revenir) } },
        h('b', date(d0, { weekday: 'long', day: 'numeric', ...(vue.ouvert || vue.decalage ? { month: 'long' } : {}) }), aujourdhui ? ` · ${C.aujourdhui}` : ''),
        signesDuJour(cle, dsJour) ?? h('span.petit', C.noter)),
      vide ? h('span.petit.rien-fil', C.rien) : null,
      ...ss.map(entreeSeance), ...fs.map(m => ligneMoment(racine, m, nav.revenir, nav.ouvrirSeance)), ...vs.map(e => ligneEntree(racine, e, nav.revenir)), ...ds.map(entreeDouleur), ...es.map(entreeEpisode), ms.length ? entreeMesures(ms) : null);
  }).filter(x => x instanceof Node);

  const noms = { tout: C.tout, etoile: `★ ${C.momentsForts}`, seances: C.seances, corps: C.corps, tests: C.tests, vie: C.vie };
  const filtrer = (/** @type {string} */ k) => { vue.filtre = /** @type {Filtre} */ (k); nav.revenir(); };
  const choix = (/** @type {Filtre} */ k) => ({ k, lib: noms[k], n: combien[k] });
  return [
    tete(),
    h('div.contenu',
      calendrier(l0, l1, n, nav.revenir),
      barreFiltres({ aria: C.filtrer, visibles: [choix('tout'), choix('seances')], plus: FILTRES_CARNET.filter(k => !['tout', 'seances'].includes(k) && (k !== 'vie' || affiche('journal'))).map(choix), choisi: vue.filtre, choisir: filtrer }),
      vue.filtre !== 'tout' && rienQue(noms[vue.filtre], combien.tout - combien[vue.filtre], () => filtrer('tout')),
      ...(blocs.length ? blocs : vue.jour ? [h('section.carte.jour-vide-carnet', { 'data-nom': 'jour-vide' }, h('b', majuscule(date(vue.jour, { weekday: 'long', day: 'numeric', month: 'long' }))), h('span', C.rienCeJour))]
        : [h('div.vide', picto(PICTOS.carnet, { taille: 28 }), h('strong', C.videTitre), h('span', vue.filtre === 'etoile' ? C.videEtoiles : C.vide))]),
      vue.filtre === 'etoile' && mem && mem.otes.length > 0 && h('button.btn.petit-btn', { 'data-nom': 'retires', style: 'align-self:center', on: { click: () => panneauRetires(nav.revenir) } }, X.retires(mem.otes.length)),
      h('button.btn', { 'data-nom': 'plus-passee', on: { click: () => vue.jour ? ajouter() : nouvelleSeancePassee(racine, nav.revenir) } }, vue.jour ? C.ajouterCeJour : C.ajouterPassee))
  ];
}

const majuscule = (/** @type {string} */ t) => t.slice(0, 1).toUpperCase() + t.slice(1);
/** La semaine la plus récente en haut ; « Voir 5 semaines » déplie vers le passé. @param {number} l0 @param {number} l1 @param {number} n @param {() => void} ici */
function calendrier(l0, l1, n, ici) {
  const auj = minuit(Date.now()), l = mesSeances().filter(s => { const t = Number(lire(s, 'debut', 0)); return t >= l0 && t < l1; });
  const jour = (/** @type {number} */ jt) => {
    const f = l.filter(s => minuit(Number(lire(s, 'debut', 0))) === jt), pts = f.map(s => `${classeAct(String(lire(s, 'activite', '')))} fait`);
    return h('button.jour-mois', { class: [jt === auj ? 'aujourdhui' : '', jt === vue.jour ? 'choisi' : ''].filter(Boolean).join(' '), 'data-jour': cleDuJour(jt), disabled: jt > auj, 'aria-pressed': String(jt === vue.jour), 'aria-label': [date(jt, { weekday: 'long', day: 'numeric', month: 'long' }), f.length ? T.plan.nFaitesCourt(f.length) : ''].filter(Boolean).join(', '), on: { click: () => { vue.jour = vue.jour === jt ? 0 : jt; ici(); } } },
      h('b', String(new Date(jt).getDate())), pointsJour(pts));
  };
  const aller = (/** @type {number} */ d) => () => { vue.decalage = Math.min(0, vue.decalage + d * n); vue.jour = 0; ici(); };
  return h('section.carte.cal-mois', { 'data-nom': 'calendrier-carnet', class: vue.ouvert ? 'ouvert' : '' },
    h('div.tete-mois', h('button.fleche-nav', { 'aria-label': C.semainePrecedente, on: { click: aller(-1) } }, '‹'), h('b', titreCal(l0, plusJours(l1, -1))), h('button.fleche-nav', { 'aria-label': C.semaineSuivante, disabled: vue.decalage >= 0, on: { click: aller(1) } }, '›')),
    h('div.ligne-cal.entete-cal', { 'aria-hidden': 'true' }, h('span'), ...['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(x => h('span', x))),
    ...Array.from({ length: n }, (_, k) => { const x = plusJours(l1, -7 * (k + 1)), ph = phaseDeLaSemaine(x); return h('div.ligne-cal', h('span.num-semaine', ph && h('span.num-phase', { class: ph.phase, 'aria-label': `${nomCycle(ph.cycle)}, S${ph.k + 1}` }, `S${ph.k + 1}`)), ...Array.from({ length: 7 }, (_y, i) => jour(plusJours(x, i)))); }),
    h('div.pied-cal', vue.decalage < 0 && h('button.btn-texte', { 'data-nom': 'cette-semaine', on: { click: () => { Object.assign(vue, { decalage: 0, jour: 0 }); ici(); } } }, C.cetteSemaine),
      h('button.btn-texte', { 'data-nom': 'deplier-carnet', 'aria-expanded': String(vue.ouvert), on: { click: () => { vue.ouvert = !vue.ouvert; ici(); } } }, vue.ouvert ? T.plan.uneSemaine : T.plan.voirN(N_SEMAINES), picto(PICTOS.chevron, { taille: 16, trait: 2.6, classe: vue.ouvert ? 'retourne' : '' }))));
}

/** 1.5.1 : un jour vide n'a plus de ligne ; on choisit la date pour noter sa nuit ou sa forme. @param {() => void} apres */
function choisirJour(apres) {
  const hier = new Date(); hier.setDate(hier.getDate() - 1);
  panneau(C.unJour, fermer => { const d = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'date', value: cleDuJour(hier.getTime()), max: cleDuJour() }));
    return [h('label.champ', C.quelJour, d), h('button.btn.principal', { on: { click: () => { if (!d.value) return; fermer(); panneauJour(d.value, apres); } } }, C.ouvrirJour)]; });
}

/** Mon jour d'un jour passé : nuit et forme se notent aussi après coup. @param {string} cle @param {() => void} apres */
function panneauJour(cle, apres) {
  const j = jourDe(cle);
  const nuit = j ? Number(lire(j, 'nuit', 0)) : 0;
  const forme = j ? Number(lire(j, 'forme', 0)) : 0;
  panneau(T.jour.titreDu(new Date(cle + 'T12:00').toLocaleDateString('fr-BE', { weekday: 'long', day: 'numeric', month: 'short' })), fermer => [h('div.lignes',
    h('button.ligne', { on: { click: () => { fermer(); panneauNuit(cle, apres); } } }, picto(PICTOS.lune, { taille: 20 }), h('span.lib', T.jour.nuit, h('span.petit', nuit ? T.jour.nuitNotee(nuit, j ? Number(lire(j, 'heures', 0)) : 0) : T.jour.pasNotee)), h('span.val', '›')),
    h('button.ligne', { on: { click: () => { fermer(); panneauForme(cle, apres); } } }, forme ? h('span.pastille-forme', { style: `background:${FORME[forme - 1].fond}` }) : picto(PICTOS.moi, { taille: 20 }),
      h('span.lib', T.jour.forme, h('span.petit', forme ? T.jour.formes[/** @type {'1'} */ (String(forme))] : T.jour.pasNotee)), h('span.val', '›')))]);
}
