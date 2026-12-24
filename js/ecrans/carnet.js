// Carnet (D16, Q260 à Q262, toile page 22, J1) : le fil daté de tout ce qui a été fait
// et vécu. En 0.1 : le zoom Semaine (Saison, Année, Carrière viennent avec la mémoire,
// 1.3). Un en-tête par jour avec Mon jour en petits signes (nuit, forme, douleur),
// puis les entrées du jour : séances, douleurs notées hors séance.
// Moments forts : ★ marqués par l'athlète sur une séance (l'app en repérera plus tard).
// Filtres : Tout · ★ · Séances · Corps · Tests (1.1 : journées tests, valeurs notées, épisodes de blessure).

import { h, panneau, picto, PICTOS } from './dom.js';
import { T } from '../textes.js';
import * as coffre from '../stockage/coffre.js';
import { monCarnet } from '../session.js';
import { lire } from '../noyau/modele.js';
import { duree, hm, lundi, JOUR, resume } from '../noyau/calculs.js';
import { passagesDe } from './seance.js';
import { seancePassee, nouvelleSeancePassee } from './journal.js';
import { zoneCote, signesDuJour, cleDuJour, jourDe, FORME, panneauNuit, panneauForme } from './monjour.js';
import { ICO } from './tuiles.js';
import { mesuresDe } from './tests.js';
import { ecranCapacites } from './capacites.js';
import { ficheEpisode } from './sante.js';
import { mesEpisodes } from './plancommun.js';
import { ecrire } from '../noyau/capacites.js';

/** @typedef {import('../noyau/modele.js').Element} Element */
/** @typedef {'tout'|'etoile'|'seances'|'corps'|'tests'} Filtre */

const C = T.carnet;
/** La semaine affichée (décalage en semaines depuis celle-ci) et le filtre, gardés tant que l'app tourne. */
const vue = { decalage: 0, /** @type {Filtre} */ filtre: 'tout' };

/** @param {number} t @param {Intl.DateTimeFormatOptions} o */
const date = (t, o) => new Date(t).toLocaleDateString('fr-BE', o);

/**
 * @param {HTMLElement} racine
 * @param {{revenir: () => void, ouvrirSeance: (id: string) => void}} nav
 * @returns {HTMLElement[]}
 */
export function ongletCarnet(racine, nav) {
  const maintenant = Date.now();
  const debut = lundi(maintenant) + vue.decalage * 7 * JOUR;
  // Q246 : une semaine d'une autre année se déchiffre à la demande
  const annees = [new Date(debut).getFullYear(), new Date(debut + 6 * JOUR).getFullYear()];
  if (annees.some(a => !coffre.anneeOuverte(a))) {
    Promise.all(annees.map(a => coffre.ouvrirAnnee(a))).then(nav.revenir);
    return [h('header.entete', h('h1.grand', C.titre)), h('div.contenu', h('p.aide', { role: 'status' }, T.attente))];
  }
  const fin = debut + 7 * JOUR;
  const dans = (/** @type {number} */ t) => t >= debut && t < fin;
  const seances = coffre.liste('seance').filter(s => s.carnet === monCarnet() && dans(Number(lire(s, 'debut', 0))));
  const douleurs = coffre.liste('douleur').filter(d => d.carnet === monCarnet() && dans(Number(lire(d, 'heure', 0))));
  const ouvrir = (/** @type {Element} */ s) => () => seancePassee(racine, s.id, nav.revenir);

  /** @param {Element} s */
  const entreeSeance = (s) => {
    const act = String(lire(s, 'activite', 'bloc'));
    const salle = coffre.trouver(String(lire(s, 'salle', '')));
    const r = resume(s, passagesDe(s.id), coffre.trouver);
    const titre = [T.seance.activites[/** @type {'bloc'} */ (act)], salle ? String(lire(salle, 'nom', '')) : '', lire(s, 'fin', 0) ? hm(duree(s)) : C.enCours].filter(Boolean).join(' · ');
    const details = [(act === 'bloc' || act === 'voie') && r.passages ? C.essais(r.passages, r.ok) : '', r.meilleure ? C.meilleure(r.meilleure.eq) : '',
      act === 'tests' ? C.nValeurs(mesuresDe(s.id).length) : '', lire(s, 'distance', '') ? `${lire(s, 'distance', '')} km` : '', lire(s, 'effort', 0) ? C.effort(Number(lire(s, 'effort', 0))) : ''].filter(Boolean).join(' · ');
    const etoile = Boolean(lire(s, 'etoile', false));
    return h('button.entree-fil', { class: etoile ? 'forte' : '', on: { click: ouvrir(s) } },
      h('span.lettre-act', { class: act }, T.seance.activites[/** @type {'bloc'} */ (act)].slice(0, 1)),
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

  const jours = Array.from({ length: 7 }, (_, i) => debut + (6 - i) * JOUR).filter(d0 => d0 <= maintenant);
  const blocs = jours.map(d0 => {
    const cle = cleDuJour(d0);
    const dsJour = douleurs.filter(d => { const t = Number(lire(d, 'heure', 0)); return t >= d0 && t < d0 + JOUR; });
    let ss = seances.filter(s => { const t = Number(lire(s, 'debut', 0)); return t >= d0 && t < d0 + JOUR; }).sort((a, b) => Number(lire(b, 'debut', 0)) - Number(lire(a, 'debut', 0)));
    let ds = dsJour.filter(d => !lire(d, 'seance', ''));
    if (vue.filtre === 'etoile') { ss = ss.filter(s => lire(s, 'etoile', false)); ds = []; }
    if (vue.filtre === 'seances') ds = [];
    if (vue.filtre === 'corps' || vue.filtre === 'tests') ss = ss.filter(s => vue.filtre === 'tests' && String(lire(s, 'activite', '')) === 'tests');
    if (vue.filtre === 'tests') ds = [];
    // 1.1 : valeurs de tests notées hors d'une journée tests, et étapes des épisodes de blessure
    const ms = ['tout', 'tests'].includes(vue.filtre) ? mesures.filter(m => memeJour(Number(lire(m, 'date', 0)), d0)) : [];
    const es = ['tout', 'corps'].includes(vue.filtre) ? evenements.filter(e => memeJour(e.t, d0)) : [];
    const j = jourDe(cle);
    const aJour = !!j && (Number(lire(j, 'nuit', 0)) > 0 || Number(lire(j, 'forme', 0)) > 0);
    const vide = !ss.length && !ds.length && !ms.length && !es.length;
    if (vide && vue.filtre !== 'tout' && !(vue.filtre === 'corps' && (aJour || dsJour.length))) return null;
    const aujourdhui = cleDuJour(maintenant) === cle;
    return h('section.jour-fil', { 'data-jour': cle },
      h('button.tete-jour', { 'aria-label': C.monJourDe(date(d0, { weekday: 'long', day: 'numeric' })), on: { click: () => panneauJour(cle, nav.revenir) } },
        h('b', date(d0, { weekday: 'long', day: 'numeric' }), aujourdhui ? ` · ${C.aujourdhui}` : ''),
        signesDuJour(cle, dsJour) ?? h('span.petit', C.monJourVide)),
      vide ? h('span.petit.rien-fil', C.rien) : null,
      ...ss.map(entreeSeance), ...ds.map(entreeDouleur), ...es.map(entreeEpisode), ms.length ? entreeMesures(ms) : null);
  }).filter(x => x instanceof Node);

  const nbSeances = seances.filter(s => lire(s, 'fin', 0)).length;
  const temps = seances.filter(s => lire(s, 'fin', 0)).reduce((n, s) => n + duree(s), 0);
  const filtres = /** @type {Array<[Filtre, string]>} */ ([['tout', C.tout], ['etoile', '★'], ['seances', C.seances], ['corps', C.corps], ['tests', C.tests]]);
  const ajouter = () => panneau(C.ajouter, fermer => [h('div.lignes',
    h('button.ligne', { on: { click: () => { fermer(); nouvelleSeancePassee(racine, nav.revenir); } } }, picto(PICTOS.seances, { taille: 20 }), h('span.lib', C.seancePassee, h('span.petit', C.seancePasseeAide)), h('span.val', '›')),
    h('div.ligne', h('span.lib', C.bientot, h('span.petit', C.bientotAide))))]);

  return [
    h('header.entete', h('div.titres', h('h1.grand', C.titre), h('span.sous-titre', C.sousTitre)),
      h('button.icone', { 'aria-label': C.ajouter, on: { click: ajouter } }, '+')),
    h('div.contenu',
      h('div.nav-semaine',
        h('button.btn.petit-btn.fleche-nav', { 'aria-label': C.semainePrecedente, on: { click: () => { vue.decalage--; nav.revenir(); } } }, '‹'),
        h('span.resume-semaine', h('b', vue.decalage === 0 ? C.cetteSemaine : C.semaineDu(date(debut, { day: 'numeric', month: 'short' }))), h('span.petit', C.resume(nbSeances, hm(temps)))),
        vue.decalage < 0 ? h('button.btn.petit-btn.fleche-nav', { 'aria-label': C.semaineSuivante, on: { click: () => { vue.decalage++; nav.revenir(); } } }, '›') : h('span', { style: 'width:44px' })),
      h('div.filtres.serres', { role: 'group', 'aria-label': C.filtrer },
        ...filtres.map(([k, lib]) => h('button.puce', { 'aria-pressed': String(vue.filtre === k), 'aria-label': k === 'etoile' ? C.momentsForts : undefined, on: { click: () => { vue.filtre = k; nav.revenir(); } } }, lib))),
      ...(blocs.length ? blocs : [h('div.vide', picto(PICTOS.carnet, { taille: 28 }), h('strong', C.videTitre), h('span', vue.filtre === 'etoile' ? C.videEtoiles : C.vide))]),
      vue.decalage < 0 && h('button.btn.moyen', { on: { click: () => { vue.decalage = 0; nav.revenir(); } } }, C.revenirCetteSemaine))
  ];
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
