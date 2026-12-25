// Chrono, minuteur et intervalles dans le style d'iOS (Q258, toile page 21, S3) : chiffres fins
// dans un grand anneau, ronds Annuler et Démarrer / Pause. Intervalles : travail, pause, séries
// (« 3 min de pan, 3 min de pause, × 3 »), son à la fin, enregistrables sous un nom ; « Mes minuteurs »
// se relancent d'un toucher. Ouvert par ⏲ dans la bande de la séance (Q259.2) : il garde aussi le
// réglage du repos entre les passages. Il continue quand on revient à la séance (la bande montre ⏲ et
// le temps qui reste). Son et vibration : adaptateurs (Safari ne fait pas vibrer l'iPhone).

import { h, afficher, panneau, message } from './dom.js';
import { T } from '../textes.js';
import { ajouter, supprimer } from '../session.js';
import { lire } from '../noyau/modele.js';
import { etatA, changement, mmss, resumeReglage, ecouleMs } from '../noyau/minuteur.js';
import { roue, nombres } from './roue.js';
import { bip, preparerSon, essayerSon } from '../adaptateurs/son.js';
import { vibrer } from '../adaptateurs/vibrer.js';
import { mesMinuteurs } from './plancommun.js';
import { reposParDefaut, fixerRepos, reposAuto, fixerReposAuto } from './seance.js';

/** @typedef {import('../noyau/minuteur.js').Reglage} Reglage */
/** @typedef {import('../noyau/minuteur.js').Marche} Marche */
/** @typedef {import('../noyau/minuteur.js').Etat} Etat */
/** @typedef {'chrono'|'minuteur'|'intervalles'} Mode */

const M = T.minuteur;
const CLE = 'gr-minuteur';

/**
 * L'état du minuteur, gardé pour la session (il survit à un changement d'écran, pas au verrou).
 * Aucune donnée de santé : des durées seulement.
 * @type {{mode: Mode, inter: Reglage & {son: string, nom: string}, min: number, actif: ''|'minuteur'|'intervalles', marche: Marche|null, chrono: Marche|null, dernier: Etat|null}}
 */
const S = (() => {
  const defaut = { mode: /** @type {Mode} */ ('intervalles'), inter: { travail: 180, pause: 180, series: 3, son: 'bip', nom: '' }, min: 60, actif: /** @type {''} */ (''), marche: null, chrono: null, dernier: null };
  try { return { ...defaut, ...JSON.parse(sessionStorage.getItem(CLE) ?? '{}') }; } catch { return defaut; }
})();
const garder = () => { try { sessionStorage.setItem(CLE, JSON.stringify(S)); } catch { /* rien */ } };

/** Le réglage qui tourne (minuteur simple = une série de travail). @returns {Reglage} */
const reglageActif = () => S.actif === 'minuteur' ? { travail: S.min, pause: 0, series: 1 } : S.inter;
const enArret = (/** @type {Marche|null} */ m) => !!m && m.arrets.some(a => !a.fin);

/** Le minuteur tourne-t-il (ou attend-il en pause) ? */
export function minuteurEnCours() { return !!S.actif && !!S.marche && S.dernier?.phase !== 'fini'; }

/**
 * Avance le minuteur (appelé chaque seconde par l'écran ouvert : séance ou minuteur) : bip et
 * vibration à chaque changement de phase et à la fin. Renvoie le temps qui reste, ou null.
 * @returns {string|null}
 */
export function ticMinuteur() {
  if (!S.actif || !S.marche) return null;
  const e = etatA(reglageActif(), S.marche, Date.now());
  if (changement(S.dernier, e)) { if (S.inter.son !== 'aucun' || S.actif === 'minuteur') bip(); vibrer(); }
  const fini = e.phase === 'fini';
  S.dernier = e;
  if (fini) { S.actif = ''; S.marche = null; garder(); return null; }
  garder();
  return (enArret(S.marche) ? '⏸ ' : '') + mmss(e.reste);
}

/** Un réglage tout prêt, lancé par un toucher sur Démarrer (1.5 : les suspensions). Un minuteur en route n'est pas coupé. @param {Reglage} r */
export function preparerIntervalles(r) { if (S.actif) return; S.mode = 'intervalles'; S.inter = { ...r, son: S.inter.son, nom: '' }; garder(); }

/** « Essayer le son » (B29) : deux bips, et ce que le téléphone en a fait. */
export async function essayer() { message(await essayerSon() ? T.reglages.sonJoue : T.reglages.sonRefuse); }

/** Anneau d'avancement (SVG). @param {number} p part restante (0 à 1) @param {string} classe */
function anneau(p, classe) {
  const N = 'http://www.w3.org/2000/svg';
  const s = document.createElementNS(N, 'svg');
  s.setAttribute('viewBox', '0 0 200 200'); s.setAttribute('class', 'anneau-ios ' + classe); s.setAttribute('aria-hidden', 'true');
  const fond = document.createElementNS(N, 'circle');
  fond.setAttribute('cx', '100'); fond.setAttribute('cy', '100'); fond.setAttribute('r', '92'); fond.setAttribute('class', 'anneau-fond');
  const arc = document.createElementNS(N, 'circle');
  arc.setAttribute('cx', '100'); arc.setAttribute('cy', '100'); arc.setAttribute('r', '92'); arc.setAttribute('class', 'anneau-arc');
  const L = 2 * Math.PI * 92;
  arc.setAttribute('stroke-dasharray', String(L)); arc.setAttribute('stroke-dashoffset', String(L * (1 - Math.max(0, Math.min(1, p)))));
  arc.setAttribute('transform', 'rotate(-90 100 100)');
  s.append(fond, arc);
  return { svg: s, regler: (/** @type {number} */ x) => arc.setAttribute('stroke-dashoffset', String(L * (1 - Math.max(0, Math.min(1, x))))) };
}

/**
 * L'écran du minuteur.
 * @param {HTMLElement} racine @param {() => void} retour
 * @param {{activite?: string, seance?: string}} [o] ouvert depuis une séance : son activité (réglage du repos)
 */
export function ecranMinuteur(racine, retour, o = {}) {
  const ici = () => ecranMinuteur(racine, retour, o);
  preparerSon();
  const mode = S.mode;
  /** @type {number|undefined} */
  let minuterie;
  const quitter = () => { clearInterval(minuterie); retour(); };

  // l'affichage central
  const chiffres = h('b.chiffres-ios');
  const lib = h('span.lib-ios');
  const serie = h('span.serie-ios');
  const a = anneau(1, mode === 'chrono' ? 'chrono' : 'travail');
  const tourne = mode === 'chrono' ? !!S.chrono && !enArret(S.chrono) : !!S.actif && S.actif === (mode === 'minuteur' ? 'minuteur' : 'intervalles') && !!S.marche && !enArret(S.marche);
  const enPause = mode === 'chrono' ? enArret(S.chrono) : !!S.marche && S.actif === (mode === 'minuteur' ? 'minuteur' : 'intervalles') && enArret(S.marche);
  const actifIci = mode === 'chrono' ? !!S.chrono : S.actif === (mode === 'minuteur' ? 'minuteur' : 'intervalles') && !!S.marche;
  const maj = () => {
    if (!chiffres.isConnected) { clearInterval(minuterie); return; }
    if (mode === 'chrono') {
      const ms = S.chrono ? ecouleMs(S.chrono, Date.now()) : 0;
      const dixiemes = Math.floor(ms / 100) % 10;
      chiffres.textContent = `${mmss(Math.floor(ms / 1000))},${dixiemes}`;
      lib.textContent = M.modes.chrono;
      a.regler(1);
      return;
    }
    const r = mode === 'minuteur' ? { travail: S.min, pause: 0, series: 1 } : S.inter;
    if (actifIci) {
      ticMinuteur();
      const e = S.dernier && S.actif ? S.dernier : null;
      if (!e) { ici(); return; }   // fini : on redessine (ronds à zéro)
      chiffres.textContent = mmss(e.reste);
      lib.textContent = mode === 'minuteur' ? M.modes.minuteur : e.phase === 'travail' ? M.travailReste : M.pauseReste;
      serie.textContent = mode === 'intervalles' ? M.serieN(e.serie, r.series) : '';
      a.svg.setAttribute('class', 'anneau-ios ' + (e.phase === 'pause' ? 'pause' : 'travail'));
      a.regler(e.duree ? e.reste / e.duree : 0);
    } else {
      chiffres.textContent = mmss(r.travail);
      lib.textContent = mode === 'minuteur' ? M.modes.minuteur : M.travail;
      serie.textContent = mode === 'intervalles' ? `${mmss(r.travail)} ${M.travail.toLowerCase()} · ${mmss(r.pause)} ${M.pauseLib.toLowerCase()} · × ${r.series}` : '';
      a.regler(1);
    }
  };

  const demarrer = () => {
    preparerSon();
    const t = Date.now();
    if (mode === 'chrono') {
      if (!S.chrono) S.chrono = { debut: t, arrets: [] };
      else { const x = S.chrono.arrets.find(y => !y.fin); if (x) x.fin = t; else S.chrono.arrets.push({ debut: t }); }
    } else {
      const voulu = mode === 'minuteur' ? 'minuteur' : 'intervalles';
      if (S.actif === voulu && S.marche) { const x = S.marche.arrets.find(y => !y.fin); if (x) x.fin = t; else S.marche.arrets.push({ debut: t }); }
      else { S.actif = voulu; S.marche = { debut: t, arrets: [] }; S.dernier = etatA(reglageActif(), S.marche, t); }
    }
    garder(); ici();
  };
  const annuler = () => {
    if (mode === 'chrono') S.chrono = null;
    else if (S.actif === (mode === 'minuteur' ? 'minuteur' : 'intervalles')) { S.actif = ''; S.marche = null; S.dernier = null; }
    garder(); ici();
  };

  const duree = (/** @type {string} */ titre, /** @type {number} */ s, /** @type {(n: number) => void} */ ok) => roue(titre, [
    { valeurs: nombres(0, 59, 1, n => `${n} min`), choix: Math.floor(s / 60) },
    { valeurs: nombres(0, 55, 5, n => `${String(n).padStart(2, '0')} s`), choix: s % 60 - (s % 60) % 5 }
  ], ([m, x]) => { const n = Number(m) * 60 + Number(x); ok(Math.max(5, n)); }, { entetes: ['min', 's'] });
  const ligne = (/** @type {string} */ l, /** @type {string} */ v, /** @type {() => void} */ f) => h('button.ligne', { disabled: actifIci, on: { click: f } }, h('span.lib', l), h('span.val', v), h('span.val', '›'));

  const ligneSon = h('button.ligne', { 'data-nom': 'essayer-son', on: { click: essayer } }, h('span.lib', T.reglages.essayerSon), h('span.val', '›'));
  const reglages = mode === 'intervalles'
    ? h('div.lignes',
        ligne(M.travail, mmss(S.inter.travail), () => duree(M.travail, S.inter.travail, n => { S.inter.travail = n; S.inter.nom = ''; garder(); ici(); })),
        ligne(M.pauseLib, mmss(S.inter.pause), () => duree(M.pauseLib, S.inter.pause, n => { S.inter.pause = n; S.inter.nom = ''; garder(); ici(); })),
        ligne(M.series, String(S.inter.series), () => roue(M.series, [{ valeurs: nombres(1, 20), choix: S.inter.series }], ([n]) => { S.inter.series = Number(n); S.inter.nom = ''; garder(); ici(); })),
        ligne(M.son, M.sons[/** @type {'bip'} */ (S.inter.son)] ?? M.sons.bip, () => { S.inter.son = S.inter.son === 'aucun' ? 'bip' : 'aucun'; garder(); ici(); }),
        ligneSon,
        h('button.ligne', { on: { click: enregistrer } }, h('span.lib', M.enregistrerComme(S.inter.nom || resumeReglage(S.inter))), h('span.val', '›')))
    : mode === 'minuteur'
      ? h('div.lignes', ligne(M.duree, mmss(S.min), () => duree(M.duree, S.min, n => { S.min = n; garder(); ici(); })), ligneSon)
      : null;

  function enregistrer() {
    panneau(M.garder, fermer => {
      const nom = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'text', maxlength: 40, value: S.inter.nom, placeholder: resumeReglage(S.inter), 'aria-label': M.nomMinuteur }));
      return [h('label.champ', M.nomMinuteur, nom), h('button.btn.principal', { on: { click: async () => {
        const n = nom.value.trim() || resumeReglage(S.inter);
        await ajouter('minuteur', { nom: n, travail: S.inter.travail, pause: S.inter.pause, series: S.inter.series, son: S.inter.son });
        S.inter.nom = n; garder(); fermer(); message(M.enregistre); ici();
      } } }, T.enregistrer)];
    });
  }

  const mesMin = mode === 'intervalles' ? mesMinuteurs().sort((x, y) => String(lire(x, 'nom', '')).localeCompare(String(lire(y, 'nom', '')))) : [];
  const relancer = (/** @type {import('../noyau/modele.js').Element} */ m) => {
    S.inter = { travail: Number(lire(m, 'travail', 60)), pause: Number(lire(m, 'pause', 0)), series: Number(lire(m, 'series', 1)), son: String(lire(m, 'son', 'bip')), nom: String(lire(m, 'nom', '')) };
    S.actif = 'intervalles'; S.marche = { debut: Date.now(), arrets: [] }; S.dernier = etatA(S.inter, S.marche, Date.now());
    garder(); preparerSon(); ici();
  };

  const act = o.activite;
  afficher(racine, h('section.ecran.ecran-minuteur',
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: quitter } }, '‹'), h('h1', M.titre)),
    h('div.contenu',
      h('div.segments', { role: 'group', 'aria-label': M.titre },
        ...(/** @type {Mode[]} */ (['chrono', 'minuteur', 'intervalles'])).map(x => h('button', { 'aria-pressed': String(mode === x), on: { click: () => { S.mode = x; garder(); ici(); } } }, M.modes[x]))),
      mode === 'intervalles' && S.inter.nom && h('span.petit', { style: 'text-align:center' }, S.inter.nom),
      h('div.cadran-ios', a.svg, h('div.centre-ios', lib, chiffres, serie)),
      h('div.ronds-ios',
        h('button.rond-ios.annuler', { disabled: !actifIci, on: { click: annuler } }, M.annuler),
        h('button.rond-ios', { class: tourne ? 'pause' : 'demarrer', on: { click: demarrer } }, tourne ? M.pause : enPause ? M.reprendre : M.demarrer)),
      reglages,
      mode === 'intervalles' && h('section.carte.mes-minuteurs', h('b.etiquette', M.mesMinuteurs),
        ...(mesMin.length ? mesMin.map(m => h('div.ligne-minuteur',
          h('b.resume-min', resumeReglage({ travail: Number(lire(m, 'travail', 0)), pause: Number(lire(m, 'pause', 0)), series: Number(lire(m, 'series', 1)) }).replace(/:00/g, '')),
          h('span.lib', String(lire(m, 'nom', ''))),
          h('button.btn.petit-btn', { style: 'border-width:1px', 'aria-label': M.retirer(String(lire(m, 'nom', ''))), on: { click: async () => { const r = await supprimer([m]); ici(); message(M.retirer(String(lire(m, 'nom', ''))), { annuler: async () => { await r(); ici(); } }); } } }, '✕'),
          h('button.rond-lancer', { 'aria-label': M.lancer(String(lire(m, 'nom', ''))), on: { click: () => relancer(m) } }, '▶'))) : [h('span.petit', M.aucun)])),
      act && h('div.groupe', h('span.titre', M.repos),
        h('div.lignes',
          h('button.ligne', { on: { click: () => roue(M.repos, [{ valeurs: [1, 2, 3, 4, 5, 6, 8, 10].map(n => ({ v: n, t: T.seance.minutes(n) })), choix: reposParDefaut(act) }], ([n]) => {
            fixerRepos(act, Number(n));
            // un repos en cours repart avec la nouvelle durée
            if (o.seance) { const c = 'repos-' + o.seance; if (Number(sessionStorage.getItem(c) || 0) > Date.now()) sessionStorage.setItem(c, String(Date.now() + Number(n) * 60_000)); }
            ici();
          }) } }, h('span.lib', T.seance.reposParDefaut), h('span.val', T.seance.minutes(reposParDefaut(act))), h('span.val', '›')),
          h('button.ligne', { role: 'switch', 'aria-checked': String(reposAuto()), on: { click: () => { fixerReposAuto(!reposAuto()); ici(); } } },
            h('span.lib', M.reposAuto, h('span.petit', T.seance.reposAutoAide)), h('span.interrupteur', { 'aria-hidden': 'true' })))),
      act && h('p.petit', { style: 'margin:0' }, M.aide))));
  maj();
  minuterie = window.setInterval(maj, mode === 'chrono' ? 100 : 250);
}
