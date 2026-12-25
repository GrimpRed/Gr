// Santé, État et « À surveiller » (Gᴿ 1.1, D15, Q241, Q269, D13, toile page 24, Moi1 et Moi3).
// Des repères et des phrases, jamais un diagnostic. Tout est donnée de santé (D3) : chiffré, jamais partagé
// sans l'accord de l'athlète. Un épisode suit une blessure du début au retour, avec ses propres mots.

import { h, afficher, panneau, message, picto, PICTOS } from './dom.js';
import { T } from '../textes.js';
import * as coffre from '../stockage/coffre.js';
import { ajouter, changer, supprimer } from '../session.js';
import { lire } from '../noyau/modele.js';
import { JOUR } from '../noyau/calculs.js';
import { minuit } from '../noyau/plan.js';
import { isoJour } from '../noyau/fiches.js';
import { suites, suitesEnCours, signalDouleur, parZone } from '../noyau/surveiller.js';
import { panneauDouleur } from './seance.js';
import { panneauEncoreMal, panneauOptions, zoneCote, optionsJour, debutDeCycle } from './monjour.js';
import { courbe } from './graphes.js';
import { iso, depuisIso } from './prevue.js';
import { choisirExercice, ecranFiche } from './bibliotheque.js';
import { affiche, date, mesDouleurs, mesEpisodes, mesExercices, mesJours, pastilleMot, touteLaCarriere } from './plancommun.js';

/** @typedef {import('../noyau/modele.js').Element} Element */
/** @typedef {import('../noyau/surveiller.js').Signal} Signal */
/** @typedef {'avis'|'reeducation'|'retour'|'rechute'|'note'} Sorte */
/** @typedef {{date: number, sorte: Sorte, texte: string}} Ligne */

const S = T.sante, V = T.surveiller, E = T.etat;
const jma = (/** @type {number} */ t) => date(t, { day: 'numeric', month: 'short', year: 'numeric' });
/** Zone et côté d'un élément (douleur ou épisode). */
const lieu = zoneCote;

/** Le conseil qui suit un constat : seulement si les recommandations sont allumées (1.5, Q432.5). */
export const conseilDe = () => affiche('recos') ? ` ${V.alleger}` : '';
/** La phrase d'un signal. @param {Signal} s @param {boolean} [conseil] avec le conseil */
export function phraseSignal(s, conseil = true) {
  const suite = conseil ? conseilDe() : '';
  if (s.sujet === 'douleur' && s.douleur) return `${V.douleur(lieu(s.douleur), `${V.codesDouleur[/** @type {'forte'} */ (s.code)]}, ${s.n}/10, ${V.depuisJours(s.jours ?? 0)}`)}${s.niveau === 'important' ? ` ${V.examiner}` : ''}`;
  if (s.sujet === 'etat') { const p = s.codes.map(c => V.codesEtat[/** @type {'forme'} */ (c)]).join(', '); return `${p[0].toUpperCase()}${p.slice(1)}.${suite}`; }
  return s.code === 'reprise' ? V.reprise(s.jours ?? 0) : `${V.hausse(s.pct ?? 0)}.${s.croise ? suite : ''}`;
}
/** Un signal en deux mots (ligne « n à régler »). @param {Signal} s */
export const titreSignal = (s) => s.sujet === 'douleur' && s.douleur ? lieu(s.douleur) : s.sujet === 'etat' ? V.fatigue : V.charge;
/** @param {Signal} s */
export const raisons = (s) => s.sujet === 'douleur' ? s.codes.map(c => V.raisonsDouleur[/** @type {'forte'} */ (c)]) : s.sujet === 'etat' ? [V.raisonEtat] : [s.code === 'reprise' ? V.raisonReprise : V.raisonHausse];

/** Un constat de « À surveiller » : son mot, sa phrase, et pourquoi. @param {Signal} s @param {(s: Signal) => void} ouvrir */
export const ligneSignal = (s, ouvrir) => h('div.ligne-signal', h('button.corps-signal', { on: { click: () => ouvrir(s) } }, pastilleMot(s.niveau), h('span', phraseSignal(s))),
  h('button.info', { 'aria-label': V.pourquoi, on: { click: () => panneau(V.pourquoi, () => [h('p', { style: 'margin:0;font-weight:700;line-height:1.45' }, phraseSignal(s)), ...raisons(s).map(r => h('p', { style: 'margin:0;line-height:1.5' }, r)), h('p.petit', { style: 'margin:0' }, V.conventions)]) } }, 'ⓘ'));

/** @param {HTMLElement} racine @param {() => void} retour */
export function ecranSante(racine, retour) {
  const ici = () => ecranSante(racine, retour);
  touteLaCarriere('[data-nom="sante"]', ici);
  const douleurs = mesDouleurs(), episodes = mesEpisodes();
  const toutes = suites(douleurs), cours = suitesEnCours(douleurs);
  const ouvert = (/** @type {Element} */ d) => episodes.find(e => !lire(e, 'fin', 0) && lire(e, 'zone', '') === lire(d, 'zone', '') && lire(e, 'cote', '') === lire(d, 'cote', ''));
  const zones = parZone(douleurs, episodes);
  const max = Math.max(1, ...zones.map(z => z.n + z.episodes));
  afficher(racine, h('section.ecran', { 'data-nom': 'sante' },
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('div.titres', h('h1', S.titre), h('span.sous-titre', S.sousTitre)),
      h('button.icone', { 'aria-label': S.ajouter, on: { click: () => panneau(S.ajouter, fermer => [h('div.lignes',
        h('button.ligne', { on: { click: () => { fermer(); panneauDouleur('', ici); } } }, h('span.lib', S.noterDouleur), h('span.val', '›')),
        h('button.ligne', { on: { click: () => { fermer(); editeurEpisode(racine, ici); } } }, h('span.lib', S.nouvelEpisode, h('span.petit', S.aucunEpisode)), h('span.val', '›')))]) } }, '+')),
    h('div.contenu',
      h('section.carte', { 'data-nom': 'en-cours' }, h('div.ligne-titre-carte', h('b', S.enCours), h('span.petit', String(cours.length))),
        !cours.length && h('span.petit', S.aucune),
        ...cours.map(s => {
          const d = s.notes[s.notes.length - 1];
          const m = toutes.find(y => y.notes[0].id === s.notes[0].id) ?? s;
          const g = signalDouleur(m, toutes);
          const oui = s.notes.filter(x => lire(x, 'suiviDe', '')).length;
          const ep = ouvert(d);
          return h('div.douleur-en-cours',
            h('button.corps-signal', { on: { click: () => panneauEncoreMal(d.id, ici) } }, g ? pastilleMot(g.niveau) : null, h('span', h('b', lieu(d)), h('span.petit', [S.notee(Number(lire(d, 'intensite', 0)), s.notes.length, date(Number(lire(s.notes[0], 'heure', 0)), { day: 'numeric', month: 'short' })), oui ? S.encore(oui) : ''].filter(Boolean).join(' · '))), h('span.fleche', '›')),
            g?.niveau === 'important' && h('div.rappel', { style: 'padding:10px 12px' }, h('span', h('b', V.examiner), ` ${S.diagnostic}`)),
            ep ? h('button.ligne', { on: { click: () => ficheEpisode(racine, ep.id, ici) } }, h('span.lib', String(lire(ep, 'titre', '')), h('span.petit', `${S.episode} · ${S.enCoursMot}`)), h('span.val', '›'))
              : h('button.ligne', { 'data-nom': 'ouvrir-episode', on: { click: () => editeurEpisode(racine, ici, { douleur: s.notes[0] }) } }, h('span.lib', S.ouvrirEpisode, h('span.petit', S.depuisDouleur)), h('span.val', '›')));
        })),
      h('section.carte', { 'data-nom': 'episodes', style: 'gap:2px' }, h('h2', S.episodes), !episodes.length ? h('span.petit', S.aucunEpisode)
        : h('div.lignes.lignes-plates', ...episodes.map(e => { const deb = Number(lire(e, 'debut', 0)), fin = Number(lire(e, 'fin', 0)); return h('button.ligne', { on: { click: () => ficheEpisode(racine, e.id, ici) } },
          h('span.lib', String(lire(e, 'titre', '')), h('span.petit', `${jma(deb)} · ${S.dureeJours(Math.max(1, Math.round(((fin || Date.now()) - deb) / JOUR)))}`)), h('span.mot', { class: fin ? 'stable' : 'surveiller' }, fin ? S.termine : S.enCoursMot), h('span.val', '›')); }))),
      zones.length > 0 && h('section.carte', h('h2', S.parZone), ...zones.map(z => h('div.ligne-zone', h('span', T.seance.zones[/** @type {'doigts'} */ (z.zone)] ?? z.zone), h('span.barre-obj.douleur', h('span', { style: `width:${Math.round((z.n + z.episodes) / max * 100)}%` })), h('span.petit', S.nFois(z.n, z.episodes))))),
      h('p.petit.prive', picto(PICTOS.cadenas, { taille: 13 }), S.prive))));
}

/** Ouvrir ou modifier un épisode. @param {HTMLElement} racine @param {() => void} retour @param {{douleur?: Element, episode?: Element}} [o] */
export function editeurEpisode(racine, retour, o = {}) {
  const e = o.episode, src = e ?? o.douleur;
  const v = { zone: src ? String(lire(src, 'zone', '')) : '', cote: src ? String(lire(src, 'cote', '')) : 'gauche' };
  const titre = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'text', maxlength: 60, value: e ? String(lire(e, 'titre', '')) : o.douleur ? lieu(o.douleur) : '', placeholder: S.titreAide, 'aria-label': S.titreEpisode }));
  const deb = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'date', max: iso(Date.now()), value: iso(e ? Number(lire(e, 'debut', 0)) : o.douleur ? Number(lire(o.douleur, 'heure', 0)) : Date.now()), 'aria-label': S.debut }));
  const zone = h('div', { style: 'display:flex;flex-direction:column;gap:12px' });
  const d = () => zone.replaceChildren(
    h('div.groupe', h('span.titre', S.zone), h('div.rangee', { style: 'gap:6px' }, ...Object.entries(T.seance.zones).map(([k, l]) => h('button.boite', { 'aria-pressed': String(v.zone === k), style: 'padding:0 12px;flex:none', on: { click: () => { v.zone = k; d(); } } }, l)))),
    h('div.segments', { role: 'group', 'aria-label': S.cote }, ...Object.entries(T.seance.cotes).map(([k, l]) => h('button', { 'aria-pressed': String(v.cote === k), on: { click: () => { v.cote = k; d(); } } }, l))));
  d();
  const enregistrer = async () => {
    const val = { zone: v.zone || 'autre', cote: v.cote, debut: deb.value ? depuisIso(deb.value) : minuit(Date.now()), titre: titre.value.trim() || T.seance.zones[/** @type {'doigts'} */ (v.zone || 'autre')] };
    if (e) { await changer(coffre.trouver(e.id) ?? e, val); retour(); return; }
    const n = await ajouter('episode', { ...val, fin: 0, douleur: o.douleur?.id ?? '', lignes: [], exercices: [] });
    ficheEpisode(racine, n.id, retour);
  };
  afficher(racine, h('section.ecran', { 'data-nom': 'editeur-episode' },
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('h1', e ? S.modifierEpisode : S.nouvelEpisode)),
    h('div.contenu', h('label.champ', S.titreEpisode, titre), zone, h('label.champ', S.debut, deb), h('p.petit.prive', picto(PICTOS.cadenas, { taille: 13 }), S.prive)),
    h('div.bas.rangee', h('button.btn', { on: { click: retour } }, T.cycle.annuler), h('button.btn.principal', { on: { click: enregistrer } }, e ? T.enregistrer : S.creer))));
}

/** Un épisode en ligne du temps. @param {HTMLElement} racine @param {string} id @param {() => void} retour */
export function ficheEpisode(racine, id, retour) {
  const e = coffre.trouver(id);
  if (!e || lire(e, 'supprime', false)) { retour(); return; }
  const ici = () => ficheEpisode(racine, id, retour);
  /** @type {Ligne[]} */
  const lignes = lire(e, 'lignes', []);
  const deb = Number(lire(e, 'debut', 0)), fin = Number(lire(e, 'fin', 0));
  /** @type {string[]} */
  const exos = lire(e, 'exercices', []);
  const fiches = mesExercices().filter(f => exos.includes(f.id));
  const d0 = coffre.trouver(String(lire(e, 'douleur', '')));
  /** Écrire ou changer une étape. @param {number} [i] */
  const etape = (i) => {
    const l = i === undefined ? undefined : lignes[i];
    const v = { sorte: /** @type {Sorte} */ (l?.sorte ?? 'avis') };
    const t = /** @type {HTMLTextAreaElement} */ (h('textarea.texte', { rows: 4, maxlength: 1000, 'aria-label': S.texte })); t.value = l?.texte ?? '';
    const q = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'date', value: iso(l?.date ?? Date.now()), 'aria-label': S.date }));
    const zone = h('div', { style: 'display:flex;flex-direction:column;gap:8px' });
    const d = () => zone.replaceChildren(h('div.boites', { style: 'grid-template-columns:1fr 1fr', role: 'group', 'aria-label': S.plusEtape }, ...(/** @type {Sorte[]} */ (['avis', 'reeducation', 'retour', 'rechute', 'note'])).map(k => h('button.boite', { 'aria-pressed': String(v.sorte === k), style: 'min-height:44px', on: { click: () => { v.sorte = k; d(); } } }, S.sortes[k]))), h('span.petit', S.sortesAide[v.sorte]));
    d();
    const garder = async (/** @type {Ligne[]} */ n) => { await changer(coffre.trouver(id) ?? e, { lignes: n.sort((a, b) => a.date - b.date) }); ici(); };
    panneau(l ? S.sortes[l.sorte] : S.plusEtape, fermer => [zone, h('label.champ', S.date, q), h('label.champ', S.texte, t),
      h('button.btn.principal', { on: { click: async () => { const n = { date: q.value ? depuisIso(q.value) : minuit(Date.now()), sorte: v.sorte, texte: t.value.trim() }; fermer(); await garder(l ? lignes.map((x, j) => j === i ? n : x) : [...lignes, n]); } } }, T.enregistrer),
      l && h('button.btn.danger', { on: { click: async () => { fermer(); await garder(lignes.filter((_, j) => j !== i)); message(S.etapeSupprimee, { annuler: async () => { await garder(lignes); } }); } } }, S.supprimerEtape)]);
  };
  const point = (/** @type {string} */ titre, /** @type {string} */ sous, /** @type {(() => void)|null} */ f) => h(f ? 'button.point-episode' : 'div.point-episode', f ? { on: { click: f } } : {}, h('span.rond-episode', { 'aria-hidden': 'true' }), h('span', h('b', titre), h('span.petit', sous)));
  const options = () => panneau(S.episode, fermer => [h('div.lignes',
    h('button.ligne', { on: { click: () => { fermer(); editeurEpisode(racine, ici, { episode: e }); } } }, h('span.lib', S.modifierEpisode), h('span.val', '›')),
    fin > 0 && h('button.ligne', { on: { click: async () => { fermer(); await changer(e, { fin: 0 }); ici(); } } }, h('span.lib', S.rouvrir), h('span.val', '›')),
    h('button.ligne', { on: { click: async () => { fermer(); const r = await supprimer([e]); retour(); message(S.supprime, { annuler: async () => { await r(); retour(); } }); } } }, h('span.lib', { style: 'color:var(--echec-texte)' }, S.supprimer)))]);
  afficher(racine, h('section.ecran', { 'data-nom': 'episode', 'data-ecran': `episode:${id}` },
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('h1', S.episode), h('button.icone', { 'aria-label': T.options, on: { click: options } }, '⋯')),
    h('div.contenu',
      h('section.carte', h('div.ligne-titre-carte', h('b.titre-episode', String(lire(e, 'titre', ''))), h('span.mot', { class: fin ? 'stable' : 'surveiller' }, fin ? S.termine : S.enCoursMot)), h('span.petit', lieu(e)),
        h('div.fil-episode',
          point(S.debut, [jma(deb), d0 ? `${T.seance.douleur.toLowerCase()} ${lire(d0, 'intensite', 0)}/10` : ''].filter(Boolean).join(' · '), null),
          ...lignes.map((l, i) => point(S.sortes[l.sorte] ?? l.sorte, [jma(l.date), l.texte].filter(Boolean).join(' · '), () => etape(i))),
          fin > 0 && point(S.fin, [jma(fin), S.dureeJours(Math.max(1, Math.round((fin - deb) / JOUR)))].join(' · '), null)),
        h('button.btn.tonal', { 'data-nom': 'plus-etape', on: { click: () => etape() } }, S.plusEtape)),
      h('section.carte', { style: 'gap:4px' }, h('h2', S.exercices), h('span.petit', S.exercicesAide),
        h('div.lignes.lignes-plates', ...fiches.map(f => h('div.ligne-batterie', h('button.ligne', { on: { click: () => ecranFiche(racine, f.id, ici) } }, h('span.lib', f.nom, h('span.petit', S.fois(f.dates.filter(x => x >= isoJour(deb) && (!fin || x <= isoJour(fin))).length))), h('span.val', '›')),
          h('button.btn.petit-btn.discret', { 'aria-label': S.retirerExercice(f.nom), on: { click: async () => { await changer(coffre.trouver(id) ?? e, { exercices: exos.filter(x => x !== f.id) }); ici(); } } }, '✕')))),
        h('button.btn.ajout.petit-btn', { style: 'align-self:flex-start', on: { click: () => choisirExercice(async (_, idf) => { await changer(coffre.trouver(id) ?? e, { exercices: [...new Set([...exos, idf])] }); ici(); }) } }, S.plusExercice)),
      h('p.petit.prive', picto(PICTOS.cadenas, { taille: 13 }), `${S.prive} ${S.diagnostic}`)),
    !fin && h('div.bas', h('button.btn.principal', { 'data-nom': 'finir-episode', on: { click: () => panneau(S.finir, fermer => { const q = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'date', value: iso(Date.now()), max: iso(Date.now()), min: iso(deb), 'aria-label': S.date })); return [h('span.petit', S.finirAide), h('label.champ', S.date, q), h('button.btn.principal', { on: { click: async () => { fermer(); await changer(coffre.trouver(id) ?? e, { fin: Math.max(deb, q.value ? depuisIso(q.value) : minuit(Date.now())) }); ici(); } } }, S.finir)]; }) } }, S.finir))));
}

/** Les points d'une valeur de Mon jour depuis n jours. @param {string} k @param {number} jours */
export function pointsJour(k, jours) {
  const de = minuit(Date.now()) - (jours - 1) * JOUR;
  return mesJours().map(j => ({ t: new Date(`${lire(j, 'date', '')}T12:00`).getTime(), v: Number(lire(j, k, 0)) })).filter(p => p.v > 0 && p.t >= de && p.t <= Date.now() + JOUR).sort((a, b) => a.t - b.t);
}

const periode = { i: 0 };
/** État : la nuit, la forme et ce qu'on suit en plus. @param {HTMLElement} racine @param {() => void} retour */
export function ecranEtat(racine, retour) {
  const ici = () => ecranEtat(racine, retour);
  touteLaCarriere('[data-nom="etat"]', ici);
  const jours = [28, 91, 365][periode.i];
  const de = Date.now() - jours * JOUR;
  const opts = optionsJour();
  /** @param {string} k @param {string} titre @param {string} classe @param {[number, number]|null} bornes @param {(v: number) => string} ec */
  const carte = (k, titre, classe, bornes, ec) => {
    const p = pointsJour(k, jours);
    const moy = p.length ? p.reduce((n, x) => n + x.v, 0) / p.length : 0;
    const v = p.map(x => x.v);
    return h('section.carte', { class: p.length < 3 ? 'grise' : '' }, h('div.ligne-titre-carte', h('b', titre), h('span.petit', p.length < 3 ? E.pasAssez : E.moyenne(ec(moy)))),
      p.length > 1 && courbe(p, { min: bornes ? bornes[0] : Math.min(...v), max: bornes ? bornes[1] : Math.max(...v), de, a: Date.now(), classe, haut: 80, aria: `${titre} : ${E.notes(p.length)}` }),
      h('span.petit', [E.notes(p.length), p.length ? E.derniere(ec(v[v.length - 1])) : ''].filter(Boolean).join(' · ')));
  };
  const dec = (/** @type {string} */ u) => (/** @type {number} */ v) => `${String(Math.round(v * 10) / 10).replace('.', ',')}${u}`;
  const cycle = opts.includes('cycle') ? debutDeCycle() : 0;
  afficher(racine, h('section.ecran', { 'data-nom': 'etat', 'data-ecran': `etat|${periode.i}` },
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('div.titres', h('h1', E.titre), h('span.sous-titre', E.sousTitre))),
    h('div.contenu',
      h('div.segments', { role: 'group', 'aria-label': E.titre }, ...E.semaines.map((l, i) => h('button', { 'aria-pressed': String(periode.i === i), on: { click: () => { periode.i = i; ici(); } } }, l))),
      carte('forme', E.forme, 'forme', [1, 5], dec(' / 5')), carte('nuit', E.nuit, 'nuit', [1, 5], dec(' / 5')),
      pointsJour('heures', jours).length > 0 && carte('heures', E.heures, 'nuit', null, dec(' h')),
      opts.includes('fc') && carte('fc', T.jour.opts.fc[0], 'tests', null, dec(' bpm')), opts.includes('poids') && carte('poids', T.jour.opts.poids[0], 'tests', null, dec(' kg')),
      opts.includes('motivation') && carte('motivation', T.jour.opts.motivation[0], 'forme', [1, 5], dec(' / 5')), opts.includes('stress') && carte('stress', T.jour.opts.stress[0], 'nuit', [1, 5], dec(' / 5')),
      cycle > 0 && h('section.carte', h('h2', E.cycle), h('span', E.jourDuCycle(cycle))),
      h('div.lignes', h('button.ligne', { 'data-nom': 'options-jour', on: { click: () => panneauOptions(ici) } }, h('span.lib', E.options, h('span.petit', E.optionsAide)), h('span.val', '›'))))));
}
