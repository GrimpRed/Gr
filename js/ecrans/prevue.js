// Une séance prévue (0.2, toile page 20) : sa fiche, « Une séance seule » (P4), et les gestes
// sur place de la carte du jour (Q254.1) : Déplacer · Modifier · Sauter (raison en puces).

import { boutonFiche, choisirExercice } from './bibliotheque.js';
import { h, afficher, panneau, message } from './dom.js';
import { T } from '../textes.js';
import * as coffre from '../stockage/coffre.js';
import { ajouter, changer, ensemble, supprimer } from '../session.js';
import { lire } from '../noyau/modele.js';
import { statut, seanceDe, etapesDe, minuit, plusJours, etatCycle, dureeHabituelle, prevuesEntre, MOMENTS } from '../noyau/plan.js';
import { hm } from '../noyau/calculs.js';
import { P, date, nomAct, nomPhase, mesSeances, prevuesDu, rondSource, sourceDe, titrePrevue, nomCycle, lettreAct, choixActivite, classeAct, mesPrevues } from './plancommun.js';
import { choisirCoach } from './assistant.js';
import { demarrerSeance } from './seance.js';
import { seancePassee } from './journal.js';
import { disciplinesDe } from './salles.js';
import { mesSites } from './falaise.js';
import { roue, nombres } from './roue.js';
import { texteEnParties, zoneParties, partirDe } from './parties.js';
import { enEtapes, lireParties, minutesDe, partiesDe, pourSemaine } from '../noyau/parties.js';
import { carteEtapes } from './programmeseance.js';
import { noterPrevue, ecranTours, panneauCompetition } from './competition.js';
import { formatDe } from '../noyau/competition.js';
import { ficheObjectif } from './cap.js';

/** @typedef {import('../noyau/modele.js').Element} Element */

const V = T.prevue;

/** AAAA-MM-JJ d'un instant (heure locale), pour un champ date. @param {number} t */
export const iso = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/** Minuit local d'un champ date. @param {string} v */
export const depuisIso = (v) => { const [a, m, j] = v.split('-').map(Number); return new Date(a, m - 1, j).getTime(); };

/**
 * Fiche d'une séance prévue : en-tête à la couleur de l'activité, source, consigne, étapes, plan B.
 * @param {HTMLElement} racine @param {string} id @param {() => void} retour @param {(id: string) => void} ouvrirSeance
 */
export function fichePrevue(racine, id, retour, ouvrirSeance) {
  const p = coffre.trouver(id);
  if (!p || lire(p, 'supprime', false)) { retour(); return; }
  const ici = () => fichePrevue(racine, id, retour, ouvrirSeance);
  const act = String(lire(p, 'activite', 'bloc'));
  const jour = Number(lire(p, 'jour', 0));
  const salle = coffre.trouver(String(lire(p, 'salle', '')));
  const seances = mesSeances();
  const st = statut(p, seances);
  const faite = seanceDe(p, seances);
  const etapes = etapesDe(p);
  const cycle = coffre.trouver(String(lire(p, 'cycle', '')));
  const ec = cycle ? etatCycle(cycle, prevuesDu(cycle), seances, jour) : null;
  const dh = dureeHabituelle(seances, act);
  const duree = Number(lire(p, 'duree', 0));
  const src = sourceDe(p);
  // 1.3 : une compétition à venir a un lieu écrit, un format, une catégorie et l'objectif qu'elle sert (Q385)
  const comp = act === 'competition';
  const objs = comp ? lire(p, 'objectifs', /** @type {string[]} */ ([])).map(i => coffre.trouver(i)).filter(o => o && !lire(o, 'supprime', false)).map(o => /** @type {Element} */ (o)) : [];
  const noter = async () => { const s = await noterPrevue(p); ecranTours(racine, s.id, () => seancePassee(racine, s.id, ici)); };
  afficher(racine, h('section.ecran', { 'data-ecran': `prevue:${id}` },
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('h1', V.titre),
      h('button.icone', { 'aria-label': V.options, on: { click: () => optionsPrevue(racine, p, ici, retour) } }, '⋯')),
    h('div.contenu',
      h('section.entete-act', { class: classeAct(act) },
        h('span.ligne-titre', lettreAct(act), h('b.lib', nomAct(act)), h('span.petit', [[date(jour, { weekday: 'long', day: 'numeric', month: 'short' }), V.moments[/** @type {'matin'} */ (String(lire(p, 'moment', '')))]?.toLowerCase() ?? ''].filter(Boolean).join(', '), salle ? String(lire(salle, 'nom', '')) : String(lire(p, 'lieu', ''))].filter(Boolean).join(' · '))),
        h('b.titre-act', titrePrevue(p)),
        comp ? h('span.petit', [T.competition.formats[formatDe(p)], String(lire(p, 'categorie', ''))].filter(Boolean).join(' · ')) : h('span.ligne-source', rondSource(p), h('span.petit', src.long)),
        cycle && ec && h('span.petit', V.semaineDuCycle(nomCycle(cycle), Number(lire(p, 'semaine', ec.semaine)) + 1, ec.semaines, nomPhase(String((/** @type {string[]} */ (lire(cycle, 'phases', []))[Number(lire(p, 'semaine', 0))] ?? ''))))),
        Boolean(duree || dh || lire(p, 'effort', 0)) && h('span.petit', [duree ? P.environ(duree) : dh ? V.dureeHabituelle(hm(dh)) : '', lire(p, 'effort', 0) ? V.effortVise(Number(lire(p, 'effort', 0))) : ''].filter(Boolean).join(' · ')),
        st === 'sautee' && h('span.petit', V.sauteeCar(String(lire(p, 'raisonSaut', '')))),
        st === 'passee' && h('span.petit', V.pasFaite),
        st === 'aujourdhui' && h('b', { style: 'font-size:calc(13px*var(--t))' }, V.aujourdhui)),
      lire(p, 'consigne', '') && h('section.carte', h('h2', V.consigne), h('span', { style: 'font-size:calc(15px*var(--t));line-height:1.45;white-space:pre-line' }, String(lire(p, 'consigne', '')))),
      objs.length > 0 && h('div.lignes', ...objs.map(o => h('button.ligne', { on: { click: () => ficheObjectif(racine, o.id, ici) } }, h('span.losange', '◎'), h('span.lib', String(lire(o, 'titre', '')), h('span.petit', T.competition.sert.toLowerCase())), h('span.val', '›')))),
      !comp && (partiesDe(p).length ? carteEtapes(p, ici) : h('section.carte', { style: 'gap:2px' }, h('h2', V.etapes),
        ...(etapes.length ? etapes.map(e => h('div.etape-coche', h('span.coche', { 'aria-hidden': 'true' }), h('span.lib', e), boutonFiche(e, ici))) : [h('span.petit', V.sansEtape)]))),
      lire(p, 'planB', '') && h('section.carte', h('h2', V.planB), h('span', { style: 'font-size:calc(15px*var(--t));line-height:1.45' }, String(lire(p, 'planB', ''))))),
    h('div.bas',
      faite
        ? h('button.btn', { on: { click: () => lire(faite, 'fin', 0) ? seancePassee(racine, faite.id, ici) : ouvrirSeance(faite.id) } }, V.voirSeance)
        : comp && st === 'passee' ? h('button.btn.principal', { on: { click: noter } }, T.competition.creer)
        : h('button.btn.principal', { on: { click: () => demarrerSeance(s => ouvrirSeance(s.id), p) } }, st === 'aujourdhui' ? V.commencer : V.commencerAutreJour))));
}

/** Le ⋯ d'une séance prévue. @param {HTMLElement} racine @param {Element} p @param {() => void} ici @param {() => void} retour */
function optionsPrevue(racine, p, ici, retour) {
  const st = statut(p, mesSeances());
  panneau(V.options, fermer => [h('div.lignes',
    h('button.ligne', { on: { click: () => { fermer(); editeurPrevue(racine, ici, { existante: p }); } } }, h('span.lib', P.modifier), h('span.val', '›')),
    h('button.ligne', { on: { click: () => { fermer(); deplacer(p, ici); } } }, h('span.lib', V.deplacer, h('span.petit', V.deplacerAide)), h('span.val', '›')),
    h('button.ligne', { on: { click: () => { fermer(); copier(p, ici); } } }, h('span.lib', V.copier, h('span.petit', V.copierAide)), h('span.val', '›')),
    st !== 'faite' && st !== 'en-cours' && h('button.ligne', { on: { click: async () => { fermer(); if (st === 'sautee') { await changer(p, { sautee: false, raisonSaut: '' }); ici(); } else sauter(p, ici); } } },
      h('span.lib', st === 'sautee' ? V.plusSautee : V.sauter), h('span.val', '›')),
    h('button.ligne', { on: { click: async () => { fermer(); const r = await supprimer([p]); retour(); message(V.supprimee, { annuler: async () => { await r(); retour(); } }); } } }, h('span.lib', { style: 'color:var(--echec-texte)' }, V.supprimer)))]);
}

/** Q63 : déplacer une séance prévue à un autre jour (seule cette séance bouge). @param {Element} p @param {() => void} apres */
export function deplacer(p, apres) {
  const jour = Number(lire(p, 'jour', 0));
  panneau(V.deplacer, fermer => {
    const c = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'date', value: iso(jour), 'aria-label': V.jour }));
    return [h('span.petit', V.deplacerAide), h('label.champ', V.jour, c),
      h('button.btn.principal', { on: { click: async () => {
        if (!c.value) return;
        await deplacerVers(p, depuisIso(c.value)); fermer(); message(V.deplacee); apres();
      } } }, T.enregistrer)];
  });
}

/** Déplace une prévue à un jour (minuit) ; elle garde ce jour même si son cycle change ensuite. @param {Element} p @param {number} jour */
export async function deplacerVers(p, jour) {
  const el = coffre.trouver(p.id) ?? p;
  await changer(el, { jour: minuit(jour), deplacee: true });
}

/** Q158 : copier une séance prévue vers une autre date. @param {Element} p @param {() => void} apres */
function copier(p, apres) {
  panneau(V.copier, fermer => {
    const c = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'date', value: iso(plusJours(Number(lire(p, 'jour', 0)), 7)), 'aria-label': V.jour }));
    return [h('span.petit', V.copierAide), h('label.champ', V.jour, c),
      h('button.btn.principal', { on: { click: async () => {
        if (!c.value) return;
        const garder = ['activite', 'titre', 'consigne', 'etapes', 'parties', 'planB', 'duree', 'effort', 'salle', 'source', 'coach', 'lieu', 'format', 'categorie', 'objectifs', 'bareme', 'importance', 'moment'];
        await ajouter('prevue', { ...Object.fromEntries(garder.map(k => [k, lire(p, k)]).filter(([, v]) => v !== undefined)), jour: depuisIso(c.value) });
        fermer(); message(V.copiee); apres();
      } } }, V.copierBtn)];
  });
}

/** Sauter une séance prévue, avec une raison en puces (K : Fatigue · Douleur · Temps · Pas de partenaire · Autre). @param {Element} p @param {() => void} apres */
export function sauter(p, apres) {
  panneau(V.sauter, fermer => [h('span.petit', V.raisonAide),
    h('div.filtres', ...V.raisons.map(r => h('button.puce', { on: { click: async () => { await changer(p, { sautee: true, raisonSaut: r }); fermer(); message(V.sauteeOk); apres(); } } }, r))),
    h('button.btn', { on: { click: async () => { await changer(p, { sautee: true, raisonSaut: '' }); fermer(); message(V.sauteeOk); apres(); } } }, V.sansRaison)]);
}

/**
 * « Une séance seule » (P4) ou modifier une séance prévue : jour, activité, source, titre, salle,
 * durée, consigne, étapes (une par ligne), plan B ; répéter n semaines pour une nouvelle.
 * @param {HTMLElement} racine @param {() => void} retour
 * @param {{existante?: Element, jour?: number}} [o]
 */
export function editeurPrevue(racine, retour, o = {}) {
  const p = o.existante;
  if (p && String(lire(p, 'activite', '')) === 'competition') { panneauCompetition('prevoir', { existante: p }, retour); return; }   // 1.3
  const v = (/** @type {string} */ k, /** @type {unknown} */ d) => p ? lire(p, k, d) : d;
  const etat = {
    jour: Number(v('jour', 0)) || o.jour || minuit(Date.now()), activite: String(v('activite', 'bloc')), source: String(v('source', 'moi')), coach: String(v('coach', '')),
    titre: String(v('titre', '')), salle: String(v('salle', '')), duree: Number(v('duree', 0)), effort: Number(v('effort', 0)), consigne: String(v('consigne', '')),
    etapes: etapesDe(p ?? { etapes: [] }).join('\n'), planB: String(v('planB', '')), repeter: 1, moment: String(v('moment', '')),
    // 1.6 : une séance neuve s'écrit en parties ; une séance en texte le reste, sauf si on la change
    parties: p ? partiesDe(p) : [], mode: /** @type {'parties'|'texte'} */ (p && !partiesDe(p).length && etapesDe(p).length ? 'texte' : 'parties')
  };
  const enTexte = () => etat.mode === 'texte' || etat.activite === 'tests';
  const zone = h('div', { style: 'display:flex;flex-direction:column;gap:12px' });
  const dessiner = () => {
    const salles = [...coffre.liste('salle').filter(s => disciplinesDe(s).includes(/** @type {any} */ (etat.activite))), ...(['bloc', 'voie'].includes(etat.activite) ? mesSites() : [])];
    const coach = coffre.trouver(etat.coach);
    const champ = (/** @type {string} */ lib, /** @type {HTMLElement} */ el) => h('label.champ', lib, el);
    const entree = (/** @type {'titre'|'consigne'|'etapes'|'planB'} */ k, /** @type {string} */ lib, multi = false) => {
      const el = /** @type {HTMLInputElement} */ (h(multi ? 'textarea.texte' : 'input.texte', { rows: multi ? 4 : undefined, maxlength: multi ? 2000 : 80, 'aria-label': lib, on: { input: (/** @type {Event} */ e) => { etat[k] = /** @type {HTMLInputElement} */ (e.target).value; } } }));
      el.value = etat[k];
      return champ(lib, el);
    };
    const jourEl = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'date', value: iso(etat.jour), 'aria-label': V.jour, on: { change: (/** @type {Event} */ e) => { const x = /** @type {HTMLInputElement} */ (e.target).value; if (x) { etat.jour = depuisIso(x); dessiner(); } } } }));
    zone.replaceChildren(...[
      champ(V.jour, jourEl),
      // 1.9 (PR10) : seulement quand une autre séance tombe ce jour-là
      (etat.moment || prevuesEntre(mesPrevues(), minuit(etat.jour), plusJours(minuit(etat.jour), 1)).some(x => x.id !== p?.id && !lire(x, 'sautee', false))) && h('div', { style: 'display:flex;flex-direction:column;gap:6px', 'data-nom': 'moment' }, h('span.etiquette', V.moment, h('span.petit', { style: 'font-weight:400;margin-left:6px' }, V.momentAide)), h('div.segments', { role: 'group', 'aria-label': V.moment }, ...MOMENTS.map(k => h('button', { 'aria-pressed': String(etat.moment === k), 'data-moment': k, on: { click: () => { etat.moment = etat.moment === k ? '' : k; dessiner(); } } }, V.moments[k])))),
      etat.activite !== 'tests' && choixActivite(etat.activite, a => { etat.activite = a; dessiner(); }, V.activite),
      h('div.lignes',
        h('button.ligne', { on: { click: () => choisirCoach(etat.source === 'coach' ? etat.coach : 'moi', id => { if (id === 'moi') { etat.source = 'moi'; etat.coach = ''; } else { etat.source = 'coach'; etat.coach = id; } dessiner(); }, true) } },
          h('span.lib', V.source), h('span.val', etat.source === 'coach' ? (coach ? String(lire(coach, 'nom', '')) : '?') : V.moi), h('span.val', '›')),
        salles.length > 0 && h('button.ligne', { on: { click: () => roue(V.salle, [{ valeurs: [{ v: '', t: V.aucuneSalle }, ...salles.map(s => ({ v: s.id, t: String(lire(s, 'nom', '')) }))], choix: etat.salle }], ([x]) => { etat.salle = String(x); dessiner(); }) } },
          h('span.lib', V.salle), h('span.val', salles.find(s => s.id === etat.salle) ? String(lire(/** @type {Element} */ (salles.find(s => s.id === etat.salle)), 'nom', '')) : V.aucuneSalle), h('span.val', '›')),
        h('button.ligne', { on: { click: () => roue(C2.dureeMin, [{ valeurs: [{ v: 0, t: '—' }, ...nombres(15, 240, 15, n => P.environ(n))], choix: etat.duree }], ([x]) => { etat.duree = Number(x); dessiner(); }) } },
          h('span.lib', C2.dureeMin), h('span.val', etat.duree ? P.environ(etat.duree) : '—'), h('span.val', '›')),
        etat.activite !== 'tests' && h('button.ligne', { on: { click: () => roue(T.recos.effortVise, [{ valeurs: [{ v: 0, t: '—' }, ...nombres(1, 10)], choix: etat.effort }], ([x]) => { etat.effort = Number(x); dessiner(); }) } },
          h('span.lib', T.recos.effortVise), h('span.val', etat.effort ? String(etat.effort) : '—'), h('span.val', '›')),
        !p && h('button.ligne', { on: { click: () => roue(V.repeter, [{ valeurs: nombres(1, 12, 1, V.repeterN), choix: etat.repeter }], ([x]) => { etat.repeter = Number(x); dessiner(); }) } },
          h('span.lib', V.repeter), h('span.val', V.repeterN(etat.repeter)), h('span.val', '›'))),
      entree('titre', V.titreChamp),
      entree('consigne', V.consigne, true),
      enTexte() && entree('etapes', C2.etapesUneParLigne, true),
      !enTexte() && zoneParties(etat.parties, { act: etat.activite, semaines: 1, phases: [] }, () => {}),
      !enTexte() && h('div.lignes', h('button.ligne', { 'data-nom': 'partir-de', on: { click: () => partirDe(etat.activite, undefined, undefined, g => { etat.titre = g.titre ?? ''; etat.consigne = g.consigne ?? ''; etat.planB = g.planB ?? ''; etat.duree = g.duree ?? 0; etat.parties = g.parties?.length ? pourSemaine(lireParties(g.parties), 0) : texteEnParties(etapesDe({ etapes: g.etapes })); dessiner(); }) } }, h('span.lib', T.parties.partirDe, h('span.petit', T.parties.partirAide)), h('span.val', '›')),
        h('button.ligne', { 'data-nom': 'en-texte', on: { click: () => { etat.etapes = enEtapes(etat.parties).join('\n'); etat.mode = 'texte'; dessiner(); } } }, h('span.lib', T.parties.enTexte, h('span.petit', T.parties.enTexteAide)), h('span.val', '›'))),
      enTexte() && etat.activite !== 'tests' && h('button.btn.tonal', { 'data-nom': 'en-parties', on: { click: () => { etat.parties = texteEnParties(etat.etapes.split('\n').map(x => x.trim()).filter(Boolean)); etat.mode = 'parties'; dessiner(); } } }, T.parties.enParties),
      enTexte() && etat.activite !== 'tests' && h('button.btn.tonal', { on: { click: () => choisirExercice(nom => { etat.etapes = [etat.etapes.trimEnd(), `« ${nom} »`].filter(Boolean).join('\n'); dessiner(); }) } }, T.biblio.dansPlan),
      entree('planB', C2.planB)
    ].filter(x => x instanceof Node));
  };
  dessiner();
  const enregistrer = async () => {
    const valeurs = { activite: etat.activite, source: etat.source, coach: etat.source === 'coach' ? etat.coach : '', titre: etat.titre.trim(), salle: etat.salle, duree: etat.duree, effort: etat.effort,
      consigne: etat.consigne.trim(), planB: etat.planB.trim(), ...(etat.moment || (p && lire(p, 'moment', '')) ? { moment: etat.moment } : {}) };
    const parties = enTexte() ? [] : etat.parties.filter(x => x.lignes.length);
    Object.assign(valeurs, { etapes: enTexte() ? etat.etapes.split('\n').map(x => x.trim()).filter(Boolean) : enEtapes(parties), ...(parties.length || (p && partiesDe(p).length) ? { parties } : {}), ...(!valeurs.duree && parties.length ? { duree: minutesDe(parties) } : {}) });
    if (p) {
      const el = coffre.trouver(p.id) ?? p;
      const jourChange = minuit(Number(lire(el, 'jour', 0))) !== minuit(etat.jour);
      await changer(el, { ...valeurs, jour: minuit(etat.jour), ...(jourChange ? { deplacee: true } : {}) });
      message(T.enregistrer + ' ✓');
    } else {
      await ensemble(async () => { for (let i = 0; i < etat.repeter; i++) await ajouter('prevue', { ...valeurs, jour: plusJours(etat.jour, 7 * i) }); });
      message(etat.repeter > 1 ? V.creees(etat.repeter) : V.cree);
    }
    retour();
  };
  afficher(racine, h('section.ecran',
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('h1', p ? V.modifierTitre : V.nouvelle)),
    h('div.contenu', zone),
    h('div.bas.rangee', h('button.btn', { on: { click: retour } }, T.cycle.annuler), h('button.btn.principal', { on: { click: enregistrer } }, p ? T.enregistrer : V.creer))));
}
const C2 = T.cycle;

/** Une ligne « séance prévue » (Semaine, Mois) : lettre, titre, jour · salle · durée, source, état. @param {Element} p @param {Element[]} seances @param {() => void} f */
export function lignePrevue(p, seances, f) {
  const act = String(lire(p, 'activite', 'bloc'));
  const st = statut(p, seances);
  const salle = coffre.trouver(String(lire(p, 'salle', '')));
  const duree = Number(lire(p, 'duree', 0));
  const infos = [[date(Number(lire(p, 'jour', 0)), { weekday: 'short' }), V.moments[/** @type {'matin'} */ (String(lire(p, 'moment', '')))]?.toLowerCase() ?? ''].filter(Boolean).join(' '), salle ? String(lire(salle, 'nom', '')) : String(lire(p, 'lieu', '')), duree ? P.environ(duree) : '', lire(p, 'planB', '') ? T.cycle.planBCourt : ''].filter(Boolean);
  const lib = { aujourdhui: P.aujourdhuiCourt, avenir: P.prevu, sautee: P.sautee, passee: P.passee, 'en-cours': P.enCours, faite: P.fait }[st];
  return h('button.ligne-fil.prevue', { class: st, on: { click: f } },
    lettreAct(act),
    h('span.corps-fil', h('b', titrePrevue(p)), h('span.petit', infos.join(' · '))),
    rondSource(p),
    h('span.etat-fil', { class: st }, lib),
    h('span.fleche', '›'));
}
