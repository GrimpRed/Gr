// Bilan de séance (8/12/2026, repris dans Gᴿ) : résumé calculé, effort 1 à 10 en
// jauge vert → rouge (A'), demandé en tête (K3) ; la forme vient de Mon jour
// (5 niveaux, D3 modifiée du 20/12) et se change d'un toucher ; compléter les
// passages, projets à retenter, ce que j'ai appris (santé), pour la prochaine fois,
// ce que l'activité note en plus (1.4.1 : distance, dénivelé, un nombre à soi), changer l'activité. Tout est facultatif.

import { changeable, estGrimpe } from '../../noyau/activites.js';
import { hm, peutReprendre, premiereReussite, resume } from '../../noyau/calculs.js';
import { date, heureCourte } from '../../noyau/dates.js';
import { bilanLigne, numeroDe } from '../../noyau/falaise.js';
import { lire } from '../../noyau/modele.js';
import { monCarnet, seanceEnCours } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { classeAct, lettreAct } from '../commun/activite.js';
import { afficher, h, panneau, PICTOS } from '../commun/dom.js';
import { activiteDe, nomAct } from '../commun/mesdonnees.js';
import { nomDuBloc } from '../commun/tuile.js';
import { carteResultatsComp, ligneClassement, nomCompetition } from '../competition/compcommun.js';
import { cleDuJour, jourDe, panneauForme } from '../corps/jourcommun.js';
import { nomPrecis } from '../corps/zones.js';
import { carteResultats } from '../data/resultatstests.js';
import { carteJournee, carteStyles, journeeDe } from '../lieux/journeefalaise.js';
import { carteProposition } from '../lieux/projet.js';
import { questionBilan } from './rattacher.js';
import { panneauDouleur } from './douleur.js';
import { carteEnGros, compteur } from './engros.js';
import { carteForce } from './force.js';
import { ligneLieu } from './lieubilan.js';
import { passagesDe } from './passages.js';
import {
  champNote,
  changerActivite,
  corrigerHeures,
  dessinerJauge,
  ecrire,
  ecrireAppris,
  ecrirePhrase,
  ligneFin,
  lignePassage,
  projetsZone,
  reprendre
} from './piecesbilan.js';
import { avancementDe, cartePrevuFait } from './programmeseance.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */

const B = T.bilan;

/**
 * @param {HTMLElement} racine
 * @param {string} id
 * @param {() => void} retour
 * @param {{unParUn?: () => void}} [o] une séance passée peut aussi se noter bloc par bloc
 */
export function ecranBilan(racine, id, retour, o = {}) {
  const seance = coffre.trouver(id);
  if (!seance) {
    retour();
    return;
  }
  const act = String(lire(seance, 'activite', 'bloc'));
  const comp = act === 'competition'; // 1.3
  const ps = passagesDe(id);
  const r = resume(seance, ps, coffre.trouver);
  const salle = coffre.trouver(String(lire(seance, 'salle', '')));
  /**
   * @type {{effort: number, appris: string, prochaineFois: string, distance: string, denivele: string, nombre: string, causes:
   * Record<string, string>, ressentis: Record<string, string>, projets: Record<string, boolean>}}
   */
  const etat = {
    effort: Number(lire(seance, 'effort', 0)),
    appris: String(lire(seance, 'appris', '')),
    prochaineFois: String(lire(seance, 'prochaineFois', '')),
    distance: String(lire(seance, 'distance', '')),
    denivele: String(lire(seance, 'denivele', '')),
    nombre: String(lire(seance, 'nombre', '')),
    causes: {},
    ressentis: {},
    projets: {}
  };
  // 1.7.1 (AC3) : ce qui était choisi ou écrit et pas encore enregistré (app reverrouillée, fermée) revient
  const garde = coffre.brouillonBilan(id);
  // 1.2 : la journée de falaise (Q358) et les « à vue ou flash » restés sans réponse (Q353)
  const falaise = Boolean(lire(seance, 'falaise', false));
  const journee = journeeDe(seance);
  /** @type {Record<string, string>} */
  const styles = {};
  // 1.5.1 (N7) : compter par cote, ce qui n'a pas été noté bloc par bloc
  const grimpe = act === 'bloc' || act === 'voie',
    gros = grimpe ? compteur(seance, garde?.gros) : null,
    toutEnGros = ps.every(p => lire(p, 'enGros', false));
  const mesProjets = coffre.liste('projet').filter(p => p.carnet === monCarnet());

  if (garde) {
    Object.assign(etat, garde.etat);
    Object.assign(styles, garde.styles);
    if (falaise) Object.assign(journee, garde.journee);
  }

  // effort : jauge A'
  const jauge = h('div.boites', { role: 'radiogroup', 'aria-label': B.effort, style: 'grid-template-columns:repeat(10,1fr);gap:4px' });

  /** @type {BilanOuvert} */
  const O = {
    racine,
    id,
    retour,
    get o() {
      return o;
    },
    seance,
    act,
    comp,
    ps,
    salle,
    etat,
    falaise,
    journee,
    styles,
    gros,
    mesProjets,
    jauge,
    get styleDe() {
      return styleDe;
    },
    get echoues() {
      return echoues;
    },
    get okPanneau() {
      return okPanneau;
    },
    get nomAppris() {
      return nomAppris;
    },
    get quitte() {
      return quitte;
    },
    set quitte(v) {
      quitte = v;
    }
  };
  dessinerJauge(O);

  // forme : celle de Mon jour, le jour de la séance ; un toucher la change
  const jour = jourDe(cleDuJour(Number(lire(seance, 'debut', Date.now()))));
  const forme = jour ? Number(lire(jour, 'forme', 0)) : 0;

  // compléter les passages
  // Q31 : le plus récent en haut
  const aPreciser = [...ps]
    .reverse()
    .filter(p => !lire(p, 'enGros', false))
    .filter(p => (lire(p, 'resultat') === 'echec' && !lire(p, 'cause', '')) || (lire(p, 'resultat') === 'ok' && !lire(p, 'ressenti', '')));
  /** Q154 : « flash », « à vue » ou « après travail » sur la première réussite d'un bloc. @param {Element} p */
  const styleDe = p => {
    const b = String(lire(p, 'bloc', ''));
    if (!b || lire(p, 'resultat') !== 'ok') return '';
    const li = coffre.trouver(b);
    if (li?.type === 'ligne') {
      const bl = bilanLigne(
        li,
        coffre.liste('passage').filter(x => lire(x, 'bloc') === b && x.carnet === p.carnet)
      );
      if (numeroDe(p)) return ''; // 1.5 : une grande voie se lit longueur par longueur
      return bl.style && bl.quand === Number(lire(p, 'heure', 0)) ? T.falaise.etats[bl.style].replace('✓', '').trim() : '';
    }
    const pr = premiereReussite(coffre.liste('passage').filter(x => lire(x, 'bloc') === b && x.carnet === p.carnet));
    return pr && pr.heure === Number(lire(p, 'heure', 0)) ? T.seance.styles[pr.style] : '';
  };
  const premieres = ps.filter(p => styleDe(p));

  // projets à retenter : les blocs échoués de la séance
  const echoues = [...new Set(ps.filter(p => lire(p, 'resultat') === 'echec' && lire(p, 'bloc', '')).map(p => String(lire(p, 'bloc'))))];
  for (const idb of echoues)
    etat.projets[idb] = garde?.etat.projets[idb] ?? Boolean(mesProjets.find(p => lire(p, 'bloc') === idb && lire(p, 'actif', false)));

  const okPanneau = (/** @type {() => void} */ f) => h('button.btn.principal', { 'data-nom': 'ok-bilan', on: { click: f } }, B.ok);

  const nomAppris = comp ? T.competition.ressenti : B.appris;

  // 1.4.1 (Ac4) : ce que l'activité note en plus de la durée et de l'effort
  const note = activiteDe(act);

  const notes = [
    note?.distance && champNote(O, 'distance', T.activites.champs.distance),
    note?.denivele && champNote(O, 'denivele', T.activites.champs.denivele),
    note?.nombre && champNote(O, 'nombre', note.nombre + (note.unite ? ` (${note.unite})` : ''))
  ].filter(Boolean);

  /** 1.5.1 (AU3) : après un panneau (forme, douleur), l'écran se redessine ; ce qui est déjà choisi ou écrit est gardé. */
  const garderEtRevenir = async () => {
    await ecrire(O, Boolean(lire(seance, 'bilanFait', false)));
    ecranBilan(racine, id, retour, o);
  };
  /** @param {boolean} fait */
  const enregistrer = async fait => {
    await ecrire(O, fait);
    retour();
  };

  // 1.7.1 (AC3) : après chaque geste, ce qui a changé part dans le brouillon chiffré ; « Enregistrer » l'efface
  let quitte = false;
  const photo = () => JSON.stringify({ v: 1, etat, styles, journee: falaise ? journee : {}, gros: gros?.enAttente() ?? null });
  let vu = photo();
  const suivre = () =>
    setTimeout(() => {
      if (quitte || !ecran.isConnected) {
        for (const ev of ['click', 'input']) document.removeEventListener(ev, suivre);
        return;
      }
      const x = photo();
      if (x !== vu) {
        vu = x;
        void coffre.garderBilan(id, { ...JSON.parse(x), date: Date.now() });
      }
    }, 0);
  const debut = Number(lire(seance, 'debut', 0)),
    finT = Number(lire(seance, 'fin', 0));
  /** @type {string[]} */
  const etapes = lire(seance, 'etapes', []);
  const av = avancementDe(seance),
    faitesEt = av
      ? av.l.filter(x => x.ok).length +
        /** @type {number[]} */ (lire(seance, 'etapesFaites', [])).filter(i => i >= av.l.length && i < etapes.length).length
      : /** @type {number[]} */ (lire(seance, 'etapesFaites', [])).filter(i => i < etapes.length).length;
  const prevue = coffre.trouver(String(lire(seance, 'prevue', '')));
  const douleurs = coffre.liste('douleur').filter(d => lire(d, 'seance') === id);

  const chiffre = (/** @type {string} */ v, /** @type {string} */ l) => h('span.chiffre-act', h('b', v), h('span', l));
  const ecran = h(
    'section.ecran',
    h(
      'header.entete',
      h('button.icone', { 'aria-label': T.retour, on: { click: () => enregistrer(Boolean(lire(seance, 'bilanFait', false))) } }, '‹'),
      h('h1', B.titreCourt)
    ),
    h(
      'div.contenu',
      // Q72 : on a fini trop tôt
      !lire(seance, 'groupe', '') &&
        peutReprendre(seance) &&
        !seanceEnCours() &&
        h(
          'button.ligne-rappels',
          { on: { click: () => reprendre(O) } },
          h('b', { style: 'flex:1' }, B.reprendre),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        ),
      // 1.7 (C6) : l'en-tête aubergine, l'activité dans sa pastille
      h(
        'section.entete-act',
        { class: classeAct(act) },
        h(
          'span.ligne-titre',
          lettreAct(act),
          h('b.lib', date(debut, { weekday: 'long', day: 'numeric', month: 'long' })),
          comp
            ? h('span.petit', finT ? `${heureCourte(debut)} – ${heureCourte(finT)}` : '')
            : h(
                'button.btn.petit-btn',
                { 'aria-label': B.heures, on: { click: () => corrigerHeures(O) } },
                `${heureCourte(debut)} – ${finT ? heureCourte(finT) : '…'} ✎`
              )
        ),
        comp ? h('b.titre-act', nomCompetition(seance)) : !estGrimpe(act) && act !== 'tests' && h('b.titre-act', nomAct(act)),
        h(
          'div.chiffres-act',
          chiffre(hm(r.duree), B.duree),
          (act === 'bloc' || act === 'voie') && chiffre(`${r.ok} / ${r.passages}`, B.reussis),
          r.meilleure && chiffre(r.meilleure.eq, falaise && act === 'voie' ? T.falaise.meilleure : B.meilleureCourt),
          // 0.2 : « Plan : n étapes sur N » (Q75 repris)
          etapes.length > 0 && chiffre(`${faitesEt} / ${etapes.length}`, B.etapesCourt)
        ),
        (salle || prevue) &&
          h(
            'span.petit',
            [salle ? String(lire(salle, 'nom', '')) : '', prevue ? String(lire(prevue, 'titre', '')) || nomAct(act) : '']
              .filter(x => x && !(comp && x === nomCompetition(seance)))
              .join(' · ')
          )
      ),
      act === 'tests' && carteResultats(id),
      comp && carteResultatsComp(id),
      comp && ligneClassement(id),
      lire(seance, 'finAuto', false) &&
        h('div.rappel', { style: 'padding:10px 12px' }, h('span', comp ? T.competition.finAuto : falaise ? T.falaise.finAuto : B.finAuto)),
      questionBilan(coffre.trouver(id), garderEtRevenir),
      // K3 : l'effort en tête du bilan ; la forme est celle de Mon jour
      h(
        'section.carte',
        h('h2', B.effort),
        jauge,
        h('div', { style: 'display:flex;justify-content:space-between', class: 'petit' }, h('span', B.tresFacile), h('span', B.maximal))
      ),
      cartePrevuFait(seance),
      carteForce(seance, garderEtRevenir),
      gros && toutEnGros && carteEnGros(gros),
      grimpe &&
        !ps.length &&
        o.unParUn &&
        h(
          'div.lignes',
          h(
            'button.ligne',
            {
              'data-nom': 'un-par-un',
              on: {
                click: async () => {
                  await ecrire(O, false);
                  o.unParUn?.();
                }
              }
            },
            h('span.lib', T.enGros.unParUn, h('span.petit', T.enGros.unParUnAide)),
            h('span.fleche', { 'aria-hidden': 'true' }, '›')
          )
        ),
      carteProposition(
        echoues,
        i => {
          const x = coffre.trouver(i);
          return x ? nomDuBloc(x) : '';
        },
        garderEtRevenir
      ),
      falaise && carteStyles(ps, styles),
      falaise && carteJournee(journee, act === 'bloc' ? 'bloc' : 'voie'),
      notes.length > 0 &&
        h(
          'section.carte',
          { 'data-nom': 'ce-que-jai-fait' },
          h('h2', T.activites.ceQueJaiFait),
          h('div.rangee', { style: 'align-items:flex-end' }, ...notes)
        ),
      // Q154 : les premières réussites de la séance, avec flash, à vue ou après travail
      premieres.length > 0 &&
        h(
          'section.carte',
          { style: 'gap:6px' },
          h('h2', B.premieres),
          ...premieres.map(p => {
            const b = coffre.trouver(String(lire(p, 'bloc', '')));
            return h(
              'div',
              { style: 'display:flex;align-items:center;gap:10px;font-size:calc(15px*var(--t));min-height:32px' },
              h('span', { style: 'flex:1;font-weight:600' }, b ? nomDuBloc(b) : ''),
              h('span.pilule-style', styleDe(p))
            );
          })
        ),
      // tout est facultatif : une ligne par chose, avec ce qui est déjà noté
      h(
        'section.carte',
        { 'data-nom': 'pour-finir' },
        h('h2', B.pourFinir),
        // 1.14 (B50) : sans lieu, les cotes ne se lisent pas ; c'est donc la première chose à dire
        grimpe && !salle && finT > 0 && ligneLieu(O),
        aPreciser.length > 0 &&
          ligneFin(
            O,
            'completer',
            'M4 6l1.500 1.500L8 5M4 12l1.500 1.500L8 11M4 18l1.500 1.500L8 17M11 6h9M11 12h9M11 18h9',
            B.completer,
            () => B.aPreciser(aPreciser.filter(p => !etat.causes[p.id] && !etat.ressentis[p.id]).length),
            fini =>
              panneau(B.completer, fermer => [
                h('div.a-completer', ...aPreciser.map(x => lignePassage(O, x))),
                okPanneau(() => {
                  fermer();
                  fini();
                })
              ])
          ),
        echoues.length > 0 &&
          ligneFin(
            O,
            'projets',
            PICTOS.bloc,
            B.projets,
            () => B.nCoches(Object.values(etat.projets).filter(Boolean).length),
            fini =>
              panneau(B.projets, fermer => [
                h('p.petit', { style: 'margin:0' }, B.projetsAide),
                projetsZone(O),
                okPanneau(() => {
                  fermer();
                  fini();
                })
              ])
          ),
        // 1.11 (RS25) : des passages notés un par un : une ligne ici ; sinon, la grille est ouverte plus haut
        gros &&
          !toutEnGros &&
          ligneFin(
            O,
            'en-gros',
            PICTOS.progres,
            T.enGros.titre,
            () => T.enGros.enPlus,
            fini =>
              panneau(T.enGros.titre, fermer => [
                h('p.petit', { style: 'margin:0' }, T.enGros.aide),
                gros.zone,
                h('p.petit', { style: 'margin:0' }, T.enGros.compte),
                okPanneau(() => {
                  fermer();
                  fini();
                })
              ])
          ),
        ligneFin(
          O,
          'prochaine',
          'M4 12h15M13 6l6 6-6 6',
          B.prochaineFois,
          () => etat.prochaineFois.trim() || B.unePhrase,
          x => ecrirePhrase(O, x)
        ),
        ligneFin(
          O,
          'appris',
          'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.500 11c.6.500 1 1.200 1 2h5c0-.8.4-1.500 1-2A6 6 0 0 0 12 3z',
          nomAppris,
          () => etat.appris.trim() || B.prive,
          x => ecrireAppris(O, x)
        ),
        ligneFin(
          O,
          'douleur',
          PICTOS.douleur,
          T.seance.douleur,
          () =>
            douleurs.length
              ? douleurs
                  .map(
                    d =>
                      `${nomPrecis(String(lire(d, 'zone', 'autre')), String(lire(d, 'detail', ''))).toLowerCase()} ${lire(d, 'intensite', 0)}/10`
                  )
                  .join(', ')
              : String(lire(seance, 'douleurDepart', '')) === 'aucune'
                ? B.aucuneAuDepart
                : B.aNoter,
          () => panneauDouleur(id, garderEtRevenir, finT || debut)
        ),
        ligneFin(
          O,
          'forme',
          'M3 12h4l2-6 4 12 2.500-6H21',
          B.forme,
          () => (forme ? T.jour.formes[/** @type {'1'} */ (String(forme))] : T.jour.pasNotee),
          () => panneauForme(cleDuJour(debut), garderEtRevenir)
        ),
        grimpe && salle && finT > 0 && ligneLieu(O),
        changeable(seance) &&
          ligneFin(
            O,
            'changer-activite',
            'M7 4v15M4 7l3-3 3 3M17 20V5M14 17l3 3 3-3',
            T.activites.changer,
            () => nomAct(act),
            () => changerActivite(O)
          )
      )
    ),
    h(
      'div.bas.rangee',
      h('button.btn', { on: { click: () => enregistrer(false) } }, B.plusTard),
      h('button.btn.principal', { on: { click: () => enregistrer(true) } }, T.enregistrer)
    )
  );
  afficher(racine, ecran);
  for (const ev of ['click', 'input']) document.addEventListener(ev, suivre);
}

/**
 * Un bilan ouvert : la séance, ce qui est déjà choisi, et de quoi le garder.
 * @typedef {{
 *   racine: HTMLElement,
 *   id: string,
 *   retour: () => void,
 *   o: {unParUn?: () => void},
 *   seance: Element,
 *   act: string,
 *   comp: boolean,
 *   ps: import('../../noyau/modele.js').Element[],
 *   salle: import('../../noyau/modele.js').Element | undefined,
 * etat: { effort: number; appris: string; prochaineFois: string; distance: string; denivele: string; nombre: string; causes:
 * Record<string, string>; ressentis: Record<string, string>; projets: Record<string, boolean>; },
 *   falaise: boolean,
 * journee: { meteo: string[]; temperature: number | null; humidite: number | null; rocher: string; avec: string[]; confiance: number;
 * peau: string; },
 *   styles: { [x: string]: string; },
 *   gros: { zone: HTMLElement; enregistrer: () => Promise<void>; enAttente: () => import('../../noyau/engros.js').Ligne[] | null; } | null,
 *   mesProjets: import('../../noyau/modele.js').Element[],
 *   jauge: HTMLElement,
 *   styleDe: (p: import('../../noyau/modele.js').Element) => string,
 *   echoues: string[],
 *   okPanneau: (f: () => void) => HTMLElement,
 *   nomAppris: string,
 *   quitte: boolean,
 * }} BilanOuvert
 */
