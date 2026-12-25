// « Construire un cycle » (Q252, Q252b, toile page 20, P5 à P7) : les 7 étapes de Grimpe
// (Départ, Objectif, Jours, Phases, Séances, Feux verts, Récapitulatif), toutes facultatives
// et dans l'ordre qu'on veut (les points en haut ; Passer et Suivant en bas, Q254.5).
// Quatre départs, dont le programme d'un coach (source notée, son texte gardé tel quel).
// Alertes jamais bloquantes. Rien n'est écrit avant « Créer le cycle ».
// Aussi : la fiche du cycle (un ✎ par étape), les modèles et le choix d'un coach.

import { h, afficher, panneau, message, picto } from './dom.js';
import { T } from '../textes.js';
import * as coffre from '../stockage/coffre.js';
import { ajouter, changer, supprimer, monCarnet } from '../session.js';
import { lire } from '../noyau/modele.js';
import { lundi, JOUR } from '../noyau/calculs.js';
import { COMMUNE } from '../noyau/echelles.js';
import * as PL from '../noyau/plan.js';
import { RESSENTIS, ressentiDe } from '../noyau/coachs.js';
import { gabaritParDefaut, REPERES, MODELES_APP } from '../noyau/modeles.js';
import { rapprocher, traduire } from '../noyau/activites.js';
import { activitesProposees, classeAct, couleurAct, initialeAct, lettreAct, mesActivites, sousObjectif, C, P, date, jourMois, nomAct, nomPhase, mesSeances, mesReussites, mesPrevues, mesCycles, mesCoachs, mesModeles, prevuesDu, sourceDe, rondSource, bandePhases, nomCycle } from './plancommun.js';
import { iso } from './prevue.js';
import { coteDepart, segLieu } from './falaise.js';
import { colonneTaux, roue, nombres } from './roue.js';
import { panneauDecaler } from './decaler.js';
import { septJours, ICO } from './tuiles.js';
import { partager } from '../adaptateurs/fichiers.js';
import { ecranFinCycle, rouvrir } from './fincycle.js';
import { champDate } from './champdate.js';
import { decisionsDe } from '../noyau/recos.js';

/** @typedef {import('../noyau/modele.js').Element} Element */
/** @typedef {import('../noyau/plan.js').Brouillon} Brouillon */
/** @typedef {import('../noyau/plan.js').Gabarit} Gabarit */
/** @typedef {import('../noyau/plan.js').Feu} Feu */

const JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const JOURS3 = ['Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.', 'Dim.'];

/**
 * Choisir un coach (ou « Moi ») ; « + Nouveau coach » le crée. Les coachs sont une donnée de
 * l'athlète (Q231) ; leurs périodes et leur fiche sont dans Moi › Coachs (1.4).
 * @param {string} choisi id du coach, ou 'moi' @param {(id: string) => void} fini @param {boolean} [avecMoi]
 */
export function choisirCoach(choisi, fini, avecMoi = false) {
  panneau(C.choisirCoach, fermer => {
    const zone = h('div', { style: 'display:flex;flex-direction:column;gap:10px' });
    const liste = () => zone.replaceChildren(h('div.lignes',
      avecMoi && h('button.ligne', { 'aria-pressed': String(choisi === 'moi'), on: { click: () => { fermer(); fini('moi'); } } }, h('span.rond-source.moi', 'M'), h('span.lib', T.prevue.moi), choisi === 'moi' && h('span.val', '✓')),
      ...mesCoachs().map(c => h('button.ligne', { 'aria-pressed': String(choisi === c.id), on: { click: () => { fermer(); fini(c.id); } } },
        h('span.rond-source.coach', String(lire(c, 'nom', '?')).slice(0, 1).toUpperCase()), h('span.lib', String(lire(c, 'nom', ''))), choisi === c.id && h('span.val', '✓'))),
      h('button.ligne', { on: { click: nouveau } }, h('span.lib', C.nouveauCoach), h('span.val', '›'))));
    const nouveau = () => {
      const nom = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'text', maxlength: 60, 'aria-label': C.nomCoach, autocomplete: 'off' }));
      zone.replaceChildren(h('label.champ', C.nomCoach, nom), h('div.rangee', h('button.btn', { on: { click: liste } }, C.annuler),
        h('button.btn.principal', { on: { click: async () => { if (!nom.value.trim()) return; const c = await ajouter('coach', { nom: nom.value.trim(), depuis: Date.now() }); fermer(); fini(c.id); } } }, C.ajouterCoach)));
      nom.focus();
    };
    liste();
    return [zone];
  });
}

/** Petit « ▸ Pourquoi ? » qui s'ouvre sur place. @param {string} texte */
function pourquoi(texte) {
  const corps = h('p.petit', { style: 'margin:4px 0 0;line-height:1.45', hidden: true }, texte);
  const b = h('button.btn-pourquoi', { 'aria-expanded': 'false', on: { click: () => { corps.hidden = !corps.hidden; b.setAttribute('aria-expanded', String(!corps.hidden)); b.firstChild && (b.firstChild.textContent = corps.hidden ? '▸ ' : '▾ '); } } }, h('span', '▸ '), C.pourquoi);
  return h('div.pourquoi', b, corps);
}

/** Les modèles proposés : les miens (reçus compris) puis ceux de l'app. */
function tousModeles() {
  return [...mesModeles().map(m => ({ id: m.id, nom: String(lire(m, 'nom', '')), sous: lire(m, 'recu', false) ? C.recuDe(String(lire(m, 'auteur', ''))) : P.nSemaines(Number(lire(m, 'semaines', 0))), el: m, app: false })),
    ...MODELES_APP.map(m => ({ id: m.id, nom: m.nom, sous: C.deLApp, el: /** @type {Element|undefined} */ (undefined), app: true }))];
}
/** Valeurs d'un modèle (élément ou modèle de l'app). @param {string} id */
function valeursModele(id) {
  const app = MODELES_APP.find(m => m.id === id);
  if (app) return /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (app));
  const m = coffre.trouver(id);
  return m ? Object.fromEntries(Object.entries(m.champs).map(([k, c]) => [k, c.v])) : null;
}

/**
 * L'assistant. Sans `cycle`, il crée un cycle ; avec, il le modifie (Q51 : les séances à venir
 * suivent, celles déjà faites ne bougent pas).
 * @param {HTMLElement} racine @param {() => void} retour
 * @param {{cycle?: Element, etape?: number, depart?: Brouillon['depart'], modele?: string, regler?: (b: Brouillon) => void, apres?: () => Promise<void>, reprendre?: boolean}} [o]
 *   1.5.3 : `reprendre` rouvre ce qui était commencé
 *   1.5 : `regler` préremplit (une recommandation), `apres` n'est appelé que si on enregistre
 */
export function assistant(racine, retour, o = {}) {
  const existant = o.cycle;
  // 1.0 (Q311) : un cycle « à construire » (posé par « Construire la saison ») se remplit avec les 4 départs
  const remplir = Boolean(existant && lire(existant, 'aConstruire', false));
  const seances = mesSeances();
  // le cycle précédent : le dernier qui commence avant celui-ci (ou avant tout, pour un nouveau), déjà rempli
  const avant = remplir && existant ? Number(lire(existant, 'debut', 0)) : Infinity;
  const precedent = mesCycles().filter(c => c.id !== existant?.id && !lire(c, 'aConstruire', false) && Number(lire(c, 'debut', 0)) < avant).at(-1);
  /** @type {Brouillon} */
  let b = existant ? PL.brouillonDe(existant) : PL.brouillonDe({}, { depart: o.depart ?? 'zero', source: o.depart === 'coach' ? 'coach' : 'moi', jours: PL.joursHabituels(seances, Date.now(), a => activitesProposees().some(x => x.cle === a)) });
  if (existant) b.feux = /** @type {Feu[]} */ (structuredClone(lire(existant, 'feux', [])));
  if (!existant && o.modele) appliquerModele(o.modele);
  if (!existant && o.depart === 'coach' && !b.coach) b.coach = mesCoachs().at(-1)?.id ?? '';
  o.regler?.(b);
  // 1.5.3 (R37) : ce qui est commencé se garde à chaque changement ; pas pour une recommandation, qui se rouvre toute seule
  const cleB = existant?.id ?? '', gardable = !o.regler && !o.apres, commence = gardable ? coffre.lesBrouillons()[cleB] : undefined;
  const etat = { etape: o.etape ?? 0, vues: new Set(existant ? [0, 1, 2, 3, 4, 5] : []), pinceau: /** @type {string} */ ('construction'), semaine: 0, aussiModele: false, change: Boolean(o.regler) };

  /** Ce que garde un cycle à construire, quel que soit le départ (Q311) : dates, phases, objectifs, nom, feux. */
  const gardeRemplir = () => remplir && existant ? { debut: b.debut, semaines: b.semaines, phases: [...b.phases], objectifs: [...b.objectifs], nom: b.nom,
    exceptions: {}, ...(b.feux.length ? { feux: b.feux } : {}) } : {};
  /** @param {string} id */
  function appliquerModele(id) {
    const v = valeursModele(id);
    if (!v) return;
    const garde = { debut: b.debut, source: b.source, coach: b.coach, texteCoach: b.texteCoach || String(v.texteCoach ?? '') };
    b = PL.brouillonDe(v, { ...garde, depart: 'modele', modele: id, nom: String(v.nom ?? ''), ...gardeRemplir() });
  }
  const dePrecedent = () => {
    if (!precedent) return;
    const debut = Math.max(PL.prochainLundi(), PL.finCycle(precedent));
    // ses jours et ses séances viennent avec sa source (un programme de coach reste le sien)
    b = PL.brouillonDe(precedent, { depart: 'precedent', debut, nom: '', ...gardeRemplir() });
  };

  const ici = () => dessiner();
  const reprendre = () => {
    if (!commence) return;
    b = structuredClone(commence.b); etat.etape = commence.etape; etat.vues = new Set(commence.vues); etat.aussiModele = Boolean(commence.aussiModele); etat.change = true;
  };
  let prevu = false, quitte = false;
  /** Après le geste en cours : le brouillon part avec ce qu'on vient de changer. */
  const garder = () => {
    if (!gardable || prevu || !etat.change) return;
    prevu = true;
    queueMicrotask(() => { prevu = false; if (!quitte) void coffre.garderBrouillon(cleB, { v: 1, b, etape: etat.etape, vues: [...etat.vues], aussiModele: etat.aussiModele, date: Date.now() }); });
  };
  const oublier = () => { quitte = true; return gardable ? coffre.garderBrouillon(cleB, null) : Promise.resolve(); };
  const quitter = () => {
    if (!etat.change) { retour(); return; }
    panneau(C.abandonner, fermer => [h('p', { style: 'margin:0;line-height:1.45' }, gardable ? C.quitterAide : C.abandonnerAide),
      gardable && h('button.btn.principal', { 'data-nom': 'garder-brouillon', on: { click: () => { fermer(); retour(); } } }, C.garderBrouillon),
      h('div.rangee', h('button.btn', { on: { click: fermer } }, C.continuer), h('button.btn.danger', { 'data-nom': 'jeter-brouillon', on: { click: async () => { fermer(); await oublier(); retour(); } } }, C.abandonnerOui))]);
  };
  const aller = (/** @type {number} */ n) => { etat.etape = Math.max(0, Math.min(6, n)); ici(); };
  const marquer = () => { etat.change = true; garder(); };

  // ---- les étapes ----
  const champTexte = (/** @type {'nom'|'objectif'|'filRouge'} */ k, /** @type {string} */ lib, /** @type {string} */ aide, max = 120) => {
    const el = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'text', maxlength: max, placeholder: aide, 'aria-label': lib, on: { input: (/** @type {Event} */ e) => { b[k] = /** @type {HTMLInputElement} */ (e.target).value; marquer(); } } }));
    el.value = b[k];
    return h('label.champ', lib, el);
  };

  const etapeDepart = () => {
    const coach = coffre.trouver(b.coach);
    // 1.5.3 (R33) : le calendrier reste ouvert ; à sa fermeture, le champ montre le lundi retenu
    const quandDebut = h('span.petit', { role: 'status' }), direDebut = () => { quandDebut.textContent = C.lundiRetenu(date(b.debut, { day: 'numeric', month: 'long', year: 'numeric' })); };
    const debutEl = champDate({ valeur: b.debut, aria: C.debut, nom: 'debut-cycle', repos: PL.prochainLundi, change: t => { b.debut = lundi(t); marquer(); direDebut(); }, fini: el => { el.value = iso(b.debut); } });
    direDebut();
    const texte = /** @type {HTMLTextAreaElement} */ (h('textarea.texte', { rows: 5, maxlength: 4000, 'aria-label': C.texteCoach, on: { input: (/** @type {Event} */ e) => { b.texteCoach = /** @type {HTMLTextAreaElement} */ (e.target).value; marquer(); } } }));
    texte.value = b.texteCoach;
    const choisirDepart = (/** @type {Brouillon['depart']} */ d) => {
      marquer();
      if (d === 'precedent') { dePrecedent(); }
      else if (d === 'coach') { b.depart = 'coach'; b.source = 'coach'; if (!b.coach) b.coach = mesCoachs().at(-1)?.id ?? ''; }
      else { b.depart = d; if (b.source === 'coach' && d !== 'modele') b.source = 'moi'; }
      ici();
    };
    return [
      remplir && existant && h('p.petit', { style: 'margin:0', 'data-nom': 'remplir-garde' }, C.remplirGarde(P.du(jourMois(b.debut), jourMois(PL.plusJours(b.debut, 7 * b.semaines - 1))), b.semaines, [...new Set(b.phases)].map(nomPhase).join(', '))),
      (!existant || remplir) && h('div.boites.departs', { role: 'group', 'aria-label': C.etapes[0] },
        ...(/** @type {const} */ (['zero', 'modele', 'precedent', 'coach'])).map(d => h('button.boite.depart', { 'aria-pressed': String(b.depart === d), disabled: d === 'precedent' && !precedent, on: { click: () => choisirDepart(d) } },
          h('b', C.departs[d][0]), h('span.petit', d === 'precedent' && !precedent ? C.pasDePrecedent : C.departs[d][1])))),
      b.depart === 'modele' && (!existant || remplir) && h('section.carte', { style: 'gap:6px' }, h('h2', C.lesModeles),
        h('div.lignes.lignes-plates', ...tousModeles().map(m => h('button.ligne', { 'aria-pressed': String(b.modele === m.id), on: { click: () => { marquer(); appliquerModele(m.id); ici(); } } },
          h('span.lib', m.nom, h('span.petit', m.sous)), h('span.val', b.modele === m.id ? '✓' : '›'))))),
      (b.depart === 'coach' || b.source === 'coach') && h('section.carte', { style: 'gap:10px' }, h('h2', C.departs.coach[0]),
        h('div.lignes.lignes-plates', h('button.ligne', { on: { click: () => choisirCoach(b.coach, id => { b.coach = id; b.source = 'coach'; marquer(); ici(); }) } },
          coach && h('span.rond-source.coach', String(lire(coach, 'nom', '?')).slice(0, 1).toUpperCase()),
          h('span.lib', C.coach), h('span.val', coach ? String(lire(coach, 'nom', '')) : C.coachAucun), h('span.val', '›'))),
        h('label.champ', C.texteCoach, texte), h('p.petit', { style: 'margin:0' }, C.texteCoachAide)),
      h('div', { style: 'display:flex;flex-direction:column;gap:10px' },
        champTexte('nom', C.nom, C.nomAide, 60),
        h('label.champ', C.debut, debutEl), quandDebut,
        h('div.lignes', h('button.ligne', { on: { click: () => roue(C.duree, [{ valeurs: nombres(1, 16, 1, C.semaines), choix: b.semaines }], ([n]) => { b.semaines = Number(n); b.phases = PL.ajusterPhases(b.phases, b.semaines); etat.semaine = Math.min(etat.semaine, b.semaines - 1); marquer(); ici(); }) } },
          h('span.lib', C.duree), h('span.val', C.semaines(b.semaines)), h('span.val', '›')))),
      pourquoi(C.pourquoiDepart)
    ];
  };

  // 0.3 : l'étape Objectif rattache le cycle aux objectifs de Cap (facultatif, plusieurs possibles)
  const objectifsCap = () => coffre.liste('objectif').filter(x => x.carnet === monCarnet() && !lire(x, 'abandonne', false) && (!Number(lire(x, 'atteintLe', 0)) || b.objectifs.includes(x.id)))
    .sort((x, y) => (Number(lire(x, 'echeance', 0)) || 9e15) - (Number(lire(y, 'echeance', 0)) || 9e15));
  const etapeObjectif = () => [
    h('section.carte', { style: 'gap:6px', 'data-nom': 'objectifs-cap' }, h('h2', C.objectifsCap), h('p.petit', { style: 'margin:0' }, C.objectifsCapAide),
      objectifsCap().length
        ? h('div.lignes.lignes-plates', ...objectifsCap().map(x => h('button.ligne', { role: 'switch', 'aria-checked': String(b.objectifs.includes(x.id)), on: { click: () => {
            b.objectifs = b.objectifs.includes(x.id) ? b.objectifs.filter(i => i !== x.id) : [...b.objectifs, x.id]; marquer(); ici(); } } },
            h('span.lib', String(lire(x, 'titre', '')), h('span.petit', sousObjectif(x))), h('span.interrupteur', { 'aria-hidden': 'true' }))))
        : h('p.aide', C.aucunObjectifCap)),
    champTexte('objectif', C.objectif, C.objectifAide, 200),
    champTexte('filRouge', C.filRouge, C.filRougeAide, 120),
    pourquoi(C.pourquoiObjectif)
  ];

  const etapeJours = () => [
    h('p.petit', { style: 'margin:0' }, C.joursAide),
    h('section.carte.jours-cycle', { style: 'gap:0' },
      ...JOURS.map((nom, j) => {
        const liste = b.jours[String(j)] ?? [];
        return h('div.ligne-jour-cycle', h('b', nom),
          h('div.puces-act', { role: 'group', 'aria-label': nom }, ...activitesProposees(Object.values(b.jours).flat()).map(x => x.cle).map(a => h('button.puce-act', { class: classeAct(a), 'aria-pressed': String(liste.includes(a)), 'aria-label': `${nom} : ${nomAct(a)}`,
            on: { click: () => { const l = b.jours[String(j)] ?? []; b.jours[String(j)] = l.includes(a) ? l.filter(x => x !== a) : [...l, a].slice(0, 4); marquer(); ici(); } } }, initialeAct(a)))));
      })),
    h('b', C.parSemaine(PL.seancesParSemaine(b.jours))),
    pourquoi(C.pourquoiJours)
  ];

  const etapePhases = () => [
    h('p.petit', { style: 'margin:0' }, C.phasesAide),
    h('div.legende-phases', { role: 'group', 'aria-label': C.etapes[3] }, ...PL.PHASES.map(p => h('button.puce-phase', { class: p, 'aria-pressed': String(etat.pinceau === p), on: { click: () => { etat.pinceau = p; ici(); } } }, nomPhase(p)))),
    h('div.semaines-phases', ...b.phases.map((p, i) => h('button.case-phase', { class: p, 'aria-label': `S${i + 1} : ${nomPhase(p)}`, on: { click: () => { b.phases[i] = /** @type {any} */ (etat.pinceau); marquer(); ici(); } } }, h('b', `S${i + 1}`), h('span', C.phasesCourt[/** @type {'base'} */ (p)] ?? '')))),
    h('button.btn.tonal', { on: { click: () => { b.phases = PL.phasesParDefaut(b.semaines); marquer(); ici(); } } }, C.phasesDefaut),
    pourquoi(C.pourquoiPhases)
  ];

  const etapeSeances = () => {
    const w = Math.min(etat.semaine, b.semaines - 1);
    const ph = b.phases[w] ?? '';
    const duJour = [];
    for (let j = 0; j < 7; j++) for (const a of b.jours[String(j)] ?? []) duJour.push({ j, a, g: PL.gabaritDe(b, w, j, a, gabaritParDefaut) });
    return [
      h('div.semaines-choix', { role: 'group', 'aria-label': C.etapes[4] }, ...b.phases.map((p, i) => h('button.puce', { class: `phase-${p}`, 'aria-pressed': String(i === w), on: { click: () => { etat.semaine = i; ici(); } } }, `S${i + 1}`))),
      h('div.ligne-titre-carte', h('b', `S${w + 1} · ${nomPhase(ph)}`), h('span.petit', C.parSemaine(duJour.length))),
      ph && h('div.rappel', { style: 'padding:10px 12px' }, h('span', C.conseil(nomPhase(ph), REPERES[ph] ?? ''))),
      duJour.length
        ? h('div.lignes', ...duJour.map(x => h('button.ligne', { on: { click: () => editerGabarit(w, x.j, x.a) } },
            lettreAct(x.a),
            h('span.lib', h('b', JOURS3[x.j]), ` · ${x.g.titre || nomAct(x.a)}`, h('span.petit', [C.nEtapes(PL.etapesDe(x.g).length), x.g.duree ? P.environ(x.g.duree) : '', x.g.planB ? C.planBCourt : '', b.exceptions[PL.cleException(w, x.j, x.a)] ? C.pourCetteSemaine(w + 1) : ''].filter(Boolean).join(' · '))),
            h('span.val', '›'))))
        : h('p.aide', C.sansJour),
      h('p.petit', { style: 'margin:0' }, C.seancesAide),
      pourquoi(C.pourquoiSeances)
    ];
  };

  /** Modifier la séance d'une semaine : pour toute la phase, ou cette semaine seulement. @param {number} w @param {number} j @param {string} a */
  const editerGabarit = (w, j, a) => {
    const ph = b.phases[w] ?? '';
    const g = PL.gabaritDe(b, w, j, a, gabaritParDefaut);
    const ex = Boolean(b.exceptions[PL.cleException(w, j, a)]);
    const v = { titre: g.titre ?? '', consigne: g.consigne ?? '', etapes: PL.etapesDe(g).join('\n'), planB: g.planB ?? '', duree: g.duree ?? 0, seule: ex };
    panneau(C.seanceDe(JOURS[j], nomAct(a)), fermer => {
      const ch = (/** @type {'titre'|'consigne'|'etapes'|'planB'} */ k, /** @type {string} */ lib, multi = false) => {
        const el = /** @type {HTMLInputElement} */ (h(multi ? 'textarea.texte' : 'input.texte', { rows: multi ? 5 : undefined, maxlength: multi ? 2000 : 80, 'aria-label': lib, on: { input: (/** @type {Event} */ e) => { v[k] = /** @type {HTMLInputElement} */ (e.target).value; } } }));
        el.value = v[k];
        return h('label.champ', lib, el);
      };
      const memes = b.phases.map((p, i) => p === ph ? i + 1 : 0).filter(Boolean);
      const portee = h('div.boites.portee', { style: 'grid-template-columns:1fr 1fr', role: 'group', 'aria-label': C.etapes[4] });
      const dessinerPortee = () => portee.replaceChildren(
        h('button.boite.boite-fin', { 'aria-pressed': String(!v.seule), on: { click: () => { v.seule = false; dessinerPortee(); } } }, h('b', C.pourToute(nomPhase(ph))), h('span.petit', memes.map(k => `S${k}`).join(', '))),
        h('button.boite.boite-fin', { 'aria-pressed': String(v.seule), on: { click: () => { v.seule = true; dessinerPortee(); } } }, h('b', C.pourCetteSemaine(w + 1)), h('span.petit', C.pourCetteSemaineAide)));
      dessinerPortee();
      const dureeEl = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'number', min: 0, max: 600, inputmode: 'numeric', value: v.duree ? String(v.duree) : '', 'aria-label': C.dureeMin }));
      return [ch('titre', C.titreSeance), ch('etapes', C.etapesUneParLigne, true), ch('consigne', C.consigne, true), ch('planB', C.planB), h('label.champ', C.dureeMin, dureeEl), portee,
        h('button.btn.principal', { on: { click: () => {
          /** @type {Gabarit} */
          const n = { titre: v.titre.trim(), consigne: v.consigne.trim(), etapes: v.etapes.split('\n').map(x => x.trim()).filter(Boolean), planB: v.planB.trim(), duree: Math.max(0, Math.min(600, Number(dureeEl.value) || 0)) };
          if (v.seule) b.exceptions[PL.cleException(w, j, a)] = n;
          else { b.seances[PL.cleGabarit(ph, j, a)] = n; delete b.exceptions[PL.cleException(w, j, a)]; }
          marquer(); fermer(); ici();
        } } }, T.enregistrer)];
    });
  };

  const etapeFeux = () => {
    const ajouterCote = () => {
      const f = { discipline: /** @type {'bloc'|'voie'} */ ('bloc'), cote: '6A', blocs: 3, lieu: /** @type {'salle'|'falaise'} */ ('salle'), taux: 0 };
      panneau(C.feuCote, fermer => {
        const zone = h('div', { style: 'display:flex;flex-direction:column;gap:10px' });
        const d = () => zone.replaceChildren(
          h('div.segments', { role: 'group', 'aria-label': C.discipline }, ...(/** @type {const} */ (['bloc', 'voie'])).map(x => h('button', { 'aria-pressed': String(f.discipline === x), on: { click: () => { f.discipline = x; f.cote = coteDepart(x, f.cote); d(); } } }, nomAct(x)))),
          segLieu(f.lieu, l => { f.lieu = l; d(); }),
          h('div.lignes',
            h('button.ligne', { on: { click: () => roue(C.cote, [{ valeurs: COMMUNE[f.discipline].map(c => ({ v: c, t: c })), choix: f.cote }], ([c]) => { f.cote = String(c); d(); }) } }, h('span.lib', C.cote), h('span.val', f.cote), h('span.val', '›')),
            h('button.ligne', { on: { click: () => roue(C.combien, [{ valeurs: nombres(1, 20), choix: f.blocs }], ([n]) => { f.blocs = Number(n); d(); }) } }, h('span.lib', C.combien), h('span.val', String(f.blocs)), h('span.val', '›')),
            h('button.ligne', { 'data-nom': 'taux', on: { click: () => roue(T.stats.tauxTitre, [colonneTaux(f.taux)], ([v]) => { f.taux = Number(v); d(); }, { aide: T.stats.tauxAide }) } }, h('span.lib', T.stats.tauxTitre), h('span.val', f.taux ? `${f.taux} %` : T.stats.tauxSans), h('span.val', '›'))),
          h('p.petit', { style: 'margin:0' }, C.feuCoteTexte(f.blocs, f.cote, f.discipline, f.lieu, f.taux)),
          h('button.btn.principal', { on: { click: () => { b.feux.push({ type: 'cote', ...f, cote: coteDepart(f.discipline, f.cote) }); marquer(); fermer(); ici(); } } }, T.enregistrer));
        d();
        return [zone];
      });
    };
    const ajouterObjectif = () => panneau(C.feuObjectif, fermer => {
      const l = objectifsCap().filter(x => !b.feux.some(f => f.type === 'objectif' && f.objectif === x.id));
      return [h('p.petit', { style: 'margin:0' }, C.feuObjectifAide),
        l.length ? h('div.lignes', ...l.map(x => h('button.ligne', { on: { click: () => { b.feux.push({ type: 'objectif', objectif: x.id }); if (!b.objectifs.includes(x.id)) b.objectifs.push(x.id); marquer(); fermer(); ici(); } } },
          h('span.lib', String(lire(x, 'titre', '')), h('span.petit', sousObjectif(x))), h('span.val', '›')))) : h('p.aide', C.aucunObjectifCap)];
    });
    const ajouterTexte = () => panneau(C.feuTexte, fermer => {
      const t = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'text', maxlength: 200, 'aria-label': C.critere }));
      return [h('label.champ', C.critere, t), h('button.btn.principal', { on: { click: () => { if (!t.value.trim()) return; b.feux.push({ type: 'texte', texte: t.value.trim() }); marquer(); fermer(); ici(); } } }, T.enregistrer)];
    });
    return [
      h('p.petit', { style: 'margin:0' }, C.feuxAide),
      b.feux.length ? h('div.lignes', ...b.feux.map((f, i) => h('div.ligne', h('span.lib', texteFeu(f)),
        h('button.btn.petit-btn', { style: 'border-width:1px', 'aria-label': `${C.retirer} : ${texteFeu(f)}`, on: { click: () => { b.feux.splice(i, 1); marquer(); ici(); } } }, C.retirer)))) : h('p.aide', C.aucunFeu),
      h('div.rangee', h('button.btn.tonal', { on: { click: ajouterCote } }, C.feuCote), h('button.btn.tonal', { on: { click: ajouterTexte } }, C.feuTexte)),
      h('button.btn.tonal', { 'data-nom': 'feu-objectif', on: { click: ajouterObjectif } }, C.feuObjectif),
      pourquoi(C.pourquoiFeux)
    ];
  };

  const etapeRecap = () => {
    const prevues = PL.seancesDuBrouillon(b, gabaritParDefaut);
    const fin = PL.plusJours(b.debut, 7 * b.semaines);
    const autres = mesPrevues().filter(p => existant ? lire(p, 'cycle', '') !== existant.id : true)
      .map(p => ({ jour: Number(lire(p, 'jour', 0)), activite: String(lire(p, 'activite', '')) })).filter(p => p.jour >= b.debut && p.jour < fin);
    const alertes = PL.alertesPlan([...prevues.map(p => ({ jour: p.jour, activite: p.activite })), ...autres], b);
    const chevauche = mesCycles().filter(c => c.id !== existant?.id && PL.genreCycle(c) !== 'passe' && Number(lire(c, 'debut', 0)) < fin && PL.finCycle(c) > b.debut);
    const coach = coffre.trouver(b.coach);
    const jours = JOURS3.map((n, j) => (b.jours[String(j)] ?? []).length ? `${n} ${(b.jours[String(j)] ?? []).map(a => nomAct(a).toLowerCase()).join(', ')}` : '').filter(Boolean).join(' · ');
    return [
      h('section.carte.recap', { style: 'gap:6px' },
        h('b.titre-recap', b.nom.trim() || C.sansNom),
        h('span.petit', [b.source === 'coach' ? P.source.coachLong(coach ? String(lire(coach, 'nom', '')) : P.sansNomCoach) : P.source.moi, P.du(jourMois(b.debut), date(fin - JOUR, { day: 'numeric', month: 'short', year: 'numeric' })), P.nSemaines(b.semaines)].join(' · ')),
        bandePhases(b.phases),
        h('span', { style: 'font-size:calc(14px*var(--t))' }, C.joursLigne(jours)),
        h('span', { style: 'font-size:calc(14px*var(--t))' }, C.recapSeances(prevues.length)),
        b.objectif && h('span', { style: 'font-size:calc(14px*var(--t))' }, `${P.sert} ${b.objectif}`),
        b.objectifs.length > 0 && h('span', { style: 'font-size:calc(14px*var(--t))' }, `${P.sert} ${b.objectifs.map(i => coffre.trouver(i)).filter(Boolean).map(x => String(lire(/** @type {Element} */ (x), 'titre', ''))).join(' · ')}`),
        b.feux.length > 0 && h('span', { style: 'font-size:calc(14px*var(--t))' }, P.feuxVerts(String(b.feux.length)))),
      h('section.carte', { style: 'gap:6px' }, h('h2', C.alertesTitre),
        ...(alertes.length || chevauche.length
          ? [...alertes.map(a => h('span.alerte-ligne', picto('M12 3l10 18H2zM12 10v5M12 18v.5', { taille: 16 }), texteAlerte(a))),
            ...chevauche.map(c => h('span.alerte-ligne.info', C.seChevauche(nomCycle(c))))]
          : [h('span.petit', C.aucuneAlerte)])),
      !existant && h('div.lignes', h('button.ligne', { role: 'switch', 'aria-checked': String(etat.aussiModele), on: { click: () => { etat.aussiModele = !etat.aussiModele; garder(); ici(); } } },
        h('span.lib', C.aussiModele), h('span.interrupteur', { 'aria-hidden': 'true' }))),
      h('p.petit', { style: 'margin:0' }, C.recapAide)
    ];
  };

  const creer = async () => {
    // 1.5.1 (AU4) : une séance supprimée de ce cycle ne revient pas quand on le modifie
    const garde = existant ? coffre.trouver(existant.id) ?? existant : null, avant = garde && !lire(garde, 'aConstruire', false) && !Number(lire(garde, 'termine', 0)) ? PL.brouillonDe(garde) : null;
    const champs = { nom: b.nom.trim(), source: b.source, coach: b.source === 'coach' ? b.coach : '', texteCoach: b.texteCoach.trim(), depart: b.depart, debut: b.debut, semaines: b.semaines, phases: b.phases,
      jours: b.jours, objectif: b.objectif.trim(), objectifs: b.objectifs, filRouge: b.filRouge.trim(), seances: b.seances, exceptions: b.exceptions, feux: b.feux, aConstruire: false };
    /** @type {Element} */
    let c;
    if (existant) c = await changer(coffre.trouver(existant.id) ?? existant, champs);
    else c = await ajouter('cycle', { ...champs, termine: 0 });
    const r = PL.planifier(b, existant ? prevuesDu(c) : [], mesSeances(), Date.now(), gabaritParDefaut, avant);
    // 1.5.3 (R38) : un cycle terminé qu'on corrige ne reprend pas ses séances ; « Rouvrir le cycle » les fait revenir
    if (!Number(lire(c, 'termine', 0))) for (const v of r.creer) await ajouter('prevue', { ...v, cycle: c.id });
    for (const x of r.changer) await changer(coffre.trouver(x.el.id) ?? x.el, x.valeurs);
    if (r.retirer.length) await supprimer(r.retirer);
    if (etat.aussiModele) await ajouter('modele', PL.modeleDe(b));
    await o.apres?.();
    await oublier();
    message(existant ? C.modifie : C.cree);
    retour();
  };

  const ETAPES = [etapeDepart, etapeObjectif, etapeJours, etapePhases, etapeSeances, etapeFeux, etapeRecap];
  function dessiner() {
    const coach = coffre.trouver(b.coach);
    const sous = [b.source === 'coach' ? C.duCoach(coach ? String(lire(coach, 'nom', '')) : P.sansNomCoach) : '', C.toutFacultatif].filter(Boolean).join(' · ');
    const derniere = etat.etape === 6;
    afficher(racine, h('section.ecran.assistant', { 'data-ecran': `assistant|${etat.etape}` },
      h('header.entete.avec-barre', h('button.icone', { 'aria-label': T.retour, on: { click: quitter } }, '‹'),
        h('div.titres', h('h1', remplir ? C.titreRemplir : existant ? C.titreModifier : C.titre), h('span.sous-titre', sous)),
        // 1.5.3 (R37) : les 7 étapes restent en haut, comme la barre des pages
        h('nav.barre-pages.barre-etapes', { 'aria-label': C.titre },
          ...C.etapes.map((nom, i) => h('button.point-etape', { class: [i === etat.etape ? 'actif' : '', etat.vues.has(i) && i !== etat.etape ? 'fait' : ''].filter(Boolean).join(' '), 'aria-current': i === etat.etape ? 'step' : undefined, 'aria-label': C.etapeN(i + 1, nom),
            on: { click: () => { etat.vues.add(etat.etape); aller(i); } } }, h('b', etat.vues.has(i) && i !== etat.etape ? '✓' : String(i + 1)), h('span', nom))))),
      h('div.contenu', h('h2.titre-etape', C.etapes[etat.etape]), ...ETAPES[etat.etape]()),
      h('div.bas.rangee',
        derniere ? h('button.btn', { on: { click: () => aller(5) } }, C.precedent) : h('button.btn', { on: { click: () => aller(etat.etape + 1) } }, C.passer),
        derniere ? h('button.btn.principal', { on: { click: creer } }, existant ? C.enregistrer : C.creer)
          : h('button.btn.principal', { on: { click: () => { etat.vues.add(etat.etape); aller(etat.etape + 1); } } }, C.suivant))));
    garder();
  }
  if (commence && o.reprendre) reprendre();
  dessiner();
  if (commence && !o.reprendre) panneau(C.brouillonTitre, fermer => [h('p', { style: 'margin:0;line-height:1.45' }, C.brouillonAide(date(Number(commence.date), { weekday: 'long', day: 'numeric', month: 'long' }))),
    h('div.rangee', h('button.btn', { 'data-nom': 'recommencer', on: { click: () => { fermer(); void coffre.garderBrouillon(cleB, null); } } }, C.recommencer), h('button.btn.principal', { 'data-nom': 'reprendre', on: { click: () => { fermer(); reprendre(); ici(); } } }, C.reprendre))]);
}

/** Le texte d'un feu vert (cote, critère écrit ou objectif de Cap). @param {Feu} f */
export function texteFeu(f) {
  if (f.type === 'cote') return C.feuCoteTexte(f.blocs, f.cote, f.discipline, f.lieu, f.taux);
  if (f.type === 'objectif') { const o = coffre.trouver(f.objectif); return C.feuObjectifTexte(o ? String(lire(o, 'titre', '')) : ''); }
  return f.texte;
}

/** Texte d'une alerte du plan. @param {{code: string, jour?: number, n?: number}} a */
export function texteAlerte(a) {
  const A = P.alertes;
  const j = a.jour ? date(a.jour, { weekday: 'short', day: 'numeric', month: 'short' }) : '';
  if (a.code === 'colles') return A.colles(j);
  if (a.code === 'jour') return A.jour(j, a.n ?? 0);
  if (a.code === 'semaine') return A.semaine(date(a.jour ?? 0, { day: 'numeric', month: 'short' }), a.n ?? 0);
  return A.decharge;
}

/**
 * Fiche du cycle (P7) : une section par étape, ✎ rouvre l'étape ; modèle, partage, terminer, supprimer.
 * @param {HTMLElement} racine @param {string} id @param {() => void} retour
 */
export function ficheCycle(racine, id, retour) {
  const c = coffre.trouver(id);
  if (!c || lire(c, 'supprime', false)) { retour(); return; }
  const ici = () => ficheCycle(racine, id, retour);
  const b = PL.brouillonDe(c);
  b.feux = /** @type {Feu[]} */ (lire(c, 'feux', []));
  const seances = mesSeances();
  const ps = prevuesDu(c);
  const e = PL.etatCycle(c, ps, seances);
  const genre = PL.genreCycle(c);
  const src = sourceDe(c);
  const mesPassages = mesReussites();
  const verts = b.feux.filter(f => PL.etatFeu(f, mesPassages, coffre.trouver).atteint).length;
  const fin = PL.finCycle(c);
  const modifier = (/** @type {number} */ n) => assistant(racine, ici, { cycle: c, etape: n });
  const section = (/** @type {number} */ n, /** @type {...(Node|string|false|null|undefined)} */ ...corps) => h('section.carte.section-fiche',
    h('div.ligne-titre-carte', h('b', C.etapes[n]), h('span.petit', C.etapeX(n + 1)),
      h('button.btn.petit-btn.crayon-fiche', { 'aria-label': `${T.prevue.modifierTitre.split(' ')[0]} : ${C.etapes[n]}`, on: { click: () => modifier(n) } }, picto(ICO.crayon, { taille: 16 }))), ...corps);
  const compte = PL.PHASES.map(p => [p, b.phases.filter(x => x === p).length]).filter(([, n]) => Number(n) > 0).map(([p, n]) => `${nomPhase(String(p))} ${n}`).join(' · ');
  const jours = JOURS3.map((n, j) => (b.jours[String(j)] ?? []).length ? `${n} ${(b.jours[String(j)] ?? []).map(a => nomAct(a).toLowerCase()).join(', ')}` : '').filter(Boolean).join(' · ');
  const acts = Array.from({ length: 7 }, (_, j) => (b.jours[String(j)] ?? [])[0] ?? '');
  const texte = h('p', { style: 'margin:0;font-size:calc(14px*var(--t));line-height:1.45;white-space:pre-line', hidden: true }, b.texteCoach);
  const supprimerCycle = () => panneau(C.supprimer, fermer => [h('p', { style: 'margin:0;line-height:1.45' }, C.supprimerAide),
    h('div.rangee', h('button.btn', { on: { click: fermer } }, C.annuler), h('button.btn.danger', { on: { click: async () => {
      const aRetirer = prevuesDu(c).filter(p => !['faite', 'en-cours'].includes(PL.statut(p, mesSeances())));
      const r = await supprimer([c, ...aRetirer]);
      fermer(); retour(); message(C.supprime, { annuler: async () => { await r(); retour(); } });
    } } }, C.supprimerOui))]);
  afficher(racine, h('section.ecran', { 'data-ecran': `cycle:${id}` },
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'),
      h('div.titres', h('h1', C.fiche), h('span.sous-titre', `${nomCycle(c)} · ${src.long}`))),
    h('div.contenu',
      section(0, h('span.ligne-source', rondSource(c), h('span', { style: 'font-size:calc(14px*var(--t))' }, [src.long, P.du(jourMois(b.debut), date(fin - JOUR, { day: 'numeric', month: 'short', year: 'numeric' })), P.nSemaines(b.semaines)].join(' · '))),
        b.texteCoach && h('button.ligne-rappels', { on: { click: (/** @type {Event} */ ev) => { texte.hidden = !texte.hidden; /** @type {HTMLElement} */ (ev.currentTarget).querySelector('.fleche')?.replaceChildren(texte.hidden ? '›' : '▾'); } } }, h('b', { style: 'flex:1' }, C.sonTexte), h('span.fleche', '›')),
        texte),
      lire(c, 'aConstruire', false) && h('section.carte.rappel-construire', { 'data-nom': 'a-construire' }, h('h2', C.aConstruire), h('span.petit', C.aConstruireAide),
        h('button.btn.principal', { 'data-nom': 'remplir', on: { click: () => modifier(0) } }, C.remplir)),
      section(1, ...b.objectifs.map(i => coffre.trouver(i)).filter(x => x && !lire(x, 'supprime', false)).map(x => h('span.ligne-sert', h('span.losange', '◎'), String(lire(/** @type {Element} */ (x), 'titre', '')))),
        h('span', { style: 'font-size:calc(14px*var(--t))' }, b.objectif || (b.objectifs.length ? '' : C.aucunObjectif)), h('span.petit', b.filRouge ? `${C.filRouge} : ${b.filRouge}` : C.aucunFil)),
      ...(/** @type {Array<{date: number, semaines: number, depuis: number}>} */ (lire(c, 'decalages', []))).map(d => h('span.petit', { 'data-nom': 'decalage' }, T.decaler.trace(d.semaines, jourMois(d.depuis)))),
      section(2, septJours(acts.map(couleurAct)), h('span.petit', C.joursLigne(jours))),
      section(3, bandePhases(b.phases, genre === 'encours' ? e.semaine : -1), h('span.petit', compte)),
      section(4, h('span', { style: 'font-size:calc(14px*var(--t))' }, C.seancesLigne(PL.seancesParSemaine(b.jours), e.total, e.faites))),
      section(5, h('span', { style: 'font-size:calc(14px*var(--t))' }, C.feuxLigne(b.feux.length, verts))),
      (genre === 'passe' || lire(c, 'bilan', '') || decisionsDe(c).length > 0) && h('section.carte.section-fiche', { 'data-nom': 'bilan-cycle' },
        h('div.ligne-titre-carte', h('b', C.bilanCycle), h('button.btn.petit-btn.crayon-fiche', { 'aria-label': C.ecrireBilan, on: { click: () => ecrireBilanCycle(c, ici) } }, picto(ICO.crayon, { taille: 16 }))),
        h('span', { style: 'font-size:calc(14px*var(--t));white-space:pre-line' }, String(lire(c, 'bilan', '')) || C.bilanVide),
        ...decisionsDe(c).map(d => h('span.petit', { 'data-nom': 'decision' }, `${T.recos.fin.decision} (${jourMois(d.date)}) : ${T.recos.fin.enSemaines(T.recos.fin.choix[d.choix][0].toLowerCase(), d.semaines)}${d.raison ? ` · ${d.raison}` : ''}`)),
        h('span.petit', C.bilanResume(e.faites, e.total, verts, b.feux.length)),
        src.coach && ressentiDe(c) && h('span.petit', { 'data-nom': 'ressenti-cycle' }, `${T.coachs.ressenti} : ${RESSENTIS.map(k => `${T.coachs.points[k][0].toLowerCase()} ${ressentiDe(c)?.[k] || '—'}`).join(' · ')}`)),
      h('div.lignes',
        h('button.ligne', { on: { click: () => enregistrerModele(b, ici) } }, picto(ICO.livres, { taille: 20 }), h('span.lib', C.commeModele), h('span.val', '›')),
        h('button.ligne', { on: { click: () => partagerProgramme(b) } }, picto(ICO.sauve, { taille: 20 }), h('span.lib', C.partager, h('span.petit', C.partagerAide)), h('span.val', '›')),
        PL.rouvrirCycle(c, []) && h('button.ligne', { 'data-nom': 'rouvrir-cycle', on: { click: async () => { const n = await rouvrir(id); ici(); message(C.rouvert(n)); } } }, picto('M5 12a7 7 0 1 0 2.2-5.1M7 3v4h4', { taille: 20 }), h('span.lib', C.rouvrir, h('span.petit', C.rouvrirAide(jourMois(Number(lire(c, 'termine', 0)))))), h('span.val', '›')),
        genre !== 'passe' && h('button.ligne', { 'data-nom': 'decaler-cycle', on: { click: () => panneauDecaler(id, ici) } }, picto('M4 12h13M12 6l6 6-6 6', { taille: 20 }), h('span.lib', T.decaler.titre, h('span.petit', T.decaler.sous)), h('span.val', '›')),
        genre !== 'passe' && h('button.ligne', { 'data-nom': 'fin-cycle', on: { click: () => ecranFinCycle(racine, id, ici) } }, picto('M6 6h12v12H6z', { taille: 20 }), h('span.lib', C.terminer, h('span.petit', C.terminerAide)), h('span.val', '›')),
        h('button.ligne', { on: { click: supprimerCycle } }, h('span.lib', { style: 'color:var(--echec-texte)' }, C.supprimer))))));
}

/**
 * Bilan de fin de cycle (Q304, 0.3) : un texte, ce qui a marché et ce qui change pour la suite. 1.4 (Q407) : si le
 * cycle vient d'un coach, on peut aussi noter trois points de 1 à 5 ; toucher la note choisie l'efface.
 * @param {Element} c @param {() => void} apres @param {'bilan'|'ressenti'} [partie] 1.5 : une seule des deux parties
 */
export function ecrireBilanCycle(c, apres, partie) {
  panneau(partie === 'ressenti' ? T.coachs.ressenti : C.bilanCycle, fermer => {
    const t = /** @type {HTMLTextAreaElement} */ (h('textarea.texte', { rows: 6, maxlength: 3000, placeholder: C.bilanAide, 'aria-label': C.bilanCycle }));
    t.value = String(lire(c, 'bilan', ''));
    const src = sourceDe(c), K = T.coachs, r = ressentiDe(c) ?? { clarte: 0, ecoute: 0, confiance: 0 };
    const zone = h('div.carte-ressenti', { 'data-nom': 'ressenti' });
    const noter = () => zone.replaceChildren(h('b', K.ressentiCycle(src.nom)), ...RESSENTIS.flatMap(k => [h('span.point-ressenti', h('b', K.points[k][0]), ` ${K.points[k][1]}`),
      h('div.notes-ressenti', { role: 'group', 'aria-label': K.points[k][0] }, ...[1, 2, 3, 4, 5].map(n => h('button', { 'aria-pressed': String(r[k] === n), class: n <= r[k] ? 'plein' : '', on: { click: () => { r[k] = r[k] === n ? 0 : n; noter(); } } }, String(n))))]), h('span.petit', K.resteIci));
    if (src.coach) noter();
    const ps = prevuesDu(c), e = PL.etatCycle(c, ps, mesSeances());
    return [e.total > 0 && h('span.petit', [nomCycle(c), src.long, T.coachs.seancesSur(e.faites, e.total)].join(' · ')), partie !== 'ressenti' && h('p.petit', { style: 'margin:0' }, C.bilanQuestions), partie !== 'ressenti' && t, src.coach && partie !== 'bilan' && zone,
      h('div.rangee', h('button.btn', { on: { click: () => { fermer(); apres(); } } }, C.plusTard),
        h('button.btn.principal', { on: { click: async () => { await changer(coffre.trouver(c.id) ?? c, { bilan: t.value.trim(), ...(src.coach ? { ressenti: { ...r } } : {}) }); fermer(); apres(); } } }, T.enregistrer))];
  });
}

/**
 * Un programme reçu devient un modèle. 1.4.1 (Q413.5) : une activité du fichier rejoint celle qui porte le même nom, sinon
 * elle s'ajoute à Mes activités (durée et effort). @param {Record<string, any>} m @returns {Promise<number>} activités ajoutées, -1 si on a annulé
 */
export async function recevoirProgramme(m) {
  const { activitesRecues = {}, ...modele } = m;
  const { connues, nouvelles } = rapprocher(activitesRecues, mesActivites());
  // 1.5 (Q437) : « compte dans la charge ? » se demande pour chaque nouvelle activité ; annuler n'ajoute rien
  const charge = new Map(nouvelles.map(a => [a.repere, true])), A = T.activites;
  if (nouvelles.length && !await new Promise(ok => panneau(A.recevoir, fermer => {
    const zone = h('div.lignes'), d = () => zone.replaceChildren(...nouvelles.map(a => h('button.ligne', { role: 'switch', 'aria-checked': String(charge.get(a.repere)), 'data-activite': a.nom, on: { click: () => { charge.set(a.repere, !charge.get(a.repere)); d(); } } }, h('span.lib', a.nom, h('span.petit', A.recevoirCharge)), h('span.interrupteur', { 'aria-hidden': 'true' }))));
    d();
    return [h('p.petit', { style: 'margin:0' }, A.recevoirAide), zone, h('span.petit', A.chargePasse), h('div.rangee.deux', h('button.btn', { on: { click: () => { fermer(); ok(false); } } }, A.recevoirAnnuler), h('button.btn.principal', { 'data-nom': 'recevoir-ok', on: { click: () => { fermer(); ok(true); } } }, A.recevoirOk))];
  }))) return -1;
  for (const a of nouvelles) connues[a.repere] = (await ajouter('activite', { base: '', nom: a.nom, couleur: a.couleur, distance: false, denivele: false, etapes: false, nombre: '', unite: '', charge: charge.get(a.repere), masquee: false })).id;
  await ajouter('modele', traduire(/** @type {any} */ (modele), c => connues[c] ?? c));
  return nouvelles.length;
}

/** Enregistrer un cycle comme modèle (nom demandé). @param {Brouillon} b @param {() => void} apres */
function enregistrerModele(b, apres) {
  panneau(C.commeModele, fermer => {
    const nom = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'text', maxlength: 60, value: b.nom, 'aria-label': C.nomModele }));
    return [h('label.champ', C.nomModele, nom), h('p.petit', { style: 'margin:0' }, C.modelesAide),
      h('button.btn.principal', { on: { click: async () => { await ajouter('modele', { ...PL.modeleDe(b), nom: nom.value.trim() || b.nom }); fermer(); message(C.modeleEnregistre); apres(); } } }, T.enregistrer)];
  });
}

/** Partager un cycle ou un modèle en fichier de programme (en clair, sans dates ni santé). @param {Brouillon} b */
async function partagerProgramme(b) {
  const nom = (b.nom || 'programme').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'programme';
  await partager(`${nom}.gr-programme.json`, PL.exporterProgramme(b, '', coffre.trouver));
}

/**
 * Les modèles (les miens, reçus compris, et ceux de l'app) : Utiliser ouvre l'assistant rempli.
 * @param {HTMLElement} racine @param {() => void} retour
 */
export function ecranModeles(racine, retour) {
  const ici = () => ecranModeles(racine, retour);
  const options = (/** @type {Element} */ m) => panneau(String(lire(m, 'nom', '')), fermer => [h('div.lignes',
    h('button.ligne', { on: { click: () => { fermer(); partagerProgramme(PL.brouillonDe(m)); } } }, h('span.lib', C.partager, h('span.petit', C.partagerAide)), h('span.val', '›')),
    h('button.ligne', { on: { click: async () => { fermer(); const r = await supprimer([m]); ici(); message(C.supprimerModele, { annuler: async () => { await r(); ici(); } }); } } }, h('span.lib', { style: 'color:var(--echec-texte)' }, C.supprimerModele)))]);
  afficher(racine, h('section.ecran',
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('h1', C.modeles)),
    h('div.contenu',
      h('p.petit', { style: 'margin:0' }, C.modelesAide),
      ...tousModeles().map(m => {
        const v = /** @type {Record<string, any>} */ (valeursModele(m.id) ?? {});
        return h('section.carte.carte-modele', { 'data-nom': 'modele' },
          h('div.ligne-titre', h('b', m.nom), h('span.petit', m.sous)),
          bandePhases(Array.isArray(v.phases) ? v.phases : []),
          h('span.petit', `${P.nSemaines(Number(v.semaines) || 0)} · ${C.parSemaine(PL.seancesParSemaine(v.jours ?? {}))}`),
          h('div.rangee',
            !m.app && m.el && h('button.btn.petit-btn', { style: 'border-width:1px', 'aria-label': `${T.options} : ${m.nom}`, on: { click: () => options(/** @type {Element} */ (m.el)) } }, '⋯'),
            h('button.btn.tonal.petit-btn', { on: { click: () => assistant(racine, ici, { depart: 'modele', modele: m.id }) } }, C.utiliser)));
      }))));
}
