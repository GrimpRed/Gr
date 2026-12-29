// Carnet (D16, Q260 à Q262 ; 1.7, R48, toile page 33, Y7 à Y9 et Y35) : ce qui a été fait et vécu. Deux pages.
// Journal : la semaine en haut, qui se déplie sur 5, la plus récente d'abord ; seulement le passé. Dessous, un en-tête par jour
// (nuit et forme en petit) puis ses entrées : séances, compétitions, tests, douleurs, épisodes, journal de vie, moments forts.
// Un jour touché se lit seul ; touché encore, tout revient. Bilans (memoire.js) : par saison, ou toute la carrière.
// Moments forts : repérés par l'app (un toucher sur ★ les retire) ou marqués par l'athlète (Q262, Q381).

import { detailsSeance } from '../../mots/activites.js';
import { duree, hm, resume } from '../../noyau/calculs.js';
import { ecrire } from '../../noyau/capacites.js';
import { date, JOUR, lundi, plusJours } from '../../noyau/dates.js';
import { SORTES_ENTREE } from '../../noyau/memoire.js';
import { lire } from '../../noyau/modele.js';
import { monCarnet } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { lettreAct, majuscule } from '../commun/activite.js';
import { h, panneau, picto, PICTOS } from '../commun/dom.js';
import { barreFiltres, rienQue } from '../commun/filtres.js';
import { activiteDe, affiche, mesEntrees, mesEpisodes, nomAct, touteLaCarriere } from '../commun/mesdonnees.js';
import { barrePages, ICO } from '../commun/tuiles.js';
import { detailCompetition, nomCompetition } from '../competition/compcommun.js';
import { panneauCompetition } from '../competition/creer.js';
import { cleDuJour, jourDe, signesDuJour, zoneCote } from '../corps/jourcommun.js';
import { mesuresDe } from '../data/resultatstests.js';
import { ecrans } from '../registre.js';
import { passagesDe } from '../seance/passages.js';
import { pageBilans, vueMemoire } from './bilans.js';
import { calendrier, choisirJour, N_SEMAINES, panneauJour, vue } from './calendriercarnet.js';
import { lettreEntree, ligneEntree } from './entrees.js';
import { estRetire, ligneMoment, memoire, panneauRetires } from './moments.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {'tout'|'etoile'|'seances'|'corps'|'tests'|'vie'} Filtre */

const C = T.carnet;

/** @type {Filtre[]} */
const FILTRES_CARNET = ['tout', 'etoile', 'seances', 'corps', 'tests', 'vie'];

/**
 * @param {HTMLElement} racine
 * @param {{revenir: () => void, ouvrirSeance: (id: string) => void}} nav
 * @returns {HTMLElement[]}
 */
export function ongletCarnet(racine, nav) {
  const maintenant = Date.now(),
    n = vue.ouvert ? N_SEMAINES : 1;
  // au milieu de la semaine, puis son lundi : un changement d'heure ne décale rien
  const recente = lundi(lundi(maintenant) + (vue.decalage * 7 + 3) * JOUR),
    l0 = plusJours(recente, -7 * (n - 1)),
    l1 = plusJours(recente, 7);
  if (vue.jour && (vue.jour < l0 || vue.jour >= l1)) vue.jour = 0;
  const debut = vue.jour || l0,
    fin = vue.jour ? plusJours(vue.jour, 1) : l1;
  const X = T.memoire;
  const ajouter = () =>
    panneau(C.ajouter, fermer => {
      const ligneAjout = (
        /** @type {Node} */ ico,
        /** @type {string} */ lib,
        /** @type {string} */ sous,
        /** @type {() => void} */ f,
        /** @type {string} */ nom
      ) =>
        h(
          'button.ligne',
          {
            'data-nom': nom,
            on: {
              click: () => {
                fermer();
                f();
              }
            }
          },
          ico,
          h('span.lib', lib, h('span.petit', sous)),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        );
      return [
        h(
          'div.lignes',
          ligneAjout(
            h('span.lettre-act.bloc', picto(PICTOS.lancer, { taille: 15, plein: true, trait: 1.5 })),
            C.seancePassee,
            C.seancePasseeAide,
            () => ecrans.nouvelleSeancePassee(racine, nav.revenir),
            'ajout-seance'
          ),
          ligneAjout(
            h('span.lettre-act.jour', picto(PICTOS.lune, { taille: 15, trait: 2.2 })),
            C.unJour,
            C.unJourAide,
            () => choisirJour(nav.revenir),
            'ajout-jour'
          ),
          affiche('competition') &&
            ligneAjout(
              h('span.lettre-act.competition', '◆'),
              T.competition.titre,
              T.competition.apresCoupAide,
              () =>
                panneauCompetition('apres', {}, s => ecrans.ecranTours(racine, s.id, () => ecrans.seancePassee(racine, s.id, nav.revenir))),
              'ajout-competition'
            ),
          ...(affiche('journal') ? SORTES_ENTREE : []).map(s =>
            ligneAjout(lettreEntree(s), X.sortes[s], X.sortesAide[s], () => ecrans.editeurEntree(racine, s, nav.revenir), `ajout-${s}`)
          ),
          ligneAjout(
            h('span.lettre-act.douleur', '+'),
            T.sante.ouvrirEpisode,
            C.episodeAide,
            () => ecrans.editeurEpisode(racine, nav.revenir),
            'ajout-episode'
          )
        ),
        h('span.petit', C.ajouterAide)
      ];
    });
  const pages = /** @type {Array<[string, string]>} */ (Object.entries(C.pages));
  const tete = () =>
    h(
      'header.entete.avec-barre',
      // 1.11 (RS32) : venu d'un bilan, ‹ y ramène, au même mois ; la loupe revient ensuite
      vue.page === 'journal' && vue.retour
        ? h(
            'button.icone',
            {
              'aria-label': C.revenirBilans,
              'data-nom': 'revenir-bilans',
              on: {
                click: () => {
                  Object.assign(vue, { page: 'bilans', retour: false, decalage: 0, jour: 0 });
                  nav.revenir();
                }
              }
            },
            '‹'
          )
        : h(
            'button.icone',
            { 'aria-label': X.chercher, 'data-nom': 'chercher', on: { click: () => ecrans.ecranChercher(racine, nav.revenir) } },
            picto(PICTOS.loupe, { taille: 20, trait: 2.4 })
          ),
      h('div.titres', h('h1.grand', C.titre)),
      h('button.icone', { 'aria-label': C.ajouter, 'data-nom': 'ajouter-carnet', on: { click: ajouter } }, '+'),
      barrePages(C.pagesTitre, 'vues-carnet', pages, vue.page, k => {
        vue.page = /** @type {'journal'} */ (k);
        vue.retour = false;
        Object.assign(vueMemoire, { saison: 0, mois: '', tous: false });
        nav.revenir();
      })
    );
  if (vue.page === 'bilans')
    return [
      tete(),
      h(
        'div.contenu',
        { 'data-page': 'bilans' },
        ...pageBilans(racine, {
          revenir: nav.revenir,
          versSemaine: l => {
            const decalage = Math.round((l - lundi(maintenant)) / (7 * JOUR));
            Object.assign(vue, { page: 'journal', ouvert: false, jour: 0, retour: true, decalage });
            nav.revenir();
          }
        }).filter(x => x instanceof Node)
      )
    ];
  // Q246 : une semaine d'une autre année se déchiffre à la demande
  const annees = [...new Set([new Date(l0).getFullYear(), new Date(l1 - 1).getFullYear()])];
  if (annees.some(a => !coffre.anneeOuverte(a))) {
    const attente = h('p.aide', { role: 'status' }, T.attente);
    // 1.7.2 (AC23)
    Promise.all(annees.map(a => coffre.ouvrirAnnee(a)))
      .then(() => {
        if (attente.isConnected) nav.revenir();
      })
      .catch(() => {});
    return [tete(), h('div.contenu', attente)];
  }
  // les moments repérés par l'app regardent toute la carrière : ils arrivent dès que toutes les années sont ouvertes
  touteLaCarriere('.ecran[data-onglet="carnet"]', nav.revenir);
  const mem = coffre.estToutOuvert() ? memoire() : null;
  const moments = (mem?.moments ?? []).filter(m => m.app && m.sorte !== 'competition' && m.t >= debut && m.t < fin);
  const dans = (/** @type {number} */ t) => t >= debut && t < fin;
  const seances = coffre.liste('seance').filter(s => s.carnet === monCarnet() && dans(Number(lire(s, 'debut', 0))));
  const douleurs = coffre.liste('douleur').filter(d => d.carnet === monCarnet() && dans(Number(lire(d, 'heure', 0))));
  const ouvrir = (/** @type {Element} */ s) => () => ecrans.seancePassee(racine, s.id, nav.revenir);

  /** @param {Element} s */
  const entreeSeance = s => {
    const act = String(lire(s, 'activite', 'bloc'));
    const comp = act === 'competition';
    const salle = coffre.trouver(String(lire(s, 'salle', '')));
    const r = resume(s, passagesDe(s.id), coffre.trouver);
    const titre = comp
      ? `${T.competition.titre} · ${nomCompetition(s)}`
      : [nomAct(act), salle ? String(lire(salle, 'nom', '')) : '', lire(s, 'fin', 0) ? hm(duree(s)) : C.enCours]
          .filter(Boolean)
          .join(' · ');
    const details = [
      comp ? detailCompetition(s) : '',
      lire(s, 'falaise', false) ? T.falaise.falaise.toLowerCase() : '',
      (act === 'bloc' || act === 'voie') && r.passages ? C.essais(r.passages, r.ok) : '',
      r.meilleure ? C.meilleure(r.meilleure.eq) : '',
      act === 'tests' ? C.nValeurs(mesuresDe(s.id).length) : '',
      ...detailsSeance(s, activiteDe(act)),
      lire(s, 'effort', 0) ? C.effort(Number(lire(s, 'effort', 0))) : ''
    ]
      .filter(Boolean)
      .join(' · ');
    const etoile = comp ? Boolean(lire(s, 'fin', 0)) && !estRetire(`competition:${s.id}`) : Boolean(lire(s, 'etoile', false));
    return h(
      'button.entree-fil',
      { class: etoile ? 'forte' : '', on: { click: ouvrir(s) } },
      lettreAct(act),
      h(
        'span.corps-fil',
        h('b', titre),
        details && h('span.petit', details),
        lire(s, 'fin', 0) && !lire(s, 'bilanFait', false) && h('span.petit.a-completer', C.bilanACompleter),
        lire(s, 'appris', '') && h('span.citation', `« ${String(lire(s, 'appris', ''))} »`)
      ),
      etoile && h('span.etoile', { 'aria-label': C.momentFort }, '★'),
      h('span.fleche', { 'aria-hidden': 'true' }, '›')
    );
  };
  /** @param {Element} d */
  const entreeDouleur = d =>
    h(
      'div.entree-fil.douleur',
      h('span.lettre-act.douleur', picto(ICO.eclair, { taille: 15, plein: true, trait: 1.2 })),
      h(
        'span.corps-fil',
        h('b', C.douleur(zoneCote(d), Number(lire(d, 'intensite', 0)))),
        h('span.petit', lire(d, 'suiviDe', '') ? C.encoreMal : lire(d, 'passee', false) ? C.passee : C.horsSeance)
      )
    );

  const mesures = coffre
    .liste('mesure')
    .filter(m => m.carnet === monCarnet() && !lire(m, 'seance', '') && dans(Number(lire(m, 'date', 0))));
  const memeJour = (/** @type {number} */ t, /** @type {number} */ d0) => cleDuJour(t) === cleDuJour(d0);
  /** @type {Array<{t: number, titre: string, quoi: string, id: string}>} */
  const evenements = mesEpisodes()
    .flatMap(e => {
      const de = (/** @type {number} */ t, /** @type {string} */ quoi) => ({ t, titre: String(lire(e, 'titre', '')), quoi, id: e.id });
      return [
        de(Number(lire(e, 'debut', 0)), T.sante.debut),
        .../** @type {Array<{date: number, sorte: 'avis'}>} */ (lire(e, 'lignes', [])).map(l => de(l.date, T.sante.sortes[l.sorte] ?? '')),
        de(Number(lire(e, 'fin', 0)), T.sante.fin)
      ];
    })
    .filter(e => dans(e.t));
  /** @param {typeof evenements[number]} e */
  const entreeEpisode = e =>
    h(
      'button.entree-fil',
      { on: { click: () => ecrans.ficheEpisode(racine, e.id, nav.revenir) } },
      h('span.lettre-act.douleur', '+'),
      h('span.corps-fil', h('b', C.episode(T.sante.episode, e.titre)), h('span.petit', e.quoi)),
      h('span.fleche', { 'aria-hidden': 'true' }, '›')
    );
  /** @param {Element[]} ms */
  const entreeMesures = ms =>
    h(
      'button.entree-fil',
      { on: { click: () => ecrans.ecranCapacites(racine, nav.revenir, nav.ouvrirSeance) } },
      h('span.lettre-act.tests', 'T'),
      h(
        'span.corps-fil',
        h('b', C.nValeurs(ms.length)),
        h(
          'span.petit',
          ms.map(m => `${lire(m, 'test', '')} ${ecrire(Number(lire(m, 'valeur', 0)), String(lire(m, 'unite', '')))}`).join(' · ')
        )
      ),
      h('span.fleche', { 'aria-hidden': 'true' }, '›')
    );

  const vie = mesEntrees().filter(e => dans(Number(lire(e, 'date', 0))));
  const minuitDe = (/** @type {number} */ i) => {
    const d = new Date(debut);
    d.setDate(d.getDate() + i);
    return d.getTime();
  };
  const jours = Array.from({ length: 7 }, (_, i) => minuitDe(6 - i)).filter(d0 => d0 <= maintenant);
  if (vue.filtre === 'vie' && !affiche('journal')) vue.filtre = 'tout';
  /** @type {Record<Filtre, number>} */
  const combien = { tout: 0, etoile: 0, seances: 0, corps: 0, tests: 0, vie: 0 };
  const blocs = jours
    .map(d0 => {
      const cle = cleDuJour(d0),
        d1 = plusJours(d0, 1); // 1.7.1 (AC4) : un jour peut durer 23 ou 25 h
      const dsJour = douleurs.filter(d => {
        const t = Number(lire(d, 'heure', 0));
        return t >= d0 && t < d1;
      });
      const tousSs = seances
        .filter(s => {
          const t = Number(lire(s, 'debut', 0));
          return t >= d0 && t < d1;
        })
        .sort((a, b) => Number(lire(b, 'debut', 0)) - Number(lire(a, 'debut', 0)));
      /** Ce qu'un filtre garde de ce jour. @param {Filtre} f */
      const garde = f => {
        let ss = tousSs,
          ds = dsJour.filter(d => !lire(d, 'seance', ''));
        if (f === 'etoile') {
          ss = ss.filter(s =>
            String(lire(s, 'activite', '')) === 'competition'
              ? Boolean(lire(s, 'fin', 0)) && !estRetire(`competition:${s.id}`)
              : lire(s, 'etoile', false)
          );
          ds = [];
        }
        if (f === 'vie') {
          ss = [];
          ds = [];
        }
        if (f === 'seances') ds = [];
        if (f === 'corps' || f === 'tests') ss = ss.filter(s => f === 'tests' && String(lire(s, 'activite', '')) === 'tests');
        if (f === 'tests') ds = [];
        // 1.1 : valeurs de tests notées hors d'une journée tests, et étapes des épisodes de blessure
        const ms = ['tout', 'tests'].includes(f) ? mesures.filter(m => memeJour(Number(lire(m, 'date', 0)), d0)) : [];
        const es = ['tout', 'corps'].includes(f) ? evenements.filter(e => memeJour(e.t, d0)) : [];
        // 1.3 : le journal de vie et les moments forts repérés par l'app
        const vs = ['tout', 'vie', 'etoile'].includes(f)
          ? vie.filter(e => memeJour(Number(lire(e, 'date', 0)), d0) && (f !== 'etoile' || lire(e, 'etoile', false)))
          : [];
        const fs = ['tout', 'etoile'].includes(f) ? moments.filter(m => memeJour(m.t, d0)) : [];
        return { ss, ds, ms, es, vs, fs };
      };
      // 1.5.3 : combien de lignes chaque filtre montre (les valeurs de tests d'un jour font une ligne)
      for (const f of FILTRES_CARNET) {
        const g = garde(f);
        if (f === 'tout' && !g.ss.length && !g.ms.length && !g.es.length && !g.vs.length && !g.fs.length) continue;
        combien[f] += g.ss.length + g.ds.length + (g.ms.length ? 1 : 0) + g.es.length + g.vs.length + g.fs.length;
      }
      const { ss, ds, ms, es, vs, fs } = garde(vue.filtre);
      const j = jourDe(cle);
      const aJour = !!j && (Number(lire(j, 'nuit', 0)) > 0 || Number(lire(j, 'forme', 0)) > 0);
      // 1.5.1 (Red) : un jour sans séance ni entrée n'apparaît pas ; sa nuit, sa forme et ses douleurs se lisent avec « Corps »
      const vide = !ss.length && !ds.length && !ms.length && !es.length && !vs.length && !fs.length;
      if (vue.filtre === 'tout' && !ss.length && !ms.length && !es.length && !vs.length && !fs.length) return null;
      if (vide && !(vue.filtre === 'corps' && (aJour || dsJour.length))) return null;
      const aujourdhui = cleDuJour(maintenant) === cle;
      return h(
        'section.jour-fil',
        { 'data-jour': cle },
        h(
          'button.tete-jour',
          { 'aria-label': C.monJourDe(date(d0, { weekday: 'long', day: 'numeric' })), on: { click: () => panneauJour(cle, nav.revenir) } },
          h(
            'b',
            date(d0, { weekday: 'long', day: 'numeric', ...(vue.ouvert || vue.decalage ? { month: 'long' } : {}) }),
            aujourdhui ? ` · ${C.aujourdhui}` : ''
          ),
          signesDuJour(cle, dsJour) ?? h('span.petit', C.noter)
        ),
        vide ? h('span.petit.rien-fil', C.rien) : null,
        ...ss.map(entreeSeance),
        ...fs.map(m => ligneMoment(racine, m, nav.revenir, nav.ouvrirSeance)),
        ...vs.map(e => ligneEntree(racine, e, nav.revenir)),
        ...ds.map(entreeDouleur),
        ...es.map(entreeEpisode),
        ms.length ? entreeMesures(ms) : null
      );
    })
    .filter(x => x instanceof Node);

  const noms = { tout: C.tout, etoile: `★ ${C.momentsForts}`, seances: C.seances, corps: C.corps, tests: C.tests, vie: C.vie };
  const filtrer = (/** @type {string} */ k) => {
    vue.filtre = /** @type {Filtre} */ (k);
    nav.revenir();
  };
  const choix = (/** @type {Filtre} */ k) => ({ k, lib: noms[k], n: combien[k] });
  return [
    tete(),
    h(
      'div.contenu',
      calendrier(l0, l1, n, nav.revenir),
      barreFiltres({
        aria: C.filtrer,
        choix: FILTRES_CARNET.filter(k => k !== 'vie' || affiche('journal')).map(choix),
        choisi: vue.filtre,
        choisir: filtrer
      }),
      vue.filtre !== 'tout' && rienQue(noms[vue.filtre], combien.tout - combien[vue.filtre], () => filtrer('tout')),
      ...(blocs.length
        ? blocs
        : vue.jour
          ? [
              h(
                'section.carte.jour-vide-carnet',
                { 'data-nom': 'jour-vide' },
                h('b', majuscule(date(vue.jour, { weekday: 'long', day: 'numeric', month: 'long' }))),
                h('span', C.rienCeJour)
              )
            ]
          : [
              h(
                'div.vide',
                picto(PICTOS.carnet, { taille: 28 }),
                h('strong', C.videTitre),
                h('span', vue.filtre === 'etoile' ? C.videEtoiles : C.vide)
              )
            ]),
      vue.filtre === 'etoile' &&
        mem &&
        mem.otes.length > 0 &&
        h(
          'button.btn.petit-btn',
          { 'data-nom': 'retires', style: 'align-self:center', on: { click: () => panneauRetires(nav.revenir) } },
          X.retires(mem.otes.length)
        ),
      h(
        'button.btn',
        { 'data-nom': 'plus-passee', on: { click: () => (vue.jour ? ajouter() : ecrans.nouvelleSeancePassee(racine, nav.revenir)) } },
        vue.jour ? C.ajouterCeJour : C.ajouterPassee
      )
    )
  ];
}
