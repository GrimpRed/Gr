// Carnet (D16, Q260 à Q262, toile page 22, J1) : le fil daté de tout ce qui a été fait
// et vécu. Quatre zooms (1.3, Q261) : Semaine (ici), Saison, Année et Carrière (memoire.js).
// Semaine : un en-tête par jour avec Mon jour en petits signes (nuit, forme, douleur), puis les
// entrées du jour : séances, compétitions, tests, douleurs, épisodes, journal de vie, moments forts.
// Moments forts : repérés par l'app (un toucher sur ★ les retire) ou marqués par l'athlète (Q262, Q381).
// Filtres (1.5.3) : Tout · Séances, et derrière « Plus » : ★ Moments forts · Corps · Tests · Vie. ⌕ cherche dans tout le Carnet ; + ajoute (J4).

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
import { activiteDe, lettreAct, mesEpisodes, nomAct } from './plancommun.js';
import { detailsSeance } from '../noyau/activites.js';
import { ecrire } from '../noyau/capacites.js';
import { detailCompetition, ecranTours, nomCompetition, panneauCompetition } from './competition.js';
import { ecranChercher, editeurEntree, estRetire, lettreEntree, ligneEntree, ligneMoment, memoire, panneauRetires, versBilan, vueMemoire, vueResume } from './memoire.js';
import { SORTES_ENTREE } from '../noyau/memoire.js';
import { affiche, mesCycles, mesEntrees, touteLaCarriere } from './plancommun.js';

/** @typedef {import('../noyau/modele.js').Element} Element */
/** @typedef {'tout'|'etoile'|'seances'|'corps'|'tests'|'vie'} Filtre */

const C = T.carnet;
/** @type {Filtre[]} */
const FILTRES_CARNET = ['tout', 'etoile', 'seances', 'corps', 'tests', 'vie'];
/** La semaine affichée (décalage en semaines depuis celle-ci) et le filtre, gardés tant que l'app tourne. */
const vue = { zoom: /** @type {'semaine'|'saison'|'annee'|'carriere'} */ ('semaine'), decalage: 0, filtre: /** @type {Filtre} */ ('tout') };

/** @param {number} t @param {Intl.DateTimeFormatOptions} o */
const date = (t, o) => new Date(t).toLocaleDateString('fr-BE', o);

/**
 * @param {HTMLElement} racine
 * @param {{revenir: () => void, ouvrirSeance: (id: string) => void}} nav
 * @returns {HTMLElement[]}
 */
export function ongletCarnet(racine, nav) {
  const maintenant = Date.now();
  // au milieu de la semaine, puis son lundi : un changement d'heure ne décale rien
  const debut = lundi(lundi(maintenant) + (vue.decalage * 7 + 3) * JOUR);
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
  const vues = /** @type {const} */ (['semaine', 'saison', 'annee', 'carriere']);
  const tete = (/** @type {string} */ sous) => h('header.entete.avec-barre', h('div.titres', h('h1.grand', C.titre), h('span.sous-titre', sous)),
    h('button.icone', { 'aria-label': X.chercher, 'data-nom': 'chercher', on: { click: () => ecranChercher(racine, nav.revenir) } }, picto('M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16.2 16.2L21 21', { taille: 20, trait: 2.4 })),
    h('button.icone', { 'aria-label': C.ajouter, on: { click: ajouter } }, '+'),
    barrePages(X.vuesTitre, 'vues-carnet', vues.map(k => [k, X.vues[k]]), vue.zoom, k => { vue.zoom = /** @type {'semaine'} */ (k); vueMemoire.saison = 0; vueMemoire.annee = 0; nav.revenir(); }));
  if (vue.zoom !== 'semaine') return [tete(C.sousTitre), h('div.contenu', ...vueResume(vue.zoom, racine, {
    revenir: nav.revenir,
    versSemaine: l => { vue.zoom = 'semaine'; vue.decalage = Math.round((l - lundi(maintenant)) / (7 * JOUR)); nav.revenir(); },
    versAnnee: a => { vue.zoom = 'annee'; vueMemoire.annee = a; nav.revenir(); }
  }).filter(x => x instanceof Node).map(x => /** @type {HTMLElement} */ (x)))];
  // Q246 : une semaine d'une autre année se déchiffre à la demande
  const annees = [new Date(debut).getFullYear(), new Date(debut + 6 * JOUR).getFullYear()];
  if (annees.some(a => !coffre.anneeOuverte(a))) {
    Promise.all(annees.map(a => coffre.ouvrirAnnee(a))).then(nav.revenir);
    return [tete(C.sousTitre), h('div.contenu', h('p.aide', { role: 'status' }, T.attente))];
  }
  const fin = lundi(debut + 8 * JOUR);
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
    const cle = cleDuJour(d0);
    const dsJour = douleurs.filter(d => { const t = Number(lire(d, 'heure', 0)); return t >= d0 && t < d0 + JOUR; });
    const tousSs = seances.filter(s => { const t = Number(lire(s, 'debut', 0)); return t >= d0 && t < d0 + JOUR; }).sort((a, b) => Number(lire(b, 'debut', 0)) - Number(lire(a, 'debut', 0)));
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
        h('b', date(d0, { weekday: 'long', day: 'numeric' }), aujourdhui ? ` · ${C.aujourdhui}` : ''),
        signesDuJour(cle, dsJour) ?? h('span.petit', C.monJourVide)),
      vide ? h('span.petit.rien-fil', C.rien) : null,
      ...ss.map(entreeSeance), ...fs.map(m => ligneMoment(racine, m, nav.revenir, nav.ouvrirSeance)), ...vs.map(e => ligneEntree(racine, e, nav.revenir)), ...ds.map(entreeDouleur), ...es.map(entreeEpisode), ms.length ? entreeMesures(ms) : null);
  }).filter(x => x instanceof Node);

  const nbSeances = seances.filter(s => lire(s, 'fin', 0)).length;
  const temps = seances.filter(s => lire(s, 'fin', 0)).reduce((n, s) => n + duree(s), 0);
  const noms = { tout: C.tout, etoile: `★ ${C.momentsForts}`, seances: C.seances, corps: C.corps, tests: C.tests, vie: C.vie };
  const filtrer = (/** @type {string} */ k) => { vue.filtre = /** @type {Filtre} */ (k); nav.revenir(); };
  const choix = (/** @type {Filtre} */ k) => ({ k, lib: noms[k], n: combien[k] });
  return [
    tete(C.sousTitre),
    h('div.contenu',
      h('div.nav-semaine',
        h('button.btn.petit-btn.fleche-nav', { 'aria-label': C.semainePrecedente, on: { click: () => { vue.decalage--; nav.revenir(); } } }, '‹'),
        h('span.resume-semaine', h('b', vue.decalage === 0 ? C.cetteSemaine : C.semaineDu(date(debut, { day: 'numeric', month: 'short' }))), h('span.petit', C.resume(nbSeances, hm(temps)))),
        vue.decalage < 0 ? h('button.btn.petit-btn.fleche-nav', { 'aria-label': C.semaineSuivante, on: { click: () => { vue.decalage++; nav.revenir(); } } }, '›') : h('span', { style: 'width:44px' })),
      barreFiltres({ aria: C.filtrer, visibles: [choix('tout'), choix('seances')], plus: FILTRES_CARNET.filter(k => !['tout', 'seances'].includes(k) && (k !== 'vie' || affiche('journal'))).map(choix), choisi: vue.filtre, choisir: filtrer }),
      vue.filtre !== 'tout' && rienQue(noms[vue.filtre], combien.tout - combien[vue.filtre], () => filtrer('tout')),
      ...(blocs.length ? blocs : [h('div.vide', picto(PICTOS.carnet, { taille: 28 }), h('strong', C.videTitre), h('span', vue.filtre === 'etoile' ? C.videEtoiles : C.vide))]),
      vue.filtre === 'etoile' && mem && mem.otes.length > 0 && h('button.btn.petit-btn.discret', { 'data-nom': 'retires', on: { click: () => panneauRetires(nav.revenir) } }, X.retires(mem.otes.length)),
      vue.decalage < 0 && h('button.btn.moyen', { on: { click: () => { vue.decalage = 0; nav.revenir(); } } }, C.revenirCetteSemaine),
      versBilan(racine, nav.revenir, { periode: mesCycles().length ? 'cycle' : 'saison' }))
  ];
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
