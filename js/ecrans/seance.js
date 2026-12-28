// ▶ La séance (Gᴿ 0.1, page 21 de la toile) : la saisie de l'ancienne GrimpRed est
// reprise telle quelle (Q255), sauf le chrono (Q258), refait en 1.5.1 (page 30) :
// la durée de la séance en haut, seule et grande ; le repos automatique en une ligne
// en bas, seulement quand il court ; ⏸ pause, ⏲ minuteur. Noter au pouce (panneau en
// bas, grille qui ne bouge pas, 5 tuiles par ligne), fil de séance avec ↶, blocs rangés
// et repliables (R22), « + bloc », « + cote sans bloc », ressenti 5 s après ✓, douleur,
// « En gros », fin de séance → bilan. Jamais de message après un passage.

import { ANGLES, angleDe, estPan } from '../noyau/pan.js';
import { choixZone } from './zones.js';
import { ecrirePhrase, methodeEnSeance, rangeeMouvements } from './projet.js';
import { totalDe } from '../noyau/projet.js';
import { ligneForce } from './charges.js';
import { ICO } from './tuiles.js';
import { barreFiltres, rienQue } from './filtres.js';
import { h, afficher, fermerRond, picto, PICTOS, panneau, message } from './dom.js';
import { T } from '../textes.js';
import * as coffre from '../stockage/coffre.js';
import { ajouter, changer, ensemble, monCarnet, supprimer } from '../session.js';
import { lire } from '../noyau/modele.js';
import { avecSeance } from '../noyau/retirer.js';
import { duree, chrono, finDe, hm, niveauConsolide } from '../noyau/calculs.js';
import { regleDe } from '../noyau/stats.js';
import { COMMUNE, teinte, priseConfondue } from '../noyau/echelles.js';
import { grouper as grouperBlocs } from '../noyau/rangement.js';
import { tuile, nomDuBloc, court } from './tuile.js';
import { rangee } from './lumieres.js';
import { panneauEnGros } from './engros.js';
import { roue, nombres } from './roue.js';
import { disciplinesDe, echelleDe, blocsDe, secteursDe, panneauBloc, classeSalle } from './salles.js';
import { vibrer } from '../adaptateurs/vibrer.js';
import { garderEveille } from '../adaptateurs/eveil.js';
import { preparerSon, bip, sonVoulu } from '../adaptateurs/son.js';
import { boutonsForme, cleDuJour, formeDu, noterJour } from './monjour.js';
import { statut, etapesDe, prevuesEntre, minuit, plusJours } from '../noyau/plan.js';
import { activiteDe, activitesProposees, affiche, classeAct, date, initialeAct, lettreAct, mesReussites, nomAct, titrePrevue } from './plancommun.js';
import { carteDoigts } from './doigts.js';
import { arreterComptes, lignesAuProgramme } from './programmeseance.js';
import { ecranMinuteur, ticMinuteur } from './minuteur.js';
import { ecranTests, nouvelleJourneeTests } from './tests.js';
import { commencerPrevue, ecranCompetition, panneauCompetition } from './competition.js';
import { boutonFiche, choisirExercice } from './bibliotheque.js';
import { ecranSeanceFalaise, mesSites, nouveauSite } from './falaise.js';

/** @typedef {import('../noyau/modele.js').Element} Element */
/** @typedef {string} Activite la clé d'une activité, de base ou à soi */
/** @typedef {import('../noyau/rangement.js').Rangement} Rangement */

const X = T.seance;

/** @type {number|undefined} */
let minuterie;

/** Repos par défaut d'une activité, en minutes (Q148 : Bloc 3, Voie 5, Prépa 1, Course 2 ; réglable). @param {string} act */
export function reposParDefaut(act) { return Number(localStorage.getItem('gr-repos-' + act)) || ({ bloc: 3, voie: 5, maison: 1, course: 2, competition: 5 })[act] || 3; }
/** @param {string} act @param {number} n */
export function fixerRepos(act, n) { localStorage.setItem('gr-repos-' + act, String(n)); }
/** Q258 : le repos part seul après chaque passage noté (réglable, oui par défaut). */
/** 1.7.2 (AC20) : moulinette, tête ou auto, pour une voie de salle. @param {string} choix @param {(k: string) => void} f @param {boolean} [dehors] */
export const choixAssurage = (choix, f, dehors = false) => h('div', { style: 'display:flex;flex-direction:column;gap:6px', 'data-nom': 'assurage' }, h('span.etiquette', T.seance.assurage),
  h('div.segments', { role: 'group', 'aria-label': T.seance.assurage }, ...Object.entries(T.seance.assurages).filter(([k]) => !dehors || k !== 'auto').map(([k, lib]) => h('button', { 'aria-pressed': String(choix === k), on: { click: () => f(k) } }, lib))));
export const reposAuto = () => localStorage.getItem('gr-repos-auto') !== 'non';
/** @param {boolean} oui */
export const fixerReposAuto = (oui) => localStorage.setItem('gr-repos-auto', oui ? 'oui' : 'non');
/** Rangement des blocs en séance (R22), retenu sur le téléphone. */
const rangementVoulu = () => /** @type {Rangement} */ (localStorage.getItem('gr-rangement') || 'secteur');

/**
 * ▶ Départ (S1) : la séance prévue en premier (0.2 : « Quelle séance ? », prévue ou libre), puis
 * l'activité, le lieu (le dernier utilisé pour l'activité, R20), la forme de Mon jour (demandée
 * si elle manque), le repos par défaut.
 * @param {(seance: Element) => void} fini
 * @param {Element} [prevueChoisie] une séance prévue (carte du jour, fiche) : proposée d'office
 */
export function demarrerSeance(fini, prevueChoisie) {
  const profil = coffre.liste('profil').find(p => p.carnet === monCarnet());
  /** 1.2 : le lieu d'une séance de grimpe est une salle ou un site de falaise. */
  let salles = [...coffre.liste('salle'), ...(affiche('falaise') ? mesSites() : [])];
  const discipline = String(profil ? lire(profil, 'discipline', 'bloc') : 'bloc');
  const auj = minuit(Date.now());
  const toutes = coffre.liste('seance').filter(s => s.carnet === monCarnet());
  // les séances prévues aujourd'hui, pas encore faites (et celle qu'on a touchée, d'un autre jour)
  const prevues = prevuesEntre(coffre.liste('prevue').filter(p => p.carnet === monCarnet()), auj, plusJours(auj, 1)).filter(p => statut(p, toutes) === 'aujourdhui');
  // 1.5 : une séance prévue dans un site reste possible, falaise éteinte
  for (const p of [...prevues, ...(prevueChoisie ? [prevueChoisie] : [])]) { const l = coffre.trouver(String(lire(p, 'salle', ''))); if (l?.type === 'site' && !lire(l, 'supprime', false) && !salles.includes(l)) salles = [...salles, l]; }
  if (prevueChoisie && !prevues.some(p => p.id === prevueChoisie.id)) prevues.unshift(prevueChoisie);
  // 1.4.1 : une activité masquée n'est jamais proposée d'office
  const visibles = activitesProposees().map(a => a.cle), voulue = discipline === 'voie' ? 'voie' : 'bloc', premiere = visibles.includes(voulue) ? voulue : visibles[0] ?? 'bloc';
  /** @type {{activite: Activite, salle: string, assurage: string, forme: number, prevue: string, douleur: string}} */
  const etat = { activite: premiere, salle: '', assurage: '', forme: formeDu(), prevue: prevueChoisie?.id ?? prevues[0]?.id ?? '', douleur: '' };
  const formeDepart = etat.forme;
  const mesSeances = coffre.liste('seance').filter(s => s.carnet === monCarnet());
  const salleDe = (/** @type {Activite} */ a, dehors = false) => {
    const derniere = mesSeances.filter(s => String(lire(s, 'activite', '')) === a && lire(s, 'salle', '') && Boolean(lire(s, 'falaise', false)) === dehors)
      .sort((x, y) => Number(lire(y, 'debut', 0)) - Number(lire(x, 'debut', 0)))[0];
    const id = derniere ? String(lire(derniere, 'salle', '')) : '';
    return salles.some(s => s.id === id) ? id : dehors ? salles.find(s => s.type === 'site')?.id ?? '' : '';
  };
  // la dernière activité faite, sinon la discipline du profil
  const derniereAct = mesSeances.sort((a, b) => Number(lire(b, 'debut', 0)) - Number(lire(a, 'debut', 0)))[0];
  if (derniereAct && visibles.includes(String(lire(derniereAct, 'activite', '')))) etat.activite = /** @type {Activite} */ (String(lire(derniereAct, 'activite', etat.activite)));
  etat.salle = salleDe(etat.activite);
  /** Choisir la séance prévue (ou « libre ») : l'activité et la salle viennent du plan. @param {string} id */
  const suivre = (id) => {
    etat.prevue = id;
    const p = prevues.find(x => x.id === id);
    if (!p) return;
    etat.activite = /** @type {Activite} */ (String(lire(p, 'activite', etat.activite)));
    const sp = String(lire(p, 'salle', ''));
    etat.salle = salles.some(x => x.id === sp) ? sp : salleDe(etat.activite);
  };
  suivre(etat.prevue);
  const derniere = mesSeances.filter(s => lire(s, 'prochaineFois', '')).sort((a, b) => Number(lire(b, 'debut', 0)) - Number(lire(a, 'debut', 0)))[0];
  let fermerDepart = () => {};
  const noterForme = async () => { if (etat.forme && etat.forme !== formeDepart) await noterJour(cleDuJour(), { forme: etat.forme }); };
  const zone = h('div', { style: 'display:flex;flex-direction:column;gap:12px' });
  const changerLieu = (/** @type {string} */ id) => { etat.salle = id; etat.assurage = ''; dessiner(); };
  const plusSite = () => nouveauSite(s => { salles = [...salles, s]; changerLieu(s.id); });
  const dessiner = () => {
    const avecSalle = etat.activite === 'bloc' || etat.activite === 'voie';
    const sallesOk = salles.filter(s => s.type === 'site' || disciplinesDe(s).includes(/** @type {any} */ (etat.activite)));
    if (avecSalle && !sallesOk.some(s => s.id === etat.salle)) etat.salle = (sallesOk.find(s => s.type !== 'site') ?? sallesOk[0])?.id ?? '';
    const lieu = salles.find(s => s.id === etat.salle), dehors = avecSalle && lieu?.type === 'site';
    const assurages = Object.entries(X.assurages).filter(([k]) => !dehors || k !== 'auto');
    if (!assurages.some(([k]) => k === etat.assurage)) etat.assurage = dehors ? 'tete' : 'moulinette';
    const libre = (/** @type {() => void} */ f) => () => { etat.prevue = ''; f(); dessiner(); }, estGrimpe_ = etat.activite === 'bloc' || etat.activite === 'voie';
    const acces = dehors ? String(lire(/** @type {Element} */ (lieu), 'acces', '')) : '';
    const choisie = prevues.find(x => x.id === etat.prevue);
    zone.replaceChildren(...[
      // la séance prévue d'abord ; choisir autre chose dessous en fait une séance libre
      ...prevues.map(p => h('button.carte-prevue', { role: 'radio', 'aria-checked': String(etat.prevue === p.id), 'data-nom': 'depart-prevue', on: { click: () => { suivre(p.id); dessiner(); } } }, lettreAct(String(lire(p, 'activite', 'bloc'))),
        h('span.lib', h('b', titrePrevue(p)), h('span', [minuit(Number(lire(p, 'jour', 0))) === auj ? X.prevueAujourdhui : X.prevueLe(date(Number(lire(p, 'jour', 0)), { weekday: 'long', day: 'numeric' })), Number(lire(p, 'duree', 0)) ? T.dureeTexte(Number(lire(p, 'duree', 0))) : etapesDe(p).length ? T.cycle.nEtapes(etapesDe(p).length) : ''].filter(Boolean).join(' · '))), h('span.coche-prevue', { 'aria-hidden': 'true' }, etat.prevue === p.id ? '✓' : ''))),
      choisie && lire(choisie, 'consigne', '') && h('div.rappel', { style: 'padding:10px 12px' }, h('span', String(lire(choisie, 'consigne', '')))),
      casesActivite(visibles, etat.activite, dehors, {
        choisir: a => libre(() => { etat.activite = a; etat.salle = salleDe(a); })(),
        falaise: () => libre(() => { if (!estGrimpe_) etat.activite = 'voie'; etat.salle = salleDe(etat.activite, true); if (!etat.salle) plusSite(); })(),
        competition: () => { fermerDepart(); panneauCompetition('direct', {}, async s => { await noterForme(); fini(s); }); }
      }),
      dehors && h('div.segments', { role: 'group', 'aria-label': T.falaise.ou, 'data-nom': 'falaise-quoi' }, ...(/** @type {const} */ (['voie', 'bloc'])).map(k => h('button', { 'aria-pressed': String(etat.activite === k), on: { click: () => { etat.activite = k; dessiner(); } } }, k === 'voie' ? T.stats.voies : T.stats.blocs))),
      avecSalle && (sallesOk.length ? ligneSalle(sallesOk, etat.salle, changerLieu, plusSite) : h('div', { style: 'display:flex;flex-direction:column;gap:8px' }, h('p.aide', X.sansSalle), affiche('falaise') && h('button.btn.ajout.moyen', { on: { click: plusSite } }, T.falaise.plusSite))),
      acces && h('div.rappel', { style: 'padding:10px 12px;gap:2px' }, h('b', T.falaise.acces), h('span', { style: 'white-space:pre-line' }, acces)),
      etat.activite === 'voie' && choixAssurage(etat.assurage, k => { etat.assurage = k; dessiner(); }, dehors),
      // la forme de Mon jour, à noter ou à corriger d'un toucher (M10)
      h('div.section-depart', h('h2', X.maForme), boutonsForme(etat.forme, n => { etat.forme = n; dessiner(); })),
      // Y20 : facultatif ; sans réponse, le bilan la demande
      h('div.section-depart.douleur-depart', { 'data-nom': 'douleur-depart' }, h('span.rang', h('b', X.dejaDouleur), h('span.petit', X.sinonAuBilan)),
        h('div.boites', { role: 'group', 'aria-label': X.dejaDouleur }, ...(/** @type {Array<[string, string]>} */ ([['aucune', X.aucune], ['doigts', X.zones.doigts], ['coude', X.zones.coude], ['autre', X.zones.autre]])).map(([k, lib]) => h('button.boite', { 'aria-pressed': String(etat.douleur === k), on: { click: () => { etat.douleur = etat.douleur === k ? '' : k; dessiner(); } } }, lib))))
    ].filter(x => x instanceof Node));
  };
  dessiner();
  fermerDepart = panneau(X.nouvelle, fermer => [
    zone,
    derniere && h('div.rappel', { style: 'padding:10px 12px;gap:2px' }, h('b', X.pourAujourdhui), h('span', String(lire(derniere, 'prochaineFois', '')))),
    h('div.bas.bas-panneau', h('button.btn.principal', { on: { click: async () => {
      const avecSalle = etat.activite === 'bloc' || etat.activite === 'voie';
      await noterForme();
      preparerSon();
      const p = prevues.find(x => x.id === etat.prevue);
      if (/** @type {string} */ (etat.activite) === 'tests') { const s = await nouvelleJourneeTests(p); fermer(); fini(s); return; }
      if (p && String(lire(p, 'activite', '')) === 'competition') { const s = await commencerPrevue(p); fermer(); fini(s); return; }   // 1.3
      // la séance garde sa copie des étapes : journal et plan restent séparés
      const dehors = avecSalle && salles.find(x => x.id === etat.salle)?.type === 'site';
      const s = await ajouter('seance', { activite: etat.activite, salle: avecSalle ? etat.salle : '', ...(dehors ? { falaise: true } : {}), debut: Date.now(), pauses: [], assurage: etat.activite === 'voie' ? etat.assurage : '', bilanFait: false, ...(etat.douleur === 'aucune' ? { douleurDepart: 'aucune' } : {}),
        ...(p ? { prevue: p.id, etapes: etapesDe(p), etapesFaites: [], ...(/** @type {unknown[]} */ (lire(p, 'parties', [])).length ? { parties: lire(p, 'parties', []) } : {}) } : {}) });
      fermer(); fini(s);
      if (etat.douleur && etat.douleur !== 'aucune') panneauDouleur(s.id, undefined, undefined, etat.douleur);
    } } }, picto(PICTOS.lancer, { taille: 17, plein: true, trait: 1.5 }), X.commencer))
  ]);
}

/**
 * Les 8 cases du départ (Y20) : même forme partout ; « Autre » ouvre les activités de l'athlète, gris s'il n'en a pas.
 * @param {string[]} visibles @param {string} choisie @param {boolean} dehors @param {{choisir: (a: string) => void, falaise: () => void, competition: () => void}} o
 */
function casesActivite(visibles, choisie, dehors, o) {
  const base = ['bloc', 'voie', 'maison', 'course'], miennes = visibles.filter(a => !base.includes(a)), mienne = miennes.includes(choisie) ? choisie : '';
  const case_ = (/** @type {string} */ nom, /** @type {string} */ classe, /** @type {Node} */ signe, /** @type {string} */ lib, /** @type {boolean} */ oui, /** @type {() => void} */ f, eteinte = false) => h('button.case-depart', { class: classe, 'data-nom': `depart-${nom}`, 'aria-pressed': String(oui), disabled: eteinte, on: { click: f } }, signe, h('span', lib));
  const p = (/** @type {string} */ d) => picto(d, { taille: 20, trait: 2.2 });
  const autre = () => panneau(T.activites.titre, fermer => [h('div.lignes', ...miennes.map(a => h('button.ligne', { 'aria-pressed': String(a === choisie), on: { click: () => { fermer(); o.choisir(a); } } }, lettreAct(a), h('span.lib', nomAct(a)), h('span.val', a === choisie ? '✓' : '›'))))]);
  return h('div.cases-depart', { role: 'group', 'aria-label': X.activite, 'data-nom': 'activites' },
    ...base.filter(a => visibles.includes(a)).map(a => case_(a, a, p({ bloc: PICTOS.bloc, voie: PICTOS.hausse, maison: 'M4 9v6M7 6v12M17 6v12M20 9v6M7 12h10', course: PICTOS.minuteur }[/** @type {'bloc'} */ (a)]), nomAct(a), choisie === a && !dehors, () => o.choisir(a))),
    case_('tests', 'neutre', p('M6 5h12v16H6zM9 3h6v4H9zM9 14l2 2 4-4'), X.testsCourt, choisie === 'tests', () => o.choisir('tests')),
    affiche('competition') && case_('competition', 'neutre', p('M8 4h8v5a4 4 0 0 1-8 0zM8 6H4c0 3 2 4 4 4M16 6h4c0 3-2 4-4 4M12 13v5M8 20h8'), X.competCourt, false, o.competition),
    affiche('falaise') && case_('falaise', 'neutre', p(ICO.falaise), T.falaise.falaise, dehors, o.falaise),
    case_('autre', mienne ? classeAct(mienne) : 'autre', mienne ? h('b', { 'aria-hidden': 'true' }, initialeAct(mienne)) : p('M5 12h.01M12 12h.01M19 12h.01'), mienne ? nomAct(mienne) : X.autre, Boolean(mienne), autre, !miennes.length));
}
/** Un repos en minutes et secondes, sans liste fermée (1.5.1). @param {string} titre @param {number} m minutes @param {(m: number) => void} ok @param {string} [aide] */
export function roueRepos(titre, m, ok, aide) {
  const s = Math.round(m * 60);
  roue(titre, [{ valeurs: nombres(0, 30, 1, n => `${n} min`), choix: Math.floor(s / 60) }, { valeurs: nombres(0, 45, 15, n => `${String(n).padStart(2, '0')} s`), choix: Math.round(s % 60 / 15) * 15 % 60 }], ([a, b]) => ok(Math.max(15, Number(a) * 60 + Number(b)) / 60), { aide });
}

/**
 * Q69 : la salle en une ligne à sa couleur ; « Changer › » ouvre les salles en petites cartes.
 * 1.2 : les sites de falaise y sont aussi, en couleur de rocher ; « + Site de falaise » en crée un sur place.
 * @param {Element[]} salles @param {string} choisie @param {(id: string) => void} choisir @param {() => void} plusSite
 */
function ligneSalle(salles, choisie, choisir, plusSite) {
  const s = salles.find(x => x.id === choisie) ?? salles[0];
  const classe = (/** @type {Element} */ x) => x.type === 'site' ? 'site' : classeSalle(x);
  const lib = T.falaise.lieu;
  return h('button.ligne-salle', { class: classe(s), 'aria-label': `${s.type === 'site' ? T.falaise.falaise : X.salle} : ${String(lire(s, 'nom', ''))}`, on: { click: () => panneau(lib, fermer => [h('div.mini-salles.grille-salles',
    ...salles.map(x => h('button.mini-salle', { class: classe(x), 'aria-pressed': String(x.id === s.id), on: { click: () => { fermer(); choisir(x.id); } } }, h('b', String(lire(x, 'nom', ''))), x.type === 'site' && h('span.petit', T.falaise.falaise)))),
    affiche('falaise') && h('button.btn.ajout.moyen', { 'data-nom': 'plus-site', on: { click: () => { fermer(); plusSite(); } } }, T.falaise.plusSite)]) } },
    h('b', { style: 'flex:1' }, String(lire(s, 'nom', ''))), h('span.petit', X.changerSalle));
}

/**
 * Passages d'une séance, du plus ancien au plus récent.
 * @param {string} idSeance
 */
export const passagesDe = (idSeance) => coffre.liste('passage').filter(p => lire(p, 'seance') === idSeance).sort((a, b) => Number(lire(a, 'heure', 0)) - Number(lire(b, 'heure', 0)));

/** L'inclinaison d'un pan tant qu'on n'a rien choisi. */
const PENTE = 40;
/** @param {string} idBloc */
const passagesDuBloc = (idBloc) => coffre.liste('passage').filter(p => lire(p, 'bloc') === idBloc && p.carnet === monCarnet());

/**
 * Marque d'un bloc pour cette séance : ✓ / ✓3, s, ✗ / ✗2, ou ✓ « Enfin ! » (premier ✓ après au moins 2 ✗).
 * @param {Element[]} ici  passages de la séance sur ce bloc
 * @param {Element[]} tous passages de toujours sur ce bloc
 * @returns {HTMLElement|null}
 */
function marque(ici, tous) {
  if (!ici.length) return null;
  const ok = ici.filter(p => lire(p, 'resultat') === 'ok').length;
  const ech = ici.filter(p => lire(p, 'resultat') === 'echec').length;
  if (ok) {
    const premierOk = tous.filter(p => lire(p, 'resultat') === 'ok').sort((a, b) => Number(lire(a, 'heure', 0)) - Number(lire(b, 'heure', 0)))[0];
    const avant = tous.filter(p => lire(p, 'resultat') === 'echec' && Number(lire(p, 'heure', 0)) < Number(lire(premierOk, 'heure', 0))).length;
    const enfin = ici.includes(premierOk) && avant >= 2;
    return h('span.marque.ok', { class: enfin ? 'enfin' : '', 'aria-hidden': 'true' }, ok > 1 ? `✓${ok}` : '✓');
  }
  if (ici.some(p => lire(p, 'resultat') === 'sec')) return h('span.marque.sec', { 'aria-hidden': 'true' }, 's');
  return h('span.marque.echec', { 'aria-hidden': 'true' }, ech > 1 ? `✗${ech}` : '✗');
}

/**
 * R22 : les blocs d'une salle en groupes (par secteur, ligne, couleur ou niveau).
 * @param {Element[]} blocs @param {Rangement} par @param {Element} salle @param {string} act
 * @param {import('../noyau/echelles.js').Niveau[]} echelle
 */
export function grouper(blocs, par, salle, act, echelle) {
  return grouperBlocs(blocs, par, { secteurs: secteursDe(salle.id, /** @type {any} */ (act)), echelle, libelles: X });
}

/**
 * Le haut de la séance (Q258, refait en 1.5.1, toile page 30, N1 et N11) : le lieu, puis la durée de la séance, seule et
 * grande ; pause et ⏲. Le repos est une ligne à part (`repos`), à poser en tête de la barre du bas : elle n'apparaît que
 * quand il court, et dit « À toi » à la fin. Commun à la séance, à la falaise, à la journée tests et à la compétition.
 * @param {HTMLElement} racine @param {Element} seance @param {string} act
 * @param {{titre: string, sous?: string, quitter: () => void, menu: () => void, nomMenu?: string, classe?: string, sousTemps?: string}} haut
 * @param {() => void} neuf redessine l'écran au repos (pause, retour du minuteur)
 */
export function bande(racine, seance, act, haut, neuf) {
  clearInterval(minuterie);
  const id = seance.id, comp = act === 'competition';
  /** @type {Array<{debut: number, fin?: number}>} */
  const pauses = lire(seance, 'pauses', []);
  const enPause = pauses.some(p => !p.fin);
  const cleRepos = 'repos-' + id, cleTotal = 'repos-total-' + id, cleSonne = 'repos-sonne-' + id;
  const finRepos = () => Number(sessionStorage.getItem(cleRepos) || 0);
  const lancer = (/** @type {number} */ ms) => { sessionStorage.setItem(cleRepos, String(Date.now() + ms)); sessionStorage.setItem(cleTotal, String(ms)); sessionStorage.removeItem(cleSonne); tic(); };
  const oublier = () => { sessionStorage.removeItem(cleRepos); sessionStorage.removeItem(cleSonne); };
  const arreter = () => { clearInterval(minuterie); oublier(); };
  const prevue = coffre.trouver(String(lire(seance, 'prevue', ''))), prevu = !comp && prevue ? Number(lire(prevue, 'duree', 0)) : 0;
  const grand = h('b.temps-seance', { 'data-nom': 'duree-seance', class: enPause ? 'arretee' : '' }), lum = prevu ? rangee(16, 'fines') : null;
  const lib = comp ? T.competition.bandeLib : enPause ? X.enPauseLib : X.seanceLib;
  const affRepos = h('b.temps-repos'), motRepos = h('span.mot-repos'), lumRepos = rangee(24);
  const fermerRepos = h('button.rond-nuit.petit-rond', { on: { click: () => { oublier(); tic(); } } }, '✕');
  const repos = h('div.ligne-repos', { 'data-nom': 'repos', role: 'group', 'aria-label': X.reposBtn, hidden: true }, motRepos, affRepos, lumRepos.el, fermerRepos);
  const affMinuteur = h('span.bande-minuteur');
  const btnMinuteur = h('button.rond-nuit.btn-minuteur', { 'aria-label': X.minuteur, on: { click: () => { clearInterval(minuterie); preparerSon(); ecranMinuteur(racine, neuf, { activite: act, seance: id }); } } }, picto(PICTOS.minuteur, { taille: 20 }), affMinuteur);
  const tic = () => {
    const d = duree(seance), [heures, min] = hm(d).split(':');
    if (grand.dataset.t !== hm(d)) { grand.dataset.t = hm(d); grand.replaceChildren(heures, h('span.deux-points', ':'), min); grand.setAttribute('aria-label', X.dureeDite(Number(heures), Number(min))); }
    lum?.fait(d / (prevu * 60_000));
    const m = ticMinuteur();   // le minuteur continue derrière la séance, avec son bip
    affMinuteur.textContent = m ?? ''; btnMinuteur.classList.toggle('en-cours', m !== null);
    const fin = finRepos(), reste = fin - Date.now(), total = Number(sessionStorage.getItem(cleTotal)) || reposParDefaut(act) * 60_000;
    // « À toi » attend le passage suivant ou ✕ ; dix minutes après, il n'a plus rien à dire
    if (fin && reste < -600_000) oublier();
    const montre = finRepos() > 0, fini = montre && reste <= 0;
    repos.hidden = !montre;
    if (!montre) return;
    repos.classList.toggle('fini', fini);
    motRepos.textContent = fini ? X.reposFini : X.reposMot;
    affRepos.textContent = fini ? X.aToi : chrono(Math.ceil(reste / 1000) * 1000);
    fermerRepos.setAttribute('aria-label', fini ? T.fermer : X.reposArreter);
    if (fini) { lumRepos.verte(); if (!sessionStorage.getItem(cleSonne)) { sessionStorage.setItem(cleSonne, 'oui'); vibrer(); if (sonVoulu()) bip(); } } else lumRepos.reste(reste / total);
  };
  tic();
  minuterie = window.setInterval(() => { if (grand.isConnected) tic(); }, 1000);
  const pause = async () => {
    const p = pauses.map(x => ({ ...x }));
    if (enPause) /** @type {any} */ (p[p.length - 1]).fin = Date.now(); else { p.push({ debut: Date.now() }); oublier(); }
    await changer(coffre.trouver(id) ?? seance, { pauses: p });
    neuf();
  };
  const el = h('header.entete.tete-seance', { class: haut.classe ?? '' },
    h('div.rang-titre', h('button.icone', { 'aria-label': X.quitter, on: { click: () => { clearInterval(minuterie); haut.quitter(); } } }, '‹'),
      h('div.titres', h('h1', haut.titre), haut.sous && h('span.sous-titre', haut.sous)), h('button.icone', { 'aria-label': haut.nomMenu ?? X.laSeance, on: { click: haut.menu } }, '⋯')),
    h('div.rang-temps', grand, h('span.a-cote-temps', (enPause || comp) && h('b', lib), lum?.el, (prevu > 0 || haut.sousTemps) && h('span', prevu > 0 ? X.surDuree(T.dureeTexte(prevu)) : haut.sousTemps)),
      // 1.3 : pas de pause en compétition, le temps ne court que pendant un tour
      !comp && h('button.rond-nuit', { 'aria-label': enPause ? X.reprendre : X.pause, 'aria-pressed': String(enPause), on: { click: pause } }, enPause ? picto(PICTOS.lancer, { taille: 18, plein: true, trait: 1.5 }) : picto(PICTOS.pause, { taille: 18, trait: 3 })),
      btnMinuteur));
  return { el, repos, lancer, arreter, arreterTic: () => clearInterval(minuterie) };
}

/**
 * Écran de séance.
 * @param {HTMLElement} racine
 * @param {string} id
 * @param {{retour: () => void, bilan: (id: string) => void}} nav
 * @param {{choisi?: string, cote?: string, ressenti?: string, filtre?: string, jusquou?: string}} [vue]
 */
export function ecranSeance(racine, id, nav, vue = {}) {
  clearInterval(minuterie);
  const seance = coffre.trouver(id);
  if (!seance || lire(seance, 'fin', 0)) { nav.retour(); return; }
  garderEveille(true);            // Q148 : l'écran reste allumé pendant la séance
  if (String(lire(seance, 'activite', '')) === 'tests') { ecranTests(racine, id, nav); return; }   // 1.1 : journée tests
  if (String(lire(seance, 'activite', '')) === 'competition') { ecranCompetition(racine, id, nav); return; }   // 1.3
  if (lire(seance, 'falaise', false)) { ecranSeanceFalaise(racine, id, nav); return; }   // 1.2
  const act = /** @type {Activite} */ (lire(seance, 'activite', 'bloc'));
  const grimpe = act === 'bloc' || act === 'voie';
  const salle = grimpe ? coffre.trouver(String(lire(seance, 'salle', ''))) : undefined;
  const echelle = salle ? echelleDe(salle, /** @type {any} */ (act)) : [];
  const pan = estPan(salle), angle = pan ? angleDe(seance) ?? PENTE : null;   // 1.9 (PR14)
  const ps = passagesDe(id), unParUn = ps.filter(p => !lire(p, 'enGros', false));   // 1.5.1 : « En gros » se corrige dans son panneau
  const ici = (/** @type {typeof vue} */ v = {}) => ecranSeance(racine, id, nav, { filtre: vue.filtre, ...v });

  const nbPassages = grimpe && ps.length ? X.nbPassages(ps.length, ps.filter(p => lire(p, 'resultat') === 'ok').length) : '';
  const b = bande(racine, seance, act, { titre: salle ? String(lire(salle, 'nom', '')) : nomAct(act), sous: [salle ? nomAct(act).toLowerCase() : '', nbPassages].filter(Boolean).join(' · '), quitter: () => nav.retour(), menu: () => menuSeance() }, () => ici({}));
  const lancerRepos = () => b.lancer(reposParDefaut(act) * 60_000);

  // noter
  /** @param {'ok'|'sec'|'echec'} r */
  const noter = async (r) => {
    /** @type {Record<string, unknown>} */
    const v = { seance: id, resultat: r, heure: Date.now(), discipline: act, salle: salle?.id ?? '', ...(angle === null ? {} : { angle }) };
    if (vue.choisi) v.bloc = vue.choisi; else v.cote = vue.cote;
    if (act === 'voie') v.assurage = lire(seance, 'assurage', '');
    const p = await ajouter('passage', v);
    if (reposAuto()) { preparerSon(); lancerRepos(); }   // Q258 : le repos part seul
    const bl = vue.choisi ? coffre.trouver(vue.choisi) : undefined;
    ici(r === 'ok' ? { ressenti: p.id } : bl && totalDe(bl) ? { jusquou: p.id } : {});   // 1.9 (PR5) : jusqu'où, si le nombre de mouvements est dit
  };
  const annulerDernier = async () => {
    const d = unParUn[unParUn.length - 1];
    if (d) { const r = await supprimer([d]); ici({}); message(X.passageRetire, { annuler: async () => { await r(); ici({}); } }); }
  };
  // Q71 : ✎ du panneau d'un bloc = le passage (repos après un sec, assurage de ce passage)
  const plus = () => {
    const dernier = ps[ps.length - 1];
    panneau(X.passageTitre, fermer => [
      dernier && lire(dernier, 'resultat') === 'sec' && h('div', { style: 'display:flex;flex-direction:column;gap:6px' }, h('span.etiquette', X.nbRepos),
        h('div.boites', { style: 'grid-template-columns:repeat(3,1fr)' }, ...['1', '2', '3+'].map(n => h('button.boite', { 'aria-pressed': String(lire(dernier, 'repos', '') === n), on: { click: async () => { await changer(dernier, { repos: n }); fermer(); } } }, n)))),
      act === 'voie' && dernier && h('div', { style: 'display:flex;flex-direction:column;gap:6px' }, h('span.etiquette', X.assuragePassage),
        h('div.boites', { style: 'grid-template-columns:repeat(3,1fr)' }, ...Object.entries(X.assurages).map(([k, lib]) => h('button.boite', { 'aria-pressed': String(lire(dernier, 'assurage', '') === k), on: { click: async () => { await changer(dernier, { assurage: k }); fermer(); } } }, lib)))),
      !dernier && h('p.aide', X.rienAPreciser)
    ]);
  };
  // Q71 : ⋯ du haut = la séance (assurage, salle, abandonner)
  const menuSeance = () => panneau(X.laSeance, fermer => [h('div.lignes',
    act === 'voie' && h('button.ligne', { on: { click: () => { fermer(); panneau(X.assurageSeance, f2 => [h('div.boites', { style: 'grid-template-columns:repeat(3,1fr)' }, ...Object.entries(X.assurages).map(([k, lib]) => h('button.boite', { 'aria-pressed': String(lire(seance, 'assurage', '') === k), on: { click: async () => { await changer(seance, { assurage: k }); f2(); ici({}); } } }, lib)))]); } } }, h('span.lib', X.changerAssurage), h('span.val', '›')),
    grimpe && h('button.ligne', { on: { click: () => { fermer(); const salles = coffre.liste('salle').filter(x => disciplinesDe(x).includes(/** @type {any} */ (act))); panneau(X.salle, f2 => [h('div.mini-salles.grille-salles', ...salles.map(x => h('button.mini-salle', { class: classeSalle(x), 'aria-pressed': String(x.id === salle?.id), on: { click: async () => { await changer(seance, { salle: x.id }); f2(); ici({}); } } }, h('b', String(lire(x, 'nom', ''))))))]); } } }, h('span.lib', X.changerDeSalle), h('span.val', '›')),
    h('button.ligne', { on: { click: () => { fermer(); panneau(X.abandonner, f2 => [h('p', { style: 'margin:0;line-height:1.45' }, X.abandonnerAide),
      h('button.btn.danger', { on: { click: async () => { clearInterval(minuterie); await ensemble(async () => { for (const e of avecSeance(seance, ps, coffre.liste('douleur'), [], coffre.liste('suspension'))) await changer(e, { supprime: true }); }); b.arreter(); f2(); nav.retour(); } } }, X.abandonnerOui)]); } } }, h('span.lib', { style: 'color:var(--echec-texte)' }, X.abandonner)))]);
  const douleur = () => panneauDouleur(id);

  // grille
  const mesProjets = coffre.liste('projet').filter(p => p.carnet === monCarnet());
  const projets = new Set(mesProjets.filter(p => lire(p, 'actif', false)).map(p => String(lire(p, 'bloc', ''))));
  const etoiles = new Set(mesProjets.filter(p => lire(p, 'etoile', false)).map(p => String(lire(p, 'bloc', ''))));
  const mesPassages = coffre.liste('passage').filter(p => p.carnet === monCarnet());
  /** Rangés une fois : tous les groupes sont ouverts, il peut y avoir 150 tuiles. @type {Map<string, Element[]>} */
  const parBloc = new Map();
  for (const p of mesPassages) { const b = String(lire(p, 'bloc', '')); if (b) { const l = parBloc.get(b); if (l) l.push(p); else parBloc.set(b, [p]); } }
  const niveau = grimpe ? niveauConsolide(/** @type {any} */ (act), mesReussites(), coffre.trouver, Date.now(), 'salle', regleDe(coffre.liste('profil').find(p => p.carnet === monCarnet()), /** @type {any} */ (act))) : null;
  const commune = grimpe ? COMMUNE[/** @type {'bloc'|'voie'} */ (act)] : [];
  const iNiveau = niveau ? commune.indexOf(niveau) : -1;
  /** @param {Element} b */
  const essaisDe = (b) => { const l = parBloc.get(b.id) ?? []; return angle === null ? l : l.filter(p => angleDe(p) === angle); };
  /** Ceux d'aujourd'hui, à la même inclinaison sur un pan. @param {Element} b */
  const essaisIci = (b) => ps.filter(p => lire(p, 'bloc') === b.id && (angle === null || angleDe(p) === angle));
  /** @type {Record<string, (b: Element) => boolean>} */
  const FILTRES = {
    macote: b => { const eq = echelle.find(x => x.n === lire(b, 'niveau'))?.eq; const i = eq ? commune.indexOf(eq) : -1; return i >= 0 && Math.abs(i - iNiveau) <= 1; },
    projets: b => projets.has(b.id) || etoiles.has(b.id),
    jamais: b => essaisDe(b).length === 0,
    retenter: b => { const e = essaisDe(b); return e.some(p => lire(p, 'resultat') === 'echec') && !e.some(p => lire(p, 'resultat') === 'ok'); }
  };
  const filtre = vue.filtre && FILTRES[vue.filtre] && (vue.filtre !== 'macote' || iNiveau >= 0) ? FILTRES[vue.filtre] : null;
  /** @type {Record<string, string>} */
  const nomsFiltres = { macote: X.filtreMaCote, projets: X.filtreProjets, jamais: X.filtreJamais, retenter: X.filtreRetenter };
  const choixFiltre = (/** @type {string} */ k) => ({ k, lib: nomsFiltres[k], n: tousBlocs.filter(FILTRES[k]).length });
  const rang = (/** @type {Element} */ b) => projets.has(b.id) ? 2 : etoiles.has(b.id) ? 1 : 0;
  const tousBlocs = salle ? blocsDe(salle.id).filter(b => lire(b, 'discipline', 'bloc') === act && !lire(b, 'archive', false)) : [];
  const blocs = tousBlocs.filter(b => !filtre || filtre(b))
    .sort((a, b) => rang(b) - rang(a) || echelle.findIndex(x => x.n === lire(a, 'niveau')) - echelle.findIndex(x => x.n === lire(b, 'niveau')));
  const rangement = rangementVoulu();
  const groupes = salle ? grouper(blocs, rangement, salle, act, echelle) : [];
  // R22, R24 (1.0.3, Red) : tous les groupes sont dépliés au départ ; ce qu'on replie le reste pour la séance
  const cleReplies = 'replies-' + id + '-' + rangement;
  /** @type {Set<string>} */
  const replies = new Set(JSON.parse(sessionStorage.getItem(cleReplies) || '[]'));
  const basculer = (/** @type {string} */ cle) => { if (replies.has(cle)) replies.delete(cle); else replies.add(cle); sessionStorage.setItem(cleReplies, JSON.stringify([...replies])); ici({ choisi: vue.choisi, cote: vue.cote }); };

  /** N2 : le rangement n'est plus sur l'écran ; il se choisit dans un panneau et il est retenu. */
  const ranger = () => panneau(X.ranger, fermer => [h('div.boites.choix-rangement', { role: 'group', 'aria-label': X.ranger }, ...(/** @type {Rangement[]} */ (['secteur', 'ligne', 'couleur', 'niveau'])).map(r => h('button.boite.boite-fin', { 'aria-pressed': String(rangement === r), on: { click: () => { localStorage.setItem('gr-rangement', r); fermer(); ici({}); } } }, h('b', X.rangements[r]), h('span.petit', X.rangementsAide[r])))), h('p.petit', { style: 'margin:0' }, X.rangerAide)]);

  const coteSansBloc = () => panneau(X.coteSansBloc, fermer => [h('div.boites', { style: `grid-template-columns:repeat(${Math.min(echelle.length, 5)},1fr)` },
    ...echelle.map(x => h('button.boite', { style: 'min-height:48px;font-size:calc(18px*var(--t))', on: { click: () => { fermer(); ici({ cote: x.n }); } } }, x.n)))]);

  // fil de séance
  const fil = h('div.fil', { 'aria-label': X.fil },
    ...unParUn.slice(-8).reverse().map(p => {  // Q31 : le plus récent à gauche, à côté du compteur
      const b = coffre.trouver(String(lire(p, 'bloc', '')));
      const c = teinte(String(b ? lire(b, 'couleur', 'blanc') : 'blanc'), String(b ? lire(b, 'nuance', '') : ''));
      const r = String(lire(p, 'resultat', ''));
      return h('span.mini', { class: priseConfondue(c.fond), style: `background:${c.fond};color:${c.encre}`, title: b ? nomDuBloc(b) : String(lire(p, 'cote', '')) },
        court(String(b ? lire(b, 'niveau', '') : lire(p, 'cote', ''))), h('span.point', { class: r }, r === 'ok' ? '✓' : r === 'sec' ? 's' : '✗'));
    }),
    h('span', { style: 'flex:1' }),
    unParUn.length > 0 && h('button.btn.petit-btn', { 'aria-label': T.projet.phraseDernier, 'data-nom': 'phrase-dernier', on: { click: () => ecrirePhrase(unParUn[unParUn.length - 1].id, () => ici({})) } }, '✎'),
    unParUn.length > 0 && h('button.btn.petit-btn', { 'aria-label': X.annulerDernier, on: { click: annulerDernier } }, '↶'));

  // bas de l'écran : panneau du bloc choisi, ressenti, ou Douleur · Fin
  /** @type {HTMLElement} */
  let bas;
  const choisi = vue.choisi ? coffre.trouver(vue.choisi) : undefined;
  if (choisi || vue.cote) {
    const tous = choisi ? essaisDe(choisi) : [];
    const ech = tous.filter(p => lire(p, 'resultat') === 'echec').length;
    const c = teinte(String(choisi ? lire(choisi, 'couleur', 'blanc') : 'blanc'), String(choisi ? lire(choisi, 'nuance', '') : ''));
    bas = h('div.bas.panneau-noter', { role: 'region', 'aria-label': X.noter }, b.repos,
      h('div.tete-panneau',
        h('span.mini.grand', { class: priseConfondue(c.fond), style: `background:${c.fond};color:${c.encre}` }, court(choisi ? String(lire(choisi, 'niveau', '')) : String(vue.cote))),
        h('span', { style: 'flex:1;display:flex;flex-direction:column;line-height:1.2' }, h('b', choisi ? nomDuBloc(choisi) : X.sansBloc(String(vue.cote))), h('span.petit', choisi ? (ech ? X.dejaEchecs(ech) : X.jamaisTente(act)) : X.coteSeule)),
        fermerRond(() => ici({}))),
      choisi && methodeEnSeance(choisi.id),
      h('div.rangee', { style: 'flex-wrap:nowrap' },
        h('button.btn.resultat.ok', { 'aria-label': X.reussi, on: { click: () => noter('ok') } }, '✓'),
        act === 'voie' && h('button.btn.resultat.a-contour', { 'aria-label': X.sec, on: { click: () => noter('sec') } }, 'sec'),
        h('button.btn.resultat.echec', { 'aria-label': X.echoue, on: { click: () => noter('echec') } }, '✗'),
        // ✎ : repos après un « sec », assurage du passage ; rien de tout cela n'existe en bloc
        act === 'voie' && h('button.btn.resultat.a-contour.crayon-ocre', { style: 'flex:0 0 52px', 'aria-label': X.passageTitre, on: { click: plus } }, '✎')));
  } else if (vue.jusquou && coffre.trouver(vue.jusquou)) {
    const p = /** @type {Element} */ (coffre.trouver(vue.jusquou)), bl = coffre.trouver(String(lire(p, 'bloc', ''))), barre = h('div.barre', h('span'));
    bas = h('div.bas.panneau-noter', { role: 'region', 'aria-label': T.projet.jusquOu }, b.repos, h('div.tete-panneau', h('b', T.projet.jusquOu), h('span.petit', act === 'voie' ? T.falaise.jusquOuAide : T.projet.dernierMouvement)),
      bl && rangeeMouvements(bl, 0, async k => { await changer(p, { pointHaut: k }); ici({}); }, Math.max(0, ...passagesDuBloc(bl.id).map(x => Number(lire(x, 'pointHaut', 0)) || 0))), barre);
    setTimeout(() => { if (barre.isConnected) ici({}); }, 5000);
  } else if (vue.ressenti) {
    const p = coffre.trouver(vue.ressenti), barre = h('div.barre', h('span'));
    bas = h('div.bas.panneau-noter', { role: 'region', 'aria-label': X.ressenti }, b.repos,
      h('div.tete-panneau', h('b', X.commentCetait), h('span.petit', X.facultatif)),
      // Q154 : une seule rangée ; « À vue » s'ajoute quand c'est un flash (premier essai sur ce bloc)
      h('div.rangee', { style: 'flex-wrap:nowrap' },
        p && lire(p, 'bloc', '') && passagesDuBloc(String(lire(p, 'bloc', ''))).filter(q => angleDe(q) === angleDe(p)).length === 1 && h('button.btn.moyen.a-vue', { 'aria-pressed': String(Boolean(lire(p, 'aVue', false))), on: { click: async () => { await changer(p, { aVue: !lire(p, 'aVue', false) }); ici({ ressenti: p.id }); } } }, X.aVue),
        ...Object.entries(X.ressentis).map(([k, lib]) => h('button.btn.moyen', { on: { click: async () => { if (p) await changer(p, { ressenti: k }); ici({}); } } }, lib))),
      barre);
    setTimeout(() => { if (barre.isConnected) ici({}); }, 5000);   // 1.7.1 (AC15) : sa propre barre, pas celle du passage suivant
  } else {
    bas = h('div.bas.rangee.bas-seance', b.repos,
      h('button.btn.douleur', { on: { click: douleur } }, picto(ICO.eclair, { taille: 16, plein: true, trait: 1.5 }), X.douleur),
      grimpe && h('button.btn', { 'data-nom': 'en-gros', on: { click: () => panneauEnGros(coffre.trouver(id) ?? seance, () => ici({})) } }, T.enGros.titre),
      h('button.btn.principal', { on: { click: async () => {
        clearInterval(minuterie);
        b.arreter();
        await arreterComptes(id);
        const s = coffre.trouver(id) ?? seance; await changer(s, finDe(s)); nav.bilan(id);
      } } }, X.fin));
  }

  /** @param {{cle: string, titre: string, blocs: Element[]}} g */
  const groupe = (g) => {
    const ouvert = !replies.has(g.cle);
    const tentes = g.blocs.filter(b => essaisDe(b).length > 0).length;
    return h('section.groupe-blocs', { class: ouvert ? 'ouvert' : '' },
      h('button.tete-groupe', { 'aria-expanded': String(ouvert), on: { click: () => basculer(g.cle) } },
        h('b', { style: 'flex:1;text-align:left' }, g.titre),
        h('span.petit', X.blocsTentes(g.blocs.length, tentes, act)), h('span', { 'aria-hidden': 'true', style: 'width:14px' }, ouvert ? '▾' : '▸')),
      ouvert && h('div.grille.grande',
        ...g.blocs.map(b => tuile(b, echelle, { taille: 'grande', etoile: etoiles.has(b.id), choisie: b.id === vue.choisi, marque: marque(essaisIci(b), essaisDe(b)), onclick: () => ici({ choisi: b.id }) }))));
  };

  afficher(racine, h('section.ecran.seance', { 'data-ecran': `en-cours:${id}` },
    b.el,
    h('div.contenu', { style: 'gap:10px' },
      carteAuProgramme(seance, (/** @type {unknown[]} */ (lire(seance, 'parties', []))).length > 0 || (!grimpe && (activiteDe(act)?.etapes !== false || etapesDe(seance).length > 0)), () => ici({ choisi: vue.choisi, cote: vue.cote })),
      act === 'maison' && affiche('doigts') && carteDoigts(racine, seance, () => ici({})),
      act === 'voie' && h('span.petit', X.assurageDuJour(X.assurages[/** @type {keyof typeof X.assurages} */ (lire(seance, 'assurage', 'moulinette'))] ?? '')),
      pan && h('div.lignes', h('button.ligne', { 'data-nom': 'angle-pan', on: { click: () => roue(T.pan.angle, [{ valeurs: ANGLES.map(a => ({ v: a, t: T.pan.degres(a) })), choix: angle ?? PENTE }], async ([a]) => { await changer(coffre.trouver(id) ?? seance, { angle: Number(a) }); ici({}); }) } }, h('span.lib', T.pan.angle, h('span.petit', T.pan.aide)), h('span.val', T.pan.degres(Number(angle))), h('span.val', '›'))),
      grimpe && unParUn.length > 0 && fil,
      grimpe && salle && barreFiltres({ aria: X.filtres, choisi: filtre ? String(vue.filtre) : '', choisir: k => ici({ filtre: k }),
        visibles: [{ k: '', lib: T.salles.tout }, iNiveau >= 0 ? choixFiltre('macote') : choixFiltre('projets')],
        plus: [...(iNiveau >= 0 ? ['projets'] : []), 'jamais', 'retenter'].map(choixFiltre),
        fin: h('button.btn.petit-btn.ranger-blocs', { 'aria-label': `${X.ranger} : ${X.rangements[rangement]}`, 'data-nom': 'ranger-blocs', on: { click: ranger } }, picto('M4 6h16M4 12h11M4 18h6', { taille: 20, trait: 2.4 })) }),
      grimpe && salle && filtre && rienQue(nomsFiltres[String(vue.filtre)], tousBlocs.length - blocs.length, () => ici({ filtre: '' })),
      grimpe && salle && filtre && blocs.length === 0 && h('p.aide', X.filtreVide),
      grimpe && salle && groupes.length > 1 && groupes.map(groupe),
      grimpe && salle && groupes.length <= 1 && h('div.grille.grande',
        ...blocs.map(b => tuile(b, echelle, { taille: 'grande', etoile: etoiles.has(b.id), choisie: b.id === vue.choisi, marque: marque(essaisIci(b), essaisDe(b)), onclick: () => ici({ choisi: b.id }) }))),
      grimpe && salle && h('div.grille.grande',
        h('button.tuile-ajout', { on: { click: () => panneauBloc({ salle, discipline: /** @type {any} */ (act) }, b => ici({ choisi: b.id })) } }, act === 'bloc' ? T.salles.plusBloc : T.salles.plusVoie),
        echelle.length > 0 && h('button.tuile-ajout', { on: { click: coteSansBloc } }, X.plusCote)),
      grimpe && !salle && h('p.aide', X.sansSalle),
      !grimpe && h('p.aide', act === 'course' ? X.aideCourse : act === 'maison' ? X.aideMaison : T.activites.aide),
      !grimpe && activiteDe(act)?.etapes !== false && h('button.btn.tonal', { on: { click: () => { clearInterval(minuterie); preparerSon(); ecranMinuteur(racine, () => ici({}), { activite: act, seance: id }); } } }, picto(PICTOS.minuteur, { taille: 18 }), X.minuteur)),
    bas));
}

/**
 * « Au programme » (Q75 repris, 0.2) : les étapes de la séance (copiées de la séance prévue au départ),
 * à cocher dans n'importe quel ordre ; « + Étape » en ajoute (prépa, course ou séance libre).
 * Repliée en séance de grimpe (une ligne « Au programme · 2/6 ›»), ouverte en prépa et course.
 * @param {Element} seance @param {boolean} ouvertParDefaut @param {() => void} redessiner
 */
export function carteAuProgramme(seance, ouvertParDefaut, redessiner) {
  const etapes = etapesDe(seance);
  if (!etapes.length && !ouvertParDefaut) return null;
  /** @type {number[]} */
  const faites = lire(seance, 'etapesFaites', []);
  const cle = 'prog-' + seance.id;
  const ouvert = (sessionStorage.getItem(cle) ?? (ouvertParDefaut ? 'oui' : 'non')) === 'oui';
  const basculer = () => { sessionStorage.setItem(cle, ouvert ? 'non' : 'oui'); redessiner(); };
  const teteProgramme = (/** @type {string} */ t, /** @type {string} */ n) => { const e = h('div.ligne-titre-carte', h('b', t), h('button.compte-programme', { 'aria-expanded': String(ouvert), 'aria-label': `${t} ${n}`, on: { click: basculer } }, n, picto(PICTOS.chevron, { taille: 15, trait: 2.6, classe: ouvert ? 'retourne' : '' }))); return e; };
  const cocher = async (/** @type {number} */ i) => {
    const s = coffre.trouver(seance.id) ?? seance;
    /** @type {number[]} */
    const f = lire(s, 'etapesFaites', []);
    await changer(s, { etapesFaites: f.includes(i) ? f.filter(x => x !== i) : [...f, i] });
    redessiner();
  };
  const ajouterEtape = () => panneau(X.nouvelleEtape, fermer => {
    const t = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'text', maxlength: 200, 'aria-label': X.nouvelleEtape }));
    const biblio = async (/** @type {string} */ nom) => { const s = coffre.trouver(seance.id) ?? seance; await changer(s, { etapes: [...etapesDe(s), `« ${nom} »`] }); redessiner(); };
    return [h('button.btn.tonal', { on: { click: () => { fermer(); choisirExercice(biblio); } } }, T.biblio.depuisBiblio), h('label.champ', T.biblio.texteLibre, t), h('button.btn.principal', { on: { click: async () => {
      if (!t.value.trim()) return;
      const s = coffre.trouver(seance.id) ?? seance;
      await changer(s, { etapes: [...etapesDe(s), t.value.trim()] }); fermer(); redessiner();
    } } }, T.enregistrer)];
  });
  /** Une étape en texte, et ce qu'elle compte une fois cochée (1.9, PR2). @param {string} e @param {number} i */
  const etapeTexte = (e, i) => [h('div.etape-coche', { class: faites.includes(i) ? 'fait' : '' },
    h('button.coche-seance', { role: 'checkbox', 'aria-checked': String(faites.includes(i)), 'aria-label': X.cocher(e), on: { click: () => cocher(i) } }, h('span.rond-coche', { 'aria-hidden': 'true' }, faites.includes(i) ? '✓' : '')),
    h('span.lib', e), boutonFiche(e, redessiner)), faites.includes(i) ? ligneForce(seance, i, e, redessiner) : null].filter(x => x !== null);
  // 1.6 : une séance en parties ; ce qu'on ajoute en route reste une étape en texte, après elles
  const lp = lignesAuProgramme(seance, redessiner), nb = lp?.total ?? 0;
  if (lp) return h('section.carte.au-programme.en-parties', { 'data-nom': 'au-programme' },
    teteProgramme(X.auProgramme, X.nSurN(lp.faites + faites.filter(i => i >= nb && i < etapes.length).length, etapes.length)),
    ouvert && h('div.etapes-seance', ...lp.corps, ...etapes.slice(nb).map((e, k) => { const i = nb + k; return etapeTexte(e, i); }).flat(),
      lp.compte && h('p.petit', { style: 'margin:4px 0 0' }, T.parties.aide),
      h('button.btn.ajout.petit-btn', { style: 'align-self:flex-start;margin-top:6px', on: { click: ajouterEtape } }, X.plusEtape)));
  return h('section.carte.au-programme', { 'data-nom': 'au-programme' },
    teteProgramme(etapes.length ? X.auProgramme : X.ceQueJeFais, etapes.length ? X.nSurN(faites.filter(i => i < etapes.length).length, etapes.length) : ''),
    ouvert && h('div.etapes-seance',
      !etapes.length && h('p.petit', { style: 'margin:0' }, X.ceQueJeFaisAide),
      ...etapes.flatMap((e, i) => etapeTexte(e, i)),
      h('button.btn.ajout.petit-btn', { style: 'align-self:flex-start;margin-top:6px', on: { click: ajouterEtape } }, X.plusEtape)));
}

/**
 * Panneau « Douleur » (décision du 8/12/2026) : zone, côté, intensité 0 à 10 ; conseil à 7 ou plus.
 * Sans séance (Mon jour), la douleur est notée seule, à son heure.
 * @param {string} idSeance
 * @param {() => void} [apres]
 * @param {number} [heure] heure de la douleur (séance passée : celle de la séance, R19)
 * @param {string} [zoneDepart] une zone déjà choisie (1.5 : les doigts)
 */
export function panneauDouleur(idSeance, apres, heure, zoneDepart = '') {
  const etat = { zone: zoneDepart, detail: '', cote: 'gauche', intensite: -1 };
  const conseil = h('div');
  const err = h('p.erreur', { role: 'alert' });
  /** @param {HTMLElement} groupe @param {string} cle @param {string} v */
  const choisir = (groupe, cle, v) => (/** @type {Event} */ e) => {
    /** @type {any} */ (etat)[cle] = cle === 'intensite' ? Number(v) : v;
    groupe.querySelectorAll('[aria-pressed]').forEach(x => x.setAttribute('aria-pressed', String(x === e.currentTarget)));
    if (cle === 'intensite') conseil.replaceChildren(etat.intensite >= 7 ? h('div.rappel', { style: 'padding:10px 12px' }, h('span', h('b', X.douleurForte), ' ', X.douleurConseil)) : '');
  };
  const zones = choixZone(etat);   // 1.9 (PR13) : quel doigt, quel côté du coude, des zones à soi
  const cotes = h('div.segments', { role: 'group', 'aria-label': X.cote });
  cotes.append(...Object.entries(X.cotes).map(([k, lib]) => h('button', { 'aria-pressed': String(k === 'gauche'), on: { click: choisir(cotes, 'cote', k) } }, lib)));
  const intens = h('div.boites.intensite', { role: 'group', 'aria-label': X.combien, style: 'grid-template-columns:repeat(11,1fr);gap:3px' });
  intens.append(...Array.from({ length: 11 }, (_, i) => h('button.boite', { 'aria-pressed': 'false', style: 'padding:0', on: { click: choisir(intens, 'intensite', String(i)) } }, String(i))));
  panneau(X.douleur, fermer => [
    h('div', { style: 'display:flex;flex-direction:column;gap:8px' }, h('span.etiquette', X.ou), zones),
    cotes,
    h('div', { style: 'display:flex;flex-direction:column;gap:8px' }, h('span.etiquette', X.combien), intens, h('div', { style: 'display:flex;justify-content:space-between', class: 'petit' }, h('span', X.rien), h('span', X.insupportable))),
    conseil, err,
    h('button.btn.principal', { on: { click: async () => {
      if (!etat.zone || etat.intensite < 0) { err.textContent = X.douleurManque; return; }
      await ajouter('douleur', { seance: idSeance, zone: etat.zone, ...(etat.detail ? { detail: etat.detail } : {}), cote: etat.cote, intensite: etat.intensite, heure: heure ?? Date.now() });
      fermer(); apres?.();
    } } }, X.noterDouleur),
    h('span.petit', { style: 'text-align:center;display:flex;align-items:center;justify-content:center;gap:4px' }, picto(PICTOS.cadenas, { taille: 12 }), X.douleurPrive)
  ]);
}
