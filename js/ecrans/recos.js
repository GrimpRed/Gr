// Les recommandations à l'écran (Gᴿ 1.5, Q425 à Q427, toile page 29, Rec1 à Rec4) : « À surveiller » dans Moi avec deux
// propositions au plus, « Appliquer… » qui ouvre la séance déjà remplie, le journal, et le point du lundi dans Plan.
// Rien ne change dans le plan avant « Enregistrer ».

import { h, afficher, panneau, message } from './dom.js';
import { T } from '../textes.js';
import * as coffre from '../stockage/coffre.js';
import { ajouter, changer, ensemble } from '../session.js';
import { lire } from '../noyau/modele.js';
import { JOUR } from '../noyau/calculs.js';
import { INCLINAISONS } from '../noyau/echelles.js';
import * as PL from '../noyau/plan.js';
import * as R from '../noyau/recos.js';
import { pauseEnCours } from '../noyau/reprise.js';
import * as N from '../noyau/stats.js';
import { etatObjectif } from '../noyau/cap.js';
import { affiche, date, dateCourte, mesActivites, mesCycles, mesDouleurs, mesExercices, mesJours, mesMesures, mesObjectifs, mesPrevues, mesRecos, mesSeances, mesTests, nomAct, nomPhase, pastilleMot, signaux, sourceDe, titrePrevue } from './plancommun.js';
import { ligneSignal, phraseSignal, raisons } from './sante.js';
import { analyse, monProfil, un } from './stats.js';
import { limitesDuMoment } from './conseils.js';
import { rangGrimpeur } from '../noyau/entrainement.js';
import { mesNiveaux } from './parties.js';

import { assistant } from './assistant.js';
import { contexte, editeurObjectif } from './cap.js';
import { roue, nombres } from './roue.js';

/** @typedef {import('../noyau/modele.js').Element} Element */
/** @typedef {import('../noyau/surveiller.js').Signal} Signal */
/** @typedef {import('../noyau/recos.js').Reco} Reco */

const X = T.recos;

const SEMAINE = 7 * JOUR;

/** Ce que les règles regardent. @returns {import('../noyau/recos.js').Donnees} */
function donnees() {
  const x = analyse(), t = Date.now(), de = PL.plusJours(t, -91), ctx = contexte();
  const niveaux = (/** @type {const} */ (['bloc', 'voie'])).map(d => {
    const c = x.chrono(d, 'salle'), e = N.etatNiveau(c, de, t, N.plateauDe(monProfil()));
    return { d, plateau: e.mot === 'plateau' && e.vers ? { cote: e.cote, vise: e.vers.cote, semaines: Math.floor((t - e.depuis) / SEMAINE) } : null, faible: N.inclinaisons(N.entre(N.essaisDe(x.notes, d, 'salle'), de, t), N.connuA(c, t)).faible };
  });
  return { rang: rangGrimpeur(mesNiveaux()), dures: limitesDuMoment().dures, signaux: signaux(), prevues: mesPrevues(), seances: mesSeances(), cycles: mesCycles(), faits: x.faits, objectifs: mesObjectifs(), niveaux, mesures: mesMesures(), tests: mesTests(), fiches: mesExercices(),
    atteint: o => ['atteint', 'aconfirmer'].includes(etatObjectif(o, ctx)) };
}

/** Le point du lundi, s'il attend une réponse. */
const lundiDuMoment = () => affiche('lundi') ? R.pointDuLundi({ prevues: mesPrevues(), seances: mesSeances(), jours: mesJours(), douleurs: mesDouleurs(), cycles: mesCycles(), signaux: signaux(), journal: mesRecos() }) : null;

/**
 * Les propositions à montrer, et celles qui attendent. La proposition du lundi compte comme une des deux, et remplace
 * « alléger la séance » : on ne demande pas deux fois la même chose (Q432.3).
 */
export function propositions() {
  if (!affiche('recos')) return { l: /** @type {Reco[]} */ ([]), reste: 0 };
  const lundi = Boolean(lundiDuMoment()?.alleger), enPause = pauseEnCours(mesSeances()) !== null, tout = R.recommandations(donnees(), mesRecos()).filter(r => (!lundi || r.code !== 'alleger') && !(enPause && r.code === 'reprise'));   // 1.6 : pendant la pause, c'est la carte de Plan qui parle
  const max = R.MAX - (lundi ? 1 : 0);
  return { l: tout.slice(0, max), reste: Math.max(0, tout.length - max) };
}

const jourDe = (/** @type {Element} */ p) => Number(lire(p, 'jour', 0));
const nomJour = (/** @type {number} */ t) => date(t, { weekday: 'long' });
const long = (/** @type {number} */ t) => date(t, { weekday: 'long', day: 'numeric', month: 'long' });
/** La première lettre en majuscule. */
const majuscule = (/** @type {string} */ s) => s.slice(0, 1).toUpperCase() + s.slice(1);

/** Ce que dit une proposition : le constat, la proposition, et une phrase dessous. @param {Reco} r @returns {{fait: string, titre: string, sous: string}} */
export function phrases(r) {
  const p = r.prevues?.[0], src = p ? sourceDe(p) : null, parlez = src?.coach ? X.parlezEn(src.nom) : '';
  const cs = r.cycle ? sourceDe(r.cycle) : null, parlezC = cs?.coach ? X.parlezEnCycle(cs.nom) : '';
  const quand = r.cycle ? X.filRougeQuand(date(Number(lire(r.cycle, 'debut', 0)), { day: 'numeric', month: 'long' })) : X.filRougeNouveau;
  const d = r.discipline ? X.disciplines[r.discipline] : '';
  if (r.code === 'alleger' && r.signal && p) {
    const l = signaux(), hausse = l.find(s => s.code === 'hausse');
    const fait = phraseSignal(r.signal, false);
    return { fait: r.signal.sujet === 'etat' && hausse ? X.et(fait, `${X.charge(hausse.pct ?? 0)}.`) : fait, titre: jourDe(p) === PL.minuit(Date.now()) ? X.allegerAujourdhui : X.alleger(nomJour(jourDe(p))), sous: parlez || X.allegerSous };
  }
  if (r.code === 'reprise') return { fait: X.repriseFait(r.jours ?? 0), titre: X.reprise(r.prevues?.length ?? 1), sous: parlez || X.repriseSous };
  if (r.code === 'collees' && p) return { fait: X.colleesFait, titre: X.collees(nomJour(jourDe(p)), nomJour(r.vers ?? 0)), sous: parlez || X.colleesSous };
  if (r.code === 'temps') return { fait: X.tempsFait(r.jours ?? 0, r.sur ?? 0), titre: X.temps(r.n ?? 1, r.de ?? 1), sous: parlezC || X.tempsSous };
  if (r.code === 'retard' && r.objectif) return { fait: X.retardFait(String(lire(r.objectif, 'titre', '')), r.jours ?? 0), titre: X.retard, sous: X.retardSous };
  if (r.code === 'filrouge') return { fait: r.incl ? X.faibleFait(d, INCLINAISONS[/** @type {'dalle'} */ (r.incl)]?.nom ?? r.incl) : X.plateauFait(d, r.cote ?? '', r.semaines ?? 0, r.vise ?? ''), titre: X.filRouge(filRougeDe(r)), sous: [quand, parlezC].filter(Boolean).join(' ') };
  if (r.code === 'negligee' && r.objectif) return { fait: X.negligeeFait(String(lire(r.objectif, 'titre', '')), r.discipline ?? 'bloc', r.n ?? 0), titre: X.negligee(d.toLowerCase()), sous: [quand, parlezC].filter(Boolean).join(' ') };
  const f = mesExercices().find(y => y.id === r.fiche);
  return { fait: X.testFait(r.test ?? ''), titre: X.test(f?.nom ?? ''), sous: p ? [X.testSous(nomJour(jourDe(p))), parlez].filter(Boolean).join(' ') : X.testNouvelle };
}
/** @param {Reco} r */
const filRougeDe = (r) => r.incl ? INCLINAISONS[/** @type {'dalle'} */ (r.incl)]?.nom ?? r.incl : r.vise ?? '';

/** Ce qu'on a répondu, dans le journal. @param {{code: string, cle: string, gravite: number}} r @param {{fait: string, titre: string}} t @param {'appliquee'|'repoussee'|'vue'} choix */
const noter = (r, t, choix) => ajouter('reco', { date: Date.now(), code: r.code, cle: r.cle, titre: t.titre, raison: t.fait, choix, gravite: r.gravite, rouverte: false });

/** Ouvrir l'écran déjà rempli ; « appliquée » s'écrit seulement quand on enregistre. @param {HTMLElement} racine @param {() => void} retour @param {Reco} r */
export function appliquer(racine, retour, r) {
  const t = phrases(r), apres = async () => { await noter(r, t, 'appliquee'); };
  if (r.code === 'retard' && r.objectif) { editeurObjectif(racine, retour, r.objectif, { echeance: PL.plusJours(Date.now(), 42), apres }); return; }
  if (r.code === 'temps' && r.cycle) { assistant(racine, retour, { cycle: r.cycle, etape: 2, apres, regler: b => alleger(b, r.n ?? 1) }); return; }
  // sans cycle à venir, le nouveau commence quand le dernier finit
  const apresLeDernier = (/** @type {import('../noyau/plan.js').Brouillon} */ b) => { if (!r.cycle) b.debut = Math.max(PL.prochainLundi(), ...mesCycles().filter(c => PL.genreCycle(c) !== 'passe').map(PL.finCycle)); };
  if (r.code === 'filrouge') { assistant(racine, retour, { cycle: r.cycle, etape: 1, apres, regler: b => { apresLeDernier(b); b.filRouge = [b.filRouge.trim(), filRougeDe(r)].filter(Boolean).join(' · '); } }); return; }
  if (r.code === 'negligee' && r.discipline) {
    const d = r.discipline;
    assistant(racine, retour, { cycle: r.cycle, etape: 2, apres, regler: b => { apresLeDernier(b); const j = [0, 2, 4, 1, 3, 5, 6].find(k => !(b.jours[String(k)] ?? []).length); if (j !== undefined) b.jours[String(j)] = [d]; if (r.objectif && !b.objectifs.includes(r.objectif.id)) b.objectifs.push(r.objectif.id); } });
    return;
  }
  ecranAppliquer(racine, retour, r);
}
/** Garder n séances par semaine : on retire d'abord là où il y en a deux le même jour, puis la fin de la semaine. @param {import('../noyau/plan.js').Brouillon} b @param {number} n */
function alleger(b, n) {
  while (PL.seancesParSemaine(b.jours) > n) {
    const j = [6, 5, 4, 3, 2, 1, 0].map(String).filter(k => (b.jours[k] ?? []).length).sort((x, y) => (b.jours[y] ?? []).length - (b.jours[x] ?? []).length)[0];
    if (j === undefined) return;
    b.jours[j] = b.jours[j].slice(0, -1);
  }
}

/** La seconde proposition, si on l'a dépliée ; gardé tant que l'app tourne. */
let depliee = '';

/** Pourquoi : le constat, la règle, et ce que l'app n'est pas. @param {Reco} r */
const pourquoi = (r) => panneau(X.pourquoi, () => [h('p', { style: 'margin:0;font-weight:700;line-height:1.45' }, phrases(r).fait), ...(r.signal ? raisons(r.signal).map(x => h('p', { style: 'margin:0;line-height:1.5' }, x)) : []), h('p', { style: 'margin:0;line-height:1.5' }, X.regles[r.code]), h('p.petit', { style: 'margin:0' }, X.conventions)]);

/** Combien de choses sont à surveiller : une par douleur, proposition ou constat. */
export function nASurveiller() {
  const l = signaux(), { l: props } = propositions(), dits = props.some(r => r.code === 'alleger'), reprise = props.some(r => r.code === 'reprise');
  return l.filter(s => s.sujet === 'douleur').length + props.length + l.filter(s => s.sujet !== 'douleur' && !(dits && (s.sujet === 'etat' || s.code === 'hausse')) && !(reprise && s.code === 'reprise')).length;
}

/**
 * « À surveiller », en tête de Data › Corps (Rec1) : les douleurs d'abord, avec un message seulement ; puis deux propositions au
 * plus, chacune avec son constat ; puis les constats qui n'ont pas de proposition.
 * @param {HTMLElement} racine @param {() => void} revenir @param {(s: Signal) => void} ouvrir
 * @returns {Array<HTMLElement|false>}
 */
export function carteSurveiller(racine, revenir, ouvrir) {
  const l = signaux(), { l: props, reste } = propositions(), S = T.surveiller;
  const dits = props.some(r => r.code === 'alleger'), reprise = props.some(r => r.code === 'reprise');
  const autres = l.filter(s => s.sujet !== 'douleur' && !(dits && (s.sujet === 'etat' || s.code === 'hausse')) && !(reprise && s.code === 'reprise'));
  const journal = mesRecos().filter(e => ['appliquee', 'repoussee'].includes(String(lire(e, 'choix', ''))));
  const n = (/** @type {string} */ c) => journal.filter(e => String(lire(e, 'choix', '')) === c).length;
  const repousser = async (/** @type {Reco} */ r) => { await noter(r, phrases(r), 'repoussee'); message(X.repousseeOk); revenir(); };
  const corps = !l.length && !props.length
    ? h('section.carte.rien-a-surveiller', { 'data-nom': 'surveiller' }, h('span', '✓ ', S.rien))
    : h('section.carte', { 'data-nom': 'surveiller', style: 'gap:2px' }, h('h2', S.titre),
      ...l.filter(s => s.sujet === 'douleur').map(s => ligneSignal(s, ouvrir)),
      // 1.5.1 (N5) : la première proposition ouverte, la seconde en une ligne à toucher
      ...props.map((r, i) => { const t = phrases(r); if (i > 0 && depliee !== r.cle) return h('button.reco-fermee', { 'data-reco': r.code, on: { click: () => { depliee = r.cle; revenir(); } } }, r.signal ? pastilleMot(r.signal.niveau) : h('span.mot.prop', X.proposition), h('b', t.titre), h('span.fleche', '›')); return h('div.une-reco', { 'data-reco': r.code },
        h('span.tete-reco', r.signal ? pastilleMot(r.signal.niveau) : h('span.mot.prop', X.proposition), h('button.btn.petit-btn.pourquoi-reco', { on: { click: () => pourquoi(r) } }, `${X.pourquoi} ⓘ`)),
        h('span', t.fait), h('div.bloc-reco', h('b', t.titre), h('span.petit', t.sous)),
        h('div.rangee.deux', h('button.btn', { on: { click: () => repousser(r) } }, X.pasMaintenant), h('button.btn.principal', { on: { click: () => appliquer(racine, revenir, r) } }, X.appliquer))); }),
      ...autres.map(s => ligneSignal(s, ouvrir)));
  return [corps, (reste > 0 || journal.length > 0) && h('div.lignes', { 'data-nom': 'recos-suite' },
    reste > 0 && h('div.ligne', h('span.lib', X.autres(reste), h('span.petit', reste > 1 ? X.autresAide : X.autreAide))),
    h('button.ligne', { 'data-nom': 'journal-recos', on: { click: () => ecranJournal(racine, revenir) } }, h('span.lib', X.journal, h('span.petit', X.compte(n('appliquee'), n('repoussee')))), h('span.val', '›')))];
}

/** Le filtre du journal, gardé tant que l'app tourne. */
let filtre = /** @type {'toutes'|'appliquee'|'repoussee'} */ ('toutes');
/** Le journal des recommandations (Rec3). @param {HTMLElement} racine @param {() => void} retour */
export function ecranJournal(racine, retour) {
  const ici = () => ecranJournal(racine, retour);
  const tout = mesRecos().filter(e => ['appliquee', 'repoussee'].includes(String(lire(e, 'choix', '')))), n = (/** @type {string} */ c) => tout.filter(e => String(lire(e, 'choix', '')) === c).length;
  const l = tout.filter(e => filtre === 'toutes' || String(lire(e, 'choix', '')) === filtre), rouvrables = affiche('recos') ? R.rouvrables(donnees(), mesRecos()) : new Set();
  /** @type {Map<string, Element[]>} */
  const mois = new Map();
  for (const e of l) { const m = majuscule(date(Number(lire(e, 'date', 0)), { month: 'long', year: 'numeric' })); mois.set(m, [...(mois.get(m) ?? []), e]); }
  const rouvrir = async (/** @type {Element} */ e) => { await changer(coffre.trouver(e.id) ?? e, { rouverte: true }); message(X.rouverte); retour(); };
  afficher(racine, h('section.ecran', { 'data-ecran': 'journal-recos' },
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('div.titres', h('h1', X.titre))),
    h('div.contenu',
      h('div.segments', { role: 'group', 'aria-label': X.journal }, ...(/** @type {const} */ ([['toutes', X.toutes(tout.length)], ['appliquee', X.appliquees(n('appliquee'))], ['repoussee', X.repoussees(n('repoussee'))]])).map(([k, t]) => h('button', { 'aria-pressed': String(filtre === k), on: { click: () => { filtre = k; ici(); } } }, t))),
      !l.length && h('p.aide', X.journalVide),
      ...[...mois].map(([m, es]) => h('section.carte', { style: 'gap:2px' }, h('h2', m), ...es.map(e => { const oui = String(lire(e, 'choix', '')) === 'appliquee'; return h('div.entree-reco',
        h('span.tete-reco', h('span.petit', dateCourte(Number(lire(e, 'date', 0)))), h('span.mot', { class: oui ? 'hausse' : 'repoussee' }, oui ? X.appliquee : X.repoussee)),
        h('b', String(lire(e, 'titre', ''))), h('span.petit', String(lire(e, 'raison', ''))),
        rouvrables.has(e.id) && h('button.btn.contour.moyen', { on: { click: () => rouvrir(e) } }, X.rouvrir)); }))),
      h('p.petit', { style: 'margin:0' }, X.journalAide))));
}

/**
 * « Appliquer… » (Rec2) : la séance déjà remplie, ce qui change à côté de ce qui était prévu ; tout se corrige.
 * @param {HTMLElement} racine @param {() => void} retour @param {Reco} r
 */
export function ecranAppliquer(racine, retour, r) {
  const t = phrases(r), P = T.plan, auj = PL.minuit(Date.now());
  const fiche = r.fiche ? mesExercices().find(f => f.id === r.fiche) : undefined;
  /** @typedef {{p: Element|null, act: string, titre: string, duree: {avant: number, apres: number}, effort: {avant: number, apres: number}, jour: {avant: number, apres: number}, etapes: Array<{avant: string, texte: string}>}} Etat */
  /** @returns {Etat[]} */
  const depart = () => {
    if (!r.prevues?.length && fiche) {
      const pris = new Set(mesPrevues().filter(p => PL.statut(p, mesSeances()) !== 'sautee').map(p => PL.minuit(jourDe(p)))), act = mesActivites().find(a => a.cle === 'maison' && !a.masquee)?.cle ?? mesActivites().find(a => !a.masquee)?.cle ?? 'maison';
      const jour = [1, 2, 3, 4, 5, 6, 7].map(k => PL.plusJours(auj, k)).find(j => !pris.has(j)) ?? PL.plusJours(auj, 1);
      return [{ p: null, act, titre: fiche.nom, duree: { avant: 0, apres: Math.max(15, Math.ceil(fiche.minutes / 5) * 5) }, effort: { avant: 0, apres: 0 }, jour: { avant: 0, apres: jour }, etapes: [{ avant: '', texte: `« ${fiche.nom} »` }] }];
    }
    return (r.prevues ?? []).map(p => {
      const act = String(lire(p, 'activite', '')), d = Number(lire(p, 'duree', 0)), e = Number(lire(p, 'effort', 0)), memes = PL.etapesDe(p).map(x => ({ avant: x, texte: x }));
      const a = r.code === 'alleger' || r.code === 'reprise' ? R.allegee(p, r.code, Math.round((PL.dureeHabituelle(mesSeances(), act) ?? 0) / 60_000 / 5) * 5) : null;
      return { p, act, titre: titrePrevue(p), duree: a?.duree ?? { avant: d, apres: d }, effort: a?.effort ?? { avant: e, apres: e }, jour: { avant: jourDe(p), apres: r.vers || jourDe(p) }, etapes: a?.etapes ?? (fiche ? [...memes, { avant: '', texte: `« ${fiche.nom} »` }] : memes) };
    });
  };
  const etats = depart(), neuve = !etats[0]?.p, zone = h('div.contenu');
  const src = etats[0]?.p ? sourceDe(etats[0].p) : null;
  /** Une valeur : celle d'avant barrée, la nouvelle à toucher. @param {string} lib @param {string} avant @param {string} apres @param {() => void} f */
  const valeur = (lib, avant, apres, f) => h('div.ligne-change', h('b', lib), avant && avant !== apres ? h('s.petit', avant) : null, h('button.val-change', { 'aria-label': X.changerValeur(lib, apres), on: { click: f } }, `${apres} ✎`));
  /** @param {Etat} x @param {number} i */
  const changerEtape = (x, i) => panneau(X.textEtape, fermer => {
    const e = x.etapes[i], el = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'text', maxlength: 200, 'aria-label': X.textEtape })); el.value = e.texte;
    return [h('label.champ', X.textEtape, el), e.avant && e.avant !== e.texte ? h('button.btn', { on: { click: () => { e.texte = e.avant; fermer(); dessiner(); } } }, X.garderEtape) : null, h('button.btn.principal', { on: { click: () => { e.texte = el.value.trim() || e.avant; fermer(); dessiner(); } } }, T.enregistrer)];
  });
  const minutes = (/** @type {number} */ m) => m ? m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, '0')}` : ''}` : P.environ(m) : X.pasDit;
  const dessiner = () => zone.replaceChildren(...[
    h('section.carte.bloc-prop', h('span.tete-reco.gauche', h('span.mot.prop', X.proposition), h('span', t.fait)), src?.coach && h('span.petit', X.parlezEnLong(src.nom))),
    ...etats.flatMap((x, k) => [
      etats.length > 1 && h('span.etiquette', `${long(x.jour.avant)} · ${x.titre}`),
      h('section.carte', { style: 'gap:2px', 'data-nom': `change-${k}` }, h('h2', X.change),
        (r.code === 'collees' || neuve) && valeur(X.jour, x.jour.avant ? dateCourte(x.jour.avant) : '', dateCourte(x.jour.apres), () => roue(X.jour, [{ valeurs: Array.from({ length: 14 }, (_, i) => PL.plusJours(auj, i)).map(j => ({ v: j, t: dateCourte(j) })), choix: x.jour.apres }], ([v]) => { x.jour.apres = Number(v); dessiner(); })),
        r.code !== 'collees' && valeur(X.duree, x.duree.avant ? minutes(x.duree.avant) : '', minutes(x.duree.apres), () => roue(X.duree, [{ valeurs: [{ v: 0, t: X.pasDit }, ...nombres(5, 240, 5, minutes)], choix: x.duree.apres }], ([v]) => { x.duree.apres = Number(v); dessiner(); })),
        r.code !== 'collees' && valeur(X.effortVise, x.effort.avant ? String(x.effort.avant) : '', x.effort.apres ? String(x.effort.apres) : X.pasDit, () => roue(X.effortVise, [{ valeurs: [{ v: 0, t: X.pasDit }, ...nombres(1, 10)], choix: x.effort.apres }], ([v]) => { x.effort.apres = Number(v); dessiner(); }))),
      r.code !== 'collees' && h('section.carte', { style: 'gap:2px' }, h('h2', X.etapes), !x.etapes.length && h('span.petit', X.aucuneEtape),
        ...x.etapes.map((e, i) => { const autre = e.avant !== e.texte; return h('button.ligne-etape', { on: { click: () => changerEtape(x, i) } }, h('span.lib', e.texte, h('span.petit', !autre ? X.inchange : e.avant ? X.remplace(e.avant) : '')), autre && h('span.mot.prop', e.avant ? X.changee : X.ajoutee)); }))
    ]),
    h('p.petit', { style: 'margin:0' }, X.rienAvant)
  ].filter(x => x instanceof Node));
  const enregistrer = async () => {
    await ensemble(async () => {
      for (const x of etats) {
        const v = { duree: x.duree.apres, effort: x.effort.apres, etapes: x.etapes.map(e => e.texte).filter(Boolean) };
        if (!x.p) { await ajouter('prevue', { activite: x.act, source: 'moi', coach: '', titre: x.titre, consigne: '', planB: '', salle: '', ...v, jour: x.jour.apres }); continue; }
        const p = coffre.trouver(x.p.id) ?? x.p, bouge = x.jour.apres !== x.jour.avant;
        const change = r.code !== 'collees' && JSON.stringify(v.etapes) !== JSON.stringify(PL.etapesDe(p));
        // 1.6 : une étape changée à la main fait une séance en texte
        await changer(p, { ...(r.code === 'collees' ? {} : { ...v, allegee: true, ...(change && /** @type {unknown[]} */ (lire(p, 'parties', [])).length ? { parties: [] } : {}) }), ...(bouge ? { jour: x.jour.apres, deplacee: true } : {}) });
      }
      await noter(r, t, 'appliquee');
    });
    message(X.appliqueeOk); retour();
  };
  dessiner();
  const p0 = etats[0];
  afficher(racine, h('section.ecran', { 'data-ecran': `appliquer:${r.code}` },
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('div.titres', h('h1', neuve ? X.ajouterSeance : etats.length > 1 ? X.modifierN : X.modifier), h('span.sous-titre', [etats.length === 1 && p0.jour.avant ? long(p0.jour.avant) : '', etats.length === 1 ? nomAct(p0.act) : '', src?.coach ? src.court : ''].filter(Boolean).join(' · ')))),
    zone, h('div.bas.rangee', h('button.btn', { on: { click: retour } }, X.annuler), h('button.btn.principal', { on: { click: enregistrer } }, T.enregistrer))));
}

/** Le point du lundi, en tête de Plan › Semaine (Rec4). @param {HTMLElement} _racine @param {() => void} revenir @returns {HTMLElement|null} */
export function carteLundi(_racine, revenir) {
  const x = lundiDuMoment(), L = X.lundi;
  if (!x) return null;
  const a = affiche('recos') ? x.alleger : null, titre = a ? L.alleger(a.n - 1, a.n) : L.titre, raison = a ? phraseSignal(a.signal, false) : '';
  const repondre = async (/** @type {'appliquee'|'repoussee'|'vue'} */ choix) => { await ajouter('reco', { date: Date.now(), code: 'lundi', cle: x.cle, titre, raison, choix, gravite: a?.gravite ?? 0, rouverte: false }); };
  const choisir = () => a && panneau(L.laquelle, fermer => [h('p.petit', { style: 'margin:0' }, L.laquelleAide), h('div.lignes', ...a.reste.map(p => { const s = sourceDe(p); return h('button.ligne', { on: { click: async () => { await changer(coffre.trouver(p.id) ?? p, { sautee: true, raisonSaut: PL.ALLEGE }); await repondre('appliquee'); fermer(); message(L.retiree); revenir(); } } },
    h('span.lib', `${majuscule(nomJour(jourDe(p)))} · ${titrePrevue(p)}`, h('span.petit', [nomAct(String(lire(p, 'activite', ''))), s.coach ? X.parlezEn(s.nom) : ''].filter(Boolean).join(' · '))), h('span.val', '›')); }))]);
  const boite = (/** @type {string} */ t, /** @type {string} */ v) => h('span', h('span.petit', t), h('b', v));
  const plus = x.faites - x.faitesPrevues;
  const corps = (/** @type {() => void} */ fermer) => [h('div.ligne-titre-carte', h('b', a ? L.titre : ''), x.semaines > 0 && x.semaine > 0 && h('span.mot.prop', L.badge(x.semaine, x.semaine + 1, x.semaines))), h('span.petit', L.passee(x.phase ? nomPhase(x.phase) : '')),
    h('div.trois-faits', boite(L.seances, x.sur ? L.sur(x.faitesPrevues, x.sur) : String(x.faites)), boite(L.effort, x.effort ? un(x.effort) : '—'), boite(L.forme, x.forme ? T.jour.formes[/** @type {'1'} */ (String(x.forme))].toLowerCase() : '—')),
    h('span', [L.douleurs(x.douleurs), x.sautees.length ? L.sautees(x.sautees) : '', x.sur && plus > 0 ? L.enPlus(plus) : ''].filter(Boolean).join(' ')),
    a && h('div.bloc-reco', h('b', titre), h('span.petit', `${raison} ${L.rattrape}`)),
    a ? h('div.rangee.deux', h('button.btn', { on: { click: async () => { await repondre('repoussee'); revenir(); } } }, L.garder), h('button.btn.contour', { on: { click: choisir } }, L.choisir))
      : h('button.btn.principal', { on: { click: async () => { fermer(); await repondre('vue'); revenir(); } } }, L.vu)];
  if (a) return h('section.carte', { 'data-nom': 'lundi', style: 'gap:8px' }, ...corps(() => {}));
  // 1.5.1 (N4) : rien à proposer, une ligne suffit ; un toucher ouvre le détail
  const bien = x.sur > 0 && x.faitesPrevues / x.sur >= 2 / 3;
  return h('button.carte-lien.ligne-point', { 'data-nom': 'lundi', on: { click: () => panneau(L.titre, corps) } },
    h('span.corps', h('b', L.titre), h('span.petit', [x.sur ? L.seancesSur(x.faitesPrevues, x.sur) : L.nSeances(x.faites), x.effort ? L.effortDe(un(x.effort)) : '', x.forme ? T.jour.formes[/** @type {'1'} */ (String(x.forme))].toLowerCase() : ''].filter(Boolean).join(' · '))),
    x.sur > 0 && h('span.mot', { class: bien ? 'hausse' : 'gris' }, bien ? L.bienSuivi : L.enPartie), h('span.fleche', '›'));
}
