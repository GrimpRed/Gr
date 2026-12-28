// Écrire une séance en parties (Gᴿ 1.6, Q467, toile page 32, W2 à W5, W20) : échauffement, grimpe, renforcement, souplesse ;
// dans chacune, de la grimpe dosée, des exercices, des routines, des tests ou du texte, avec un nombre par semaine du cycle.
// Les parties passées en argument sont changées sur place ; l'écran qui les donne enregistre, ou pas.

import { ficheAdaptee, rangGrimpeur } from '../noyau/entrainement.js';
import { h, afficher, panneau, picto } from './dom.js';
import { T } from '../textes.js';
import * as coffre from '../stockage/coffre.js';
import { lire } from '../noyau/modele.js';
import { COMMUNE, INCLINAISONS } from '../noyau/echelles.js';
import * as PA from '../noyau/parties.js';
import * as PL from '../noyau/plan.js';
import { ROUTINES } from '../noyau/bibliotheque.js';
import { dosePour, rolesDe, seanceProposee } from '../noyau/programme.js';
import { gabaritParDefaut } from '../noyau/modeles.js';
import { niveauConsolide } from '../noyau/calculs.js';
import { regleDe } from '../noyau/stats.js';
import { proprietaire } from '../session.js';
import { choisirExercice } from './bibliotheque.js';
import { testsDuJour } from './tests.js';
import { mesCycles, mesModeles, mesReussites, mesTests, mesExercices, nomAct, nomCycle, lettreAct, P } from './plancommun.js';
import { nombres, roue, roueEnLigne } from './roue.js';

/** @typedef {import('../noyau/plan.js').Gabarit} Gabarit */
/** @typedef {import('../noyau/plan.js').Brouillon} Brouillon */
/** @typedef {import('../noyau/parties.js').Partie} Partie */
/** @typedef {import('../noyau/parties.js').Ligne} Ligne */
/** Où s'écrit la séance : les semaines du cycle (1 hors cycle), leurs phases, l'activité. @typedef {{act: string, semaines: number, phases: string[]}} Cadre */

const X = T.parties;
const SIGNES = { echauffement: 'M12 3c4 5 6 7 6 11a6 6 0 0 1-12 0c0-2 1-4 3-6 0 2 1 3 2 3 1-2 0-5 1-8z', grimpe: 'M4 19l3-9 5-4 6 3 2 10z', renfo: 'M4 9v6M7 6v12M17 6v12M20 9v6M7 12h10', souplesse: 'M12 21c0-8 0-10 7-15-1 9-3 12-7 12M12 21c0-5-1-8-6-10 0 6 2 9 6 9' };

// ---- Ce que l'app propose ----

const monProfil = () => coffre.liste('profil').find(p => p.carnet === proprietaire());
/** Les cotes tenues en salle, gardées tant que rien ne change. @returns {{bloc: string|null, voie: string|null}} */
export function mesNiveaux() {
  if (gardeN.rev !== coffre.revision()) { const ps = mesReussites(), n = (/** @type {'bloc'|'voie'} */ d) => niveauConsolide(d, ps, coffre.trouver, Date.now(), 'salle', regleDe(monProfil(), d)); gardeN = { rev: coffre.revision(), v: { bloc: n('bloc'), voie: n('voie') } }; }
  return gardeN.v;
}
let gardeN = { rev: -1, v: /** @type {{bloc: string|null, voie: string|null}} */ ({ bloc: null, voie: null }) };
/** La dose d'une fiche (la sienne si elle est changée). @param {string} nom */
export const doseDe = (nom) => mesExercices().find(f => f.nom === nom)?.dose ?? '';
/** Le nom d'une journée tests et ses tests, en étapes. @returns {Gabarit} */
export const gabaritTests = () => ({ titre: T.tests.titre, consigne: '', etapes: testsDuJour().map(t => t === 'auto' ? T.tests.auto : t), planB: '', duree: 0 });

/**
 * La séance proposée quand rien n'est écrit : en parties pour un cycle de la 1.6 ; en texte, par phase, pour un cycle d'avant
 * (il ne change pas tout seul). @param {Brouillon} b @param {{minutes?: number, maison?: string[]}} [o]
 * @returns {(act: string, phase: string, jour: number) => Gabarit}
 */
export function defautDe(b, o = {}) {
  if (!b.enParties) return (act, phase) => act === 'tests' ? gabaritTests() : gabaritParDefaut(act, phase);
  // 1.9 (PR12) : « l'app propose les séances » éteint, ou le programme d'un coach : rien n'est inventé
  if (b.vides) return (act) => act === 'tests' ? gabaritTests() : { titre: '', etapes: [] };
  const roles = rolesDe(b.jours, b.roles), rg = rangGrimpeur(mesNiveaux()), adapte = (/** @type {string} */ n) => ficheAdaptee(mesExercices().find(f => f.nom === n)?.niveau ?? 3, rg);
  return (act, _phase, jour) => act === 'tests' ? gabaritTests() : seanceProposee(act, roles[`${jour}|${act}`] ?? 'volume', { phases: b.phases, niveaux: mesNiveaux(), theme: /** @type {any} */ (b.theme), dose: doseDe, adapte, ...o });
}

// ---- Une séance : ses parties ----

/** Le bas d'un nombre par semaine, écrit : « 6 · 6 · 8 · 8 · 10 · 0 » (rien s'il ne change pas). @param {Ligne} l @param {number} semaines */
const suite = (l, semaines) => semaines > 1 && l.n.length && PA.varie({ n: PA.etendre(l.n, semaines) }) ? PA.etendre(l.n, semaines).join(' · ') : '';

/**
 * Les parties, à toucher. @param {Partie[]} parties @param {Cadre} c @param {() => void} change après chaque changement
 */
export function zoneParties(parties, c, change) {
  const zone = h('div.zone-parties', { 'data-nom': 'parties' });
  const maj = () => { change(); dessiner(); };
  const optionsPartie = (/** @type {number} */ i) => {
    const p = parties[i], nom = X.sortes[p.sorte];
    panneau(nom, fermer => { const faire = (/** @type {() => void} */ f) => () => { fermer(); f(); maj(); }; return [h('div.lignes',
      h('button.ligne', { on: { click: () => { fermer(); roue(X.minutes, [{ valeurs: [{ v: 0, t: X.sansDuree }, ...nombres(5, 180, 5, n => P.environ(n))], choix: p.minutes }], ([v]) => { p.minutes = Number(v); maj(); }); } } }, h('span.lib', X.minutes), h('span.val', p.minutes ? P.environ(p.minutes) : X.sansDuree), h('span.val', '›')),
      i > 0 && h('button.ligne', { on: { click: faire(() => { parties.splice(i - 1, 0, ...parties.splice(i, 1)); }) } }, h('span.lib', X.monter)),
      i < parties.length - 1 && h('button.ligne', { on: { click: faire(() => { parties.splice(i + 1, 0, ...parties.splice(i, 1)); }) } }, h('span.lib', X.descendre)),
      h('button.ligne', { 'data-nom': 'retirer-partie', on: { click: faire(() => { parties.splice(i, 1); }) } }, h('span.lib', { style: 'color:var(--echec-texte)' }, X.retirerPartie)))]; });
  };
  const plusPartie = () => panneau(X.quellePartie, fermer => [h('div.lignes', ...PA.SORTES.map(s => h('button.ligne', { 'data-sorte': s, on: { click: () => { fermer(); const p = { sorte: s, minutes: 0, lignes: [] }; const i = parties.findIndex(q => PA.SORTES.indexOf(q.sorte) > PA.SORTES.indexOf(s)); parties.splice(i < 0 ? parties.length : i, 0, p); maj(); ajouter(p); } } }, picto(SIGNES[s], { taille: 20 }), h('span.lib', X.sortes[s]), h('span.val', '›'))))]);
  /** @param {Partie} p */
  const ajouter = (p) => panneauAjouterLigne(p, c, l => { p.lignes.push(l); maj(); });
  const dessiner = () => zone.replaceChildren(...parties.map((p, i) => h('section.partie', { class: p.sorte, 'data-sorte': p.sorte },
    h('div.tete-partie', picto(SIGNES[p.sorte], { taille: 19, trait: 2.4 }), h('b', X.sortes[p.sorte]), h('span.petit', p.minutes ? P.environ(p.minutes) : ''),
      h('button.options-partie', { 'aria-label': X.optionsPartie(X.sortes[p.sorte]), on: { click: () => optionsPartie(i) } }, '⋯')),
    h('div.lignes-partie', ...p.lignes.map((l, k) => { const s = suite(l, c.semaines), jamais = l.n.length > 0 && !PA.etendre(l.n, c.semaines).some(Boolean); return h('button.ligne-partie', { 'data-type': l.type, class: jamais ? 'jamais' : '', on: { click: () => panneauLigne(l, c, n => { if (n) p.lignes[k] = n; else p.lignes.splice(k, 1); maj(); }) } },
      h('span.lib', h('b', PA.titreLigne(l, s ? undefined : 0)), l.type === 'grimper' && l.note && h('span.petit', l.note), s && h('b.suite', s)), h('span.val', '›')); }),
      h('button.plus-ligne', { 'data-nom': 'plus-ligne', on: { click: () => ajouter(p) } }, p.sorte === 'grimpe' ? X.plusGrimpe : X.plusAutre)))),
    parties.length ? '' : h('p.aide', X.vide),
    h('button.btn.ajout', { 'data-nom': 'plus-partie', on: { click: plusPartie } }, X.plusPartie));
  dessiner();
  return zone;
}

/** Ajouter dans une partie (W4). @param {Partie} p @param {Cadre} c @param {(l: Ligne) => void} fini */
function panneauAjouterLigne(p, c, fini) {
  const d = /** @type {'bloc'|'voie'} */ (c.act === 'voie' ? 'voie' : 'bloc'), grimpe = c.act === 'bloc' || c.act === 'voie';
  const nomme = (/** @type {'routine'|'test'} */ type, /** @type {string} */ titre, /** @type {string[]} */ noms) => panneau(titre, fermer => [h('div.lignes', ...noms.map(n => h('button.ligne', { on: { click: () => { fermer(); fini({ type, nom: n, n: [] }); } } }, h('span.lib', n), h('span.val', '+'))))]);
  /** @type {Record<string, () => void>} */
  const faire = {
    grimper: () => { const n = mesNiveaux()[d]; const l = PA.grimper(d, COMMUNE[d][Math.max(0, (n ? COMMUNE[d].indexOf(n) : 5) - 1)]); panneauLigne(l, c, x => { if (x) fini(x); }, true); },
    exercice: () => choisirExercice(nom => { const l = PA.exercice(nom, dosePour(doseDe(nom), c.act)); fini({ ...l, n: PA.etendre(l.n, c.semaines) }); }),
    routine: () => nomme('routine', X.choisirRoutine, ROUTINES.map(r => r.nom)),
    test: () => nomme('test', X.choisirTest, mesTests().map(t => t.nom)),
    texte: () => panneauLigne({ type: 'texte', texte: '', unite: '', n: [] }, c, x => { if (x) fini(x); }, true)
  };
  const ordre = p.sorte === 'grimpe' && grimpe ? ['grimper', 'exercice', 'routine', 'test', 'texte'] : p.sorte === 'echauffement' ? ['routine', 'exercice', ...(grimpe ? ['grimper'] : []), 'texte'] : ['exercice', 'routine', 'test', 'texte'];
  panneau(X.ajouterDans(X.sortes[p.sorte]), fermer => [h('div.lignes', ...ordre.map(k => { const t = X.ajouts[/** @type {'grimper'} */ (k)]; return h('button.ligne', { 'data-ajout': k, on: { click: () => { fermer(); faire[k](); } } }, h('span.lib', h('b', t[0]), h('span.petit', t[1])), h('span.val', '›')); }))]);
}

/**
 * Régler une ligne (W3) : ce qu'on fait, puis combien, semaine par semaine.
 * @param {Ligne} ligne @param {Cadre} c @param {(l: Ligne|null) => void} fini null : retirer @param {boolean} [neuve]
 */
export function panneauLigne(ligne, c, fini, neuve = false) {
  const l = /** @type {Ligne} */ (structuredClone(ligne));
  if (l.n.length) l.n = PA.etendre(l.n, c.semaines);
  const etat = { semaine: 0 };
  const ligneChoix = (/** @type {string} */ lib, /** @type {string} */ v, /** @type {() => void} */ f, nom = '') => h('button.ligne', { 'data-nom': nom || undefined, on: { click: f } }, h('span.lib', lib), h('span.val', v), h('span.val', '›'));
  const champ = (/** @type {string} */ lib, /** @type {string} */ v, /** @type {(t: string) => void} */ f, aide = '', max = 160) => { const el = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'text', maxlength: max, placeholder: aide, 'aria-label': lib, on: { input: () => f(el.value) } })); el.value = v; return h('label.champ', lib, el); };
  const err = h('p.erreur', { role: 'alert' });
  panneau(l.type === 'grimper' ? X.ajouts.grimper[0] : l.type === 'texte' ? X.ajouts.texte[0] : l.nom, fermer => {
    const zone = h('div', { style: 'display:flex;flex-direction:column;gap:11px' }), titre = h('b.titre-ligne', { role: 'status' });
    const dire = () => { titre.textContent = PA.titreLigne(l, l.n.length ? etat.semaine : undefined); };
    /** Les semaines où la ligne est là, sans nombre. */
    const presence = () => {
      const n = l.n.length ? l.n : Array(c.semaines).fill(1);
      return [h('b', X.quand), h('div.cases-dosage', { role: 'group', 'aria-label': X.quand }, ...n.map((v, i) => h('button.case-dosage', { class: c.phases[i] ?? '', 'aria-pressed': String(v > 0), 'aria-label': X.semaineN(i + 1, v ? '✓' : X.pasLa), on: { click: () => { const m = [...n]; m[i] = v ? 0 : 1; l.n = m.every(Boolean) ? [] : m; d(); } } }, h('span', `S${i + 1}`), h('b', v ? '✓' : '–'))))];
    };
    const dosage = () => {
      const unite = l.type === 'grimper' ? l.mode === 'essais' ? X.essais : l.mode === 'duree' ? X.min : l.discipline === 'voie' ? T.seance.activites.voie.toLowerCase() + 's' : T.seance.activites.bloc.toLowerCase() + 's' : l.type === 'exercice' ? X.series : l.type === 'texte' ? l.unite : X.fois;
      const cases = h('div.cases-dosage', { role: 'group', 'aria-label': X.combien });
      const dc = () => cases.replaceChildren(...l.n.map((v, i) => h('button.case-dosage', { class: c.phases[i] ?? '', 'aria-pressed': String(i === etat.semaine), 'aria-label': X.semaineN(i + 1, v ? `${v} ${unite}` : X.pasLa), on: { click: () => { etat.semaine = i; dc(); poser(); dire(); } } }, h('span', `S${i + 1}`), h('b', String(v)))));
      const max = l.type === 'grimper' && l.mode === 'duree' ? 120 : l.type === 'texte' ? 120 : X.nMax, zr = h('div');
      const poser = () => zr.replaceChildren(roueEnLigne(X.combien, [{ valeurs: nombres(c.semaines > 1 ? 0 : 1, Math.max(max, ...l.n), 1, n => `${n} ${unite}`), choix: l.n[etat.semaine] }], ([v]) => { l.n[etat.semaine] = Number(v); dc(); dire(); }, { nom: 'combien' }));
      dc(); poser();
      const leg = c.phases.lastIndexOf('decharge');
      return [h('b', c.semaines > 1 ? X.combien : X.combienSeul), c.semaines > 1 && cases, zr,
        c.semaines > 1 && h('div.rangee.deux', h('button.btn.moyen', { 'data-nom': 'pareil', on: { click: () => { l.n = l.n.map(() => l.n[etat.semaine]); dc(); dire(); } } }, X.pareil),
          leg > 0 && h('button.btn.moyen', { 'data-nom': 'alleger', on: { click: () => { const autres = l.n.filter((_, i) => i !== leg), m = autres.reduce((a, b) => a + b, 0) / autres.length; l.n[leg] = l.type === 'grimper' && l.mode === 'essais' ? 0 : Math.max(1, Math.round(m / 2)); etat.semaine = leg; dc(); poser(); dire(); } } }, X.alleger(`S${leg + 1}`))),
        c.semaines > 1 && h('span.petit', X.zero)];
    };
    const d = () => {
      dire();
      /** @type {Array<Node|string|false|null|undefined>} */
      let haut = [];
      if (l.type === 'grimper') {
        const cotes = COMMUNE[l.discipline];
        haut = [h('div.segments', { role: 'group', 'aria-label': X.mode }, ...PA.MODES.map(m => h('button', { 'aria-pressed': String(l.mode === m), 'data-mode': m, on: { click: () => { l.mode = m; d(); } } }, X.modes[m]))),
          h('div.lignes.lignes-plates',
            ligneChoix(X.cote, PA.coteEcrite(l), () => roue(X.cote, [{ valeurs: cotes.map(v => ({ v, t: v })), choix: l.cote }, { valeurs: [{ v: '', t: X.seulement }, ...cotes.slice(1).map(v => ({ v, t: v })), { v: 'plus', t: X.plusDur }], choix: l.jusqua }], ([de, a]) => { l.cote = String(de); l.jusqua = a === 'plus' || cotes.indexOf(String(a)) > cotes.indexOf(l.cote) ? String(a) : ''; d(); }, { entetes: [X.de, X.a] }), 'cote-ligne'),
            ligneChoix(X.inclinaison, l.inclinaison ? INCLINAISONS[/** @type {'dalle'} */ (l.inclinaison)].nom.toLowerCase() : X.toutes, () => roue(X.inclinaison, [{ valeurs: [{ v: '', t: X.toutes }, ...Object.entries(INCLINAISONS).map(([k, i]) => ({ v: k, t: i.nom }))], choix: l.inclinaison }], ([v]) => { l.inclinaison = String(v); d(); }), 'inclinaison-ligne'),
            l.discipline === 'voie' && ligneChoix(X.comment, l.assurage ? X.enTete : X.peuImporte, () => { l.assurage = l.assurage ? '' : 'tete'; d(); }, 'assurage-ligne')),
          champ(X.note, l.note, t => { l.note = t; }, X.noteAide)];
      } else if (l.type === 'exercice') {
        haut = [champ(X.dose, l.dose, t => { l.dose = t; dire(); }, X.doseAide),
          h('div.lignes', h('button.ligne', { role: 'switch', 'aria-checked': String(l.n.length > 0), 'data-nom': 'compter-series', on: { click: () => { l.n = l.n.length ? [] : Array(c.semaines).fill(3); d(); } } }, h('span.lib', X.compterSeries), h('span.interrupteur', { 'aria-hidden': 'true' })))];
      } else if (l.type === 'texte') {
        haut = [champ(X.texte, l.texte, t => { l.texte = t; dire(); }, '', 200), champ(X.unite, l.unite, t => { const avait = Boolean(l.unite); l.unite = t.trim(); if (avait !== Boolean(l.unite)) { l.n = l.unite ? Array(c.semaines).fill(10) : []; suiteZone.replaceChildren(...corps()); } dire(); }, X.uniteAide, 12)];
      }
      suiteZone.replaceChildren(...corps());
      zone.replaceChildren(...[...(l.type === 'grimper' || l.type === 'texte' ? [] : [titre]), ...haut, suiteZone, l.type === 'grimper' && titre].filter(x => x instanceof Node));
    };
    const suiteZone = h('div', { style: 'display:flex;flex-direction:column;gap:9px' });
    const compte = () => l.type === 'grimper' || (l.type === 'exercice' && l.n.length > 0) || (l.type === 'texte' && Boolean(l.unite));
    const corps = () => /** @type {Node[]} */ ((compte() ? dosage() : c.semaines > 1 ? presence() : []).filter(x => x instanceof Node));
    d();
    return [zone, err, !neuve && h('button.btn.danger.moyen', { 'data-nom': 'retirer-ligne', on: { click: () => { fermer(); fini(null); } } }, X.retirer),
      h('button.btn.principal', { 'data-nom': 'ok-ligne', on: { click: () => { if (l.type === 'texte' && !l.texte.trim()) { err.textContent = X.texte; return; } if (l.type === 'texte') l.texte = l.texte.trim(); if (l.type === 'exercice') l.dose = l.dose.trim(); fermer(); fini(l); } } }, T.enregistrer)];
  });
}

// ---- L'écran d'une séance de cycle (W2) ----

/** Une copie qu'on peut changer. @param {Gabarit} g @returns {Gabarit} */
const copie = (g) => ({ titre: g.titre ?? '', consigne: g.consigne ?? '', etapes: PL.etapesDe(g), planB: g.planB ?? '', duree: g.duree ?? 0, parties: structuredClone(g.parties ?? []) });
/** Un texte en parties : ses étapes deviennent des lignes de texte, rien n'est deviné. @param {string[]} etapes @returns {Partie[]} */
export const texteEnParties = (etapes) => etapes.length ? [{ sorte: 'grimpe', minutes: 0, lignes: etapes.map(e => ({ type: 'texte', texte: e.slice(0, 200), unite: '', n: [] })) }] : [];

/**
 * @param {HTMLElement} racine @param {{titre: string, sous: string, gabarit: Gabarit, cadre: Cadre, semaine?: number, b?: Brouillon, proposee?: () => Gabarit, retour: () => void, finir: (g: Gabarit) => void, seulement?: (k: number) => void, enTexte?: () => void}} o
 *   semaine : cette séance ne vaut que pour une semaine ; seulement : n'en changer qu'une ; enTexte : l'écrire comme avant
 */
export function ecranSeanceEnParties(racine, o) {
  const g = copie(o.gabarit), parties = /** @type {Partie[]} */ (g.parties), nomA = o.titre;
  let autoDuree = !g.duree || g.duree === PA.minutesDe(parties) || Math.abs(g.duree - PA.minutesDe(parties)) < 8;
  const titreEl = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'text', maxlength: 80, 'aria-label': X.titre, 'data-nom': 'titre-seance', on: { input: () => { g.titre = titreEl.value; } } })); titreEl.value = g.titre;
  const consigneEl = /** @type {HTMLTextAreaElement} */ (h('textarea.texte', { rows: 2, maxlength: 600, 'aria-label': X.aRetenir, on: { input: () => { g.consigne = consigneEl.value; } } })); consigneEl.value = g.consigne ?? '';
  const planEl = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'text', maxlength: 300, 'aria-label': X.planB, on: { input: () => { g.planB = planEl.value; } } })); planEl.value = g.planB ?? '';
  const dureeVal = h('span.val');
  const direDuree = () => { if (autoDuree) g.duree = PA.minutesDe(parties); dureeVal.textContent = g.duree ? P.environ(g.duree) : X.sansDuree; };
  direDuree();
  const options = () => panneau(X.options, fermer => [h('div.lignes',
    h('button.ligne', { 'data-nom': 'partir-de', on: { click: () => { fermer(); partirDe(o.cadre.act, o.b, o.proposee, x => { const n = copie(x); g.titre = n.titre; g.consigne = n.consigne; g.planB = n.planB; g.duree = n.duree; parties.splice(0, parties.length, ...(n.parties?.length ? n.parties : texteEnParties(n.etapes))); autoDuree = !n.duree; ecranSeanceEnParties(racine, { ...o, gabarit: g }); }); } } }, h('span.lib', X.partirDe, h('span.petit', X.partirAide)), h('span.val', '›')),
    o.seulement && o.semaine === undefined && o.cadre.semaines > 1 && h('button.ligne', { 'data-nom': 'une-semaine', on: { click: () => { fermer(); roue(X.quand, [{ valeurs: nombres(1, o.cadre.semaines, 1, n => `S${n}`), choix: 1 }], ([n]) => o.seulement?.(Number(n) - 1)); } } }, h('span.lib', X.seuleSemaine(0).replace('S0 ', 'Une semaine '), h('span.petit', X.seulementAide)), h('span.val', '›')),
    o.enTexte && h('button.ligne', { 'data-nom': 'en-texte', on: { click: () => { fermer(); o.enTexte?.(); } } }, h('span.lib', X.enTexte, h('span.petit', X.enTexteAide)), h('span.val', '›')))]);
  afficher(racine, h('section.ecran', { 'data-ecran': `seance-parties:${nomA}`, 'data-nom': 'seance-parties' },
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: o.retour } }, '‹'), h('div.titres', h('h1', nomA), h('span.sous-titre', o.sous)), h('button.icone', { 'aria-label': X.options, 'data-nom': 'options-seance', on: { click: options } }, '⋯')),
    h('div.contenu', h('label.champ', X.titre, titreEl),
      zoneParties(parties, o.semaine === undefined ? o.cadre : { ...o.cadre, semaines: 1, phases: [] }, direDuree),
      h('div.lignes', h('button.ligne', { 'data-nom': 'duree-seance-prevue', on: { click: () => roue(X.duree, [{ valeurs: [{ v: 0, t: X.dureeAuto }, ...nombres(15, 240, 5, n => P.environ(n))], choix: autoDuree ? 0 : g.duree }], ([v]) => { autoDuree = !Number(v); g.duree = Number(v); direDuree(); }) } }, h('span.lib', X.duree), dureeVal, h('span.val', '›'))),
      h('label.champ', X.aRetenir, consigneEl), h('label.champ', X.planB, planEl)),
    h('div.bas.rangee', h('button.btn', { on: { click: o.retour } }, T.cycle.annuler), h('button.btn.principal', { 'data-nom': 'enregistrer-seance', on: { click: () => o.finir({ titre: g.titre.trim(), consigne: (g.consigne ?? '').trim(), planB: (g.planB ?? '').trim(), duree: g.duree, etapes: PA.enEtapes(PA.pourSemaine(parties, o.semaine ?? 0)), parties: parties.filter(p => p.lignes.length) }) } }, T.enregistrer))));
}

/** Partir d'une séance qui existe (W20) : une copie. @param {string} act @param {Brouillon|undefined} b @param {(() => Gabarit)|undefined} proposee @param {(g: Gabarit) => void} fini */
export function partirDe(act, b, proposee, fini) {
  /** @typedef {{nom: string, sous: string, act: string, g: Gabarit}} Source */
  const deSeances = (/** @type {Record<string, Gabarit>} */ s, /** @type {string} */ sous) => Object.entries(s).map(([k, g]) => ({ nom: g.titre || nomAct(k.split('|')[2]), sous: [sous, g.parties?.length ? X.nParties(g.parties.length) : X.ecrite, k.startsWith(PL.TOUTES) ? '' : T.cycle.phases[/** @type {'base'} */ (k.split('|')[0])] ?? ''].filter(Boolean).join(' · '), act: k.split('|')[2], g }));
  const listes = /** @type {Record<string, Source[]>} */ ({
    cycle: b ? deSeances(b.seances, '') : [],
    passe: mesCycles().slice().reverse().flatMap(c => deSeances(/** @type {Record<string, Gabarit>} */ (lire(c, 'seances', {})), nomCycle(c))),
    modele: mesModeles().flatMap(m => deSeances(/** @type {Record<string, Gabarit>} */ (lire(m, 'seances', {})), String(lire(m, 'nom', ''))))
  });
  const choisir = (/** @type {string} */ titre, /** @type {Source[]} */ l) => panneau(titre, fermer => [h('div.lignes', ...[...l].sort((x, y) => Number(y.act === act) - Number(x.act === act)).slice(0, 60).map(s => h('button.ligne', { on: { click: () => { fermer(); fini(s.g); } } }, lettreAct(s.act), h('span.lib', s.nom, s.sous && h('span.petit', s.sous)), h('span.val', '›'))))]);
  panneau(X.partirTitre, fermer => [h('div.lignes',
    ...(/** @type {const} */ (['cycle', 'passe', 'modele'])).filter(k => listes[k].length).map(k => h('button.ligne', { 'data-source': k, on: { click: () => { fermer(); choisir(X.sources[k][0], listes[k]); } } }, h('span.lib', X.sources[k][0], h('span.petit', [...new Set(listes[k].map(s => s.nom))].slice(0, 3).join(', '))), h('span.val', '›'))),
    proposee && h('button.ligne', { 'data-source': 'app', on: { click: () => { fermer(); fini(proposee()); } } }, h('span.lib', X.sources.app[0]), h('span.val', '›')),
    h('button.ligne', { 'data-source': 'vide', on: { click: () => { fermer(); fini({ titre: '', etapes: [], parties: [] }); } } }, h('span.lib', X.sources.vide[0]), h('span.val', '›'))),
  h('div.rappel', { style: 'padding:10px 12px' }, h('span', X.partirCopie))]);
}

// ---- Le dosage des semaines (W5) ----

/**
 * @param {HTMLElement} racine @param {Brouillon} b @param {Array<{j: number, a: string, g: Gabarit}>} seances celles du cycle @param {(j: number, a: string, g: Gabarit) => void} changer @param {() => void} retour
 */
export function ecranDosage(racine, b, seances, changer, retour) {
  const n = b.semaines, zone = h('div.contenu'), enParties = seances.filter(s => s.g.parties?.length);
  const tete = () => h('div.ligne-dosage.tete-dosage', { style: `--n:${n}` }, h('span'), ...b.phases.map((p, i) => h('span.sem-dosage', { class: p }, `S${i + 1}`)));
  const dessiner = () => {
    /** @type {{s: number, pct: number, quoi: string}|null} */
    let plus = null;
    const cartes = enParties.map(s => {
      const lignes = PA.lignesDe(s.g.parties ?? []).filter(l => l.n.length && (l.type !== 'texte' || l.unite));
      for (const l of lignes) if (l.type === 'grimper' && l.mode === 'essais') { const x = PA.plusForteHausse(PA.etendre(l.n, n)); if (x && (!plus || x.pct > plus.pct)) plus = { s: x.semaine, pct: x.pct, quoi: PA.titreLigne(l).replace(/^./, c => c.toLocaleLowerCase('fr')) }; }
      return lignes.length ? h('section.carte.carte-dosage', h('div.ligne-titre-carte', lettreAct(s.a), h('b', s.g.titre || nomAct(s.a))), n > 1 ? tete() : '', ...lignes.map(l => h('div.ligne-dosage', { style: `--n:${n}` }, h('span.quoi', l.type === 'exercice' ? l.nom : PA.titreLigne(l)),
        ...PA.etendre(l.n, n).map((v, i) => h('button.val-dosage', { class: v ? '' : 'zero', 'aria-label': `${PA.titreLigne(l)}, ${X.semaineN(i + 1, String(v))}`, on: { click: () => roue(`${PA.titreLigne(l)} · S${i + 1}`, [{ valeurs: nombres(0, Math.max(X.nMax, v)), choix: v }], ([x]) => { l.n = PA.etendre(l.n, n); l.n[i] = Number(x); changer(s.j, s.a, s.g); dessiner(); }) } }, String(v)))))) : null;
    }).filter(x => x !== null);
    const fort = /** @type {{s: number, pct: number, quoi: string}|null} */ (plus), autres = seances.length - enParties.length;
    zone.replaceChildren(...(cartes.length ? cartes : [h('p.aide', X.dosageVide)]), ...(fort ? [h('div.rappel', { style: 'padding:10px 12px', 'data-nom': 'hausse' }, h('span', h('b', X.hausse(fort.s, fort.pct, fort.quoi)[0]), X.hausse(fort.s, fort.pct, fort.quoi)[1]))] : []), h('p.petit', { style: 'margin:0' }, X.dosageAide), ...(autres ? [h('p.petit', { style: 'margin:0' }, X.surTexte(autres))] : []));
  };
  dessiner();
  afficher(racine, h('section.ecran', { 'data-ecran': 'dosage', 'data-nom': 'dosage' }, h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('h1', X.dosage)), zone, h('div.bas', h('button.btn', { on: { click: retour } }, X.revenir))));
}
