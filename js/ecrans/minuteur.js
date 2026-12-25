// Chrono, minuteur et intervalles (Q258, toile page 21, S3 ; 1.5.1, page 30) : on règle avec une roue (heures,
// minutes, secondes) ; en marche, un grand anneau de lumières en plein écran, et le chiffre géant téléphone couché. Intervalles : travail, pause, séries
// (« 3 min de pan, 3 min de pause, × 3 »), son à la fin, enregistrables sous un nom ; « Mes minuteurs »
// se relancent d'un toucher. Ouvert par ⏲ dans la bande de la séance (Q259.2) : il garde aussi le
// réglage du repos entre les passages. Il continue quand on revient à la séance (la bande montre ⏲ et
// le temps qui reste). Son et vibration : adaptateurs (Safari ne fait pas vibrer l'iPhone).

import { h, afficher, panneau, message } from './dom.js';
import { T } from '../textes.js';
import { ajouter, seanceEnCours, supprimer } from '../session.js';
import { lire } from '../noyau/modele.js';
import { duree as dureeSeance, hm } from '../noyau/calculs.js';
import { dureeTotale, etatA, changement, mmss, resumeReglage, ecouleMs } from '../noyau/minuteur.js';
import { roue, roueEnLigne, nombres } from './roue.js';
import { anneau, rangee } from './lumieres.js';
import { bip, preparerSon, essayerSon } from '../adaptateurs/son.js';
import { vibrer } from '../adaptateurs/vibrer.js';
import { mesMinuteurs, nomAct } from './plancommun.js';
import { reposParDefaut, fixerRepos, reposAuto, fixerReposAuto, roueRepos } from './seance.js';

/** @typedef {import('../noyau/minuteur.js').Reglage} Reglage */
/** @typedef {import('../noyau/minuteur.js').Marche} Marche */
/** @typedef {import('../noyau/minuteur.js').Etat} Etat */
/** @typedef {'chrono'|'minuteur'|'intervalles'} Mode */

const M = T.minuteur;
const CLE = 'gr-minuteur';

/**
 * L'état du minuteur, gardé pour la session (il survit à un changement d'écran, pas au verrou).
 * Aucune donnée de santé : des durées seulement.
 * @type {{mode: Mode, inter: Reglage & {son: string, nom: string}, min: number, sonMin: string, nomMin: string, actif: ''|'minuteur'|'intervalles', marche: Marche|null, chrono: Marche|null, dernier: Etat|null}}
 */
const S = (() => {
  const defaut = { mode: /** @type {Mode} */ ('intervalles'), inter: { travail: 180, pause: 180, series: 3, son: 'bip', nom: '' }, min: 60, sonMin: 'bip', nomMin: '', actif: /** @type {''} */ (''), marche: null, chrono: null, dernier: null };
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
  if (changement(S.dernier, e)) { if ((S.actif === 'minuteur' ? S.sonMin : S.inter.son) !== 'aucun') bip(); vibrer(); }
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

/**
 * L'écran du minuteur.
 * @param {HTMLElement} racine @param {() => void} retour
 * @param {{activite?: string, seance?: string}} [o] ouvert depuis une séance : son activité (réglage du repos)
 */
export function ecranMinuteur(racine, retour, o = {}) {
  const ici = () => ecranMinuteur(racine, retour, o);
  preparerSon();
  const mode = S.mode;
  const quitter = () => { retour(); };

  const cle = mode === 'minuteur' ? 'minuteur' : 'intervalles';
  const actifIci = mode === 'chrono' ? !!S.chrono : S.actif === cle && !!S.marche;

  const demarrer = () => {
    preparerSon();
    const t = Date.now();
    if (mode === 'chrono') {
      if (!S.chrono) S.chrono = { debut: t, arrets: [] };
      else { const x = S.chrono.arrets.find(y => !y.fin); if (x) x.fin = t; else S.chrono.arrets.push({ debut: t }); }
    } else {
      const voulu = cle;
      if (S.actif === voulu && S.marche) { const x = S.marche.arrets.find(y => !y.fin); if (x) x.fin = t; else S.marche.arrets.push({ debut: t }); }
      else { S.actif = voulu; S.marche = { debut: t, arrets: [] }; S.dernier = etatA(reglageActif(), S.marche, t); }
    }
    garder(); ici();
  };
  const annuler = () => {
    if (mode === 'chrono') S.chrono = null;
    else if (S.actif === cle) { S.actif = ''; S.marche = null; S.dernier = null; }
    garder(); ici();
  };

  // en marche, ou en pause : plein écran, pour lire de loin (toile page 30, N12 à N14)
  if (actifIci) { ecranEnMarche(racine, { mode, quitter, demarrer, annuler, ici, activite: o.activite }); return; }

  /** Heures, minutes et secondes, sans liste fermée (N10). @param {number} s @returns {import('./roue.js').Colonne[]} */
  const colonnes = (s) => [
    { valeurs: nombres(0, 23, 1, n => `${n} h`), choix: Math.floor(s / 3600) },
    { valeurs: nombres(0, 59, 1, n => `${n} min`), choix: Math.floor(s % 3600 / 60) },
    { valeurs: nombres(0, 59, 1, n => `${String(n).padStart(2, '0')} s`), choix: s % 60 }];
  const enSecondes = (/** @type {Array<string|number>} */ [a, b, c]) => Number(a) * 3600 + Number(b) * 60 + Number(c);
  const duree = (/** @type {string} */ titre, /** @type {number} */ s, /** @type {(n: number) => void} */ ok, /** @type {number} */ mini = 1) => roue(titre, colonnes(s), v => ok(Math.max(mini, enSecondes(v))));
  const ligne = (/** @type {string} */ l, /** @type {string} */ v, /** @type {() => void} */ f) => h('button.ligne', { on: { click: f } }, h('span.lib', l), h('span.val', v), h('span.val', '›'));

  const ligneSon = h('button.ligne', { 'data-nom': 'essayer-son', on: { click: essayer } }, h('span.lib', T.reglages.essayerSon), h('span.val', '›'));
  const reglages = mode === 'intervalles'
    ? h('div.lignes',
        ligne(M.travail, mmss(S.inter.travail), () => duree(M.travail, S.inter.travail, n => { S.inter.travail = n; S.inter.nom = ''; garder(); ici(); })),
        ligne(M.pauseLib, mmss(S.inter.pause), () => duree(M.pauseLib, S.inter.pause, n => { S.inter.pause = n; S.inter.nom = ''; garder(); ici(); }, 0)),
        ligne(M.series, String(S.inter.series), () => roue(M.series, [{ valeurs: nombres(1, 99), choix: S.inter.series }], ([n]) => { S.inter.series = Number(n); S.inter.nom = ''; garder(); ici(); })),
        ligne(M.son, M.sons[/** @type {'bip'} */ (S.inter.son)] ?? M.sons.bip, () => { S.inter.son = S.inter.son === 'aucun' ? 'bip' : 'aucun'; garder(); ici(); }),
        ligneSon,
        h('button.ligne', { on: { click: enregistrer } }, h('span.lib', M.enregistrerComme(S.inter.nom || resumeReglage(S.inter))), h('span.val', '›')))
    : mode === 'minuteur'
      ? h('div.lignes', ligne(M.son, M.sons[/** @type {'bip'} */ (S.sonMin)] ?? M.sons.bip, () => { S.sonMin = S.sonMin === 'aucun' ? 'bip' : 'aucun'; garder(); ici(); }), ligneSon,
        h('button.ligne', { on: { click: enregistrer } }, h('span.lib', M.enregistrerSous), h('span.val', '›')))
      : null;

  function enregistrer() {
    panneau(M.garder, fermer => {
      const simple = mode === 'minuteur', reg = simple ? { travail: Math.max(1, S.min), pause: 0, series: 1 } : { travail: S.inter.travail, pause: S.inter.pause, series: S.inter.series };
      const nom = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'text', maxlength: 40, value: simple ? S.nomMin : S.inter.nom, placeholder: resumeReglage(reg), 'aria-label': M.nomMinuteur }));
      return [h('label.champ', M.nomMinuteur, nom), h('button.btn.principal', { on: { click: async () => {
        const n = nom.value.trim() || resumeReglage(reg);
        await ajouter('minuteur', { nom: n, ...reg, son: simple ? S.sonMin : S.inter.son });
        if (simple) S.nomMin = n; else S.inter.nom = n; garder(); fermer(); message(M.enregistre); ici();
      } } }, T.enregistrer)];
    });
  }

  const mesMin = mode !== 'chrono' ? mesMinuteurs().filter(m => (Number(lire(m, 'series', 1)) > 1) === (mode === 'intervalles')).sort((x, y) => String(lire(x, 'nom', '')).localeCompare(String(lire(y, 'nom', '')))) : [];
  const relancer = (/** @type {import('../noyau/modele.js').Element} */ m) => {
    if (S.actif) { S.actif = ''; S.marche = null; }
    if (Number(lire(m, 'series', 1)) < 2) { S.min = Number(lire(m, 'travail', 60)); S.sonMin = String(lire(m, 'son', 'bip')); S.nomMin = String(lire(m, 'nom', '')); S.actif = 'minuteur'; S.mode = 'minuteur'; S.marche = { debut: Date.now(), arrets: [] }; S.dernier = etatA(reglageActif(), S.marche, Date.now()); garder(); preparerSon(); ici(); return; }
    S.inter = { travail: Number(lire(m, 'travail', 60)), pause: Number(lire(m, 'pause', 0)), series: Number(lire(m, 'series', 1)), son: String(lire(m, 'son', 'bip')), nom: String(lire(m, 'nom', '')) };
    S.actif = 'intervalles'; S.marche = { debut: Date.now(), arrets: [] }; S.dernier = etatA(S.inter, S.marche, Date.now());
    garder(); preparerSon(); ici();
  };

  const act = o.activite;
  const depart = h('button.btn.principal.depart-minuteur', { disabled: mode === 'minuteur' && !S.min, on: { click: demarrer } }, `▶ ${M.demarrer}`);
  afficher(racine, h('section.ecran.ecran-minuteur',
    h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: quitter } }, '‹'), h('h1', M.titre)),
    h('div.contenu',
      h('div.segments', { role: 'group', 'aria-label': M.titre },
        ...(/** @type {Mode[]} */ (['chrono', 'minuteur', 'intervalles'])).map(x => h('button', { 'aria-pressed': String(mode === x), on: { click: () => { S.mode = x; garder(); ici(); } } }, M.modes[x]))),
      mode === 'intervalles' && S.inter.nom && h('span.petit', { style: 'text-align:center' }, S.inter.nom),
      mode === 'minuteur' ? roueEnLigne(M.duree, colonnes(S.min), v => { S.min = enSecondes(v); S.nomMin = ''; garder(); /** @type {HTMLButtonElement} */ (depart).disabled = !S.min; }, { cinq: true, nom: 'duree-minuteur' })
        : h('div.apercu-minuteur', h('b', mode === 'chrono' ? '0:00' : mmss(dureeTotale(S.inter))), h('span.petit', mode === 'chrono' ? M.chronoAide : `${mmss(S.inter.travail)} ${M.travail.toLowerCase()} · ${mmss(S.inter.pause)} ${M.pauseLib.toLowerCase()} · × ${S.inter.series}`)),
      depart,
      reglages,
      mode !== 'chrono' && h('section.carte.mes-minuteurs', h('b.etiquette', M.mesMinuteurs),
        ...(mesMin.length ? mesMin.map(m => h('div.ligne-minuteur',
          h('b.resume-min', resumeReglage({ travail: Number(lire(m, 'travail', 0)), pause: Number(lire(m, 'pause', 0)), series: Number(lire(m, 'series', 1)) }).replace(/:00/g, '')),
          h('span.lib', String(lire(m, 'nom', ''))),
          h('button.btn.petit-btn', { style: 'border-width:1px', 'aria-label': M.retirer(String(lire(m, 'nom', ''))), on: { click: async () => { const r = await supprimer([m]); ici(); message(M.retirer(String(lire(m, 'nom', ''))), { annuler: async () => { await r(); ici(); } }); } } }, '✕'),
          h('button.rond-lancer', { 'aria-label': M.lancer(String(lire(m, 'nom', ''))), on: { click: () => relancer(m) } }, '▶'))) : [h('span.petit', M.aucun)])),
      act && h('div.groupe', h('span.titre', M.repos),
        h('div.lignes',
          h('button.ligne', { on: { click: () => roueRepos(M.repos, reposParDefaut(act), n => {
            fixerRepos(act, Number(n));
            // un repos en cours repart avec la nouvelle durée
            if (o.seance) { const c = 'repos-' + o.seance; if (Number(sessionStorage.getItem(c) || 0) > Date.now()) sessionStorage.setItem(c, String(Date.now() + Number(n) * 60_000)); }
            ici();
          }) } }, h('span.lib', T.seance.reposParDefaut), h('span.val', T.seance.minutes(reposParDefaut(act))), h('span.val', '›')),
          // 1.5.1 : le repos n'a plus de bouton dans la séance ; on peut le lancer d'ici
          o.seance && h('button.ligne', { 'data-nom': 'lancer-repos', on: { click: () => { const c = 'repos-' + o.seance, ms = reposParDefaut(act) * 60_000; sessionStorage.setItem(c, String(Date.now() + ms)); sessionStorage.setItem('repos-total-' + o.seance, String(ms)); sessionStorage.removeItem('repos-sonne-' + o.seance); quitter(); } } }, h('span.lib', M.lancerRepos), h('span.val', '▶')),
          h('button.ligne', { role: 'switch', 'aria-checked': String(reposAuto()), on: { click: () => { fixerReposAuto(!reposAuto()); ici(); } } },
            h('span.lib', M.reposAuto, h('span.petit', T.seance.reposAutoAide)), h('span.interrupteur', { 'aria-hidden': 'true' })))),
      act && h('p.petit', { style: 'margin:0' }, M.aide))));
}

/**
 * En marche : l'anneau de lumières, et le chiffre seul, géant, quand le téléphone est couché. Sans calcul à faire :
 * travail ou pause, quelle série, ce qui vient ensuite.
 * @param {HTMLElement} racine
 * @param {{mode: Mode, quitter: () => void, demarrer: () => void, annuler: () => void, ici: () => void, activite?: string}} o
 */
function ecranEnMarche(racine, o) {
  const chronoIci = o.mode === 'chrono', inter = o.mode === 'intervalles', pause = enArret(chronoIci ? S.chrono : S.marche), n = chronoIci ? 60 : 40;
  const s = seanceEnCours(), a = anneau(n), l = rangee(n), chiffres = h('b.chiffres-marche', { role: 'timer' }), mot = h('b.mot-marche'), sous = h('span.sous-marche');
  const nbSeries = inter ? S.inter.series : 0, traits = inter && nbSeries <= 12 ? h('span.traits-series', { 'aria-hidden': 'true' }, ...Array.from({ length: nbSeries }, () => h('i'))) : null;
  const gauche = h('button.btn.arreter-marche', { on: { click: o.annuler } }, chronoIci ? M.remettre : M.arreter), droite = h('button.btn.principal', { on: { click: o.demarrer } }, pause ? M.reprendre : M.pause);
  const nom = chronoIci ? M.modes.chrono : inter ? S.inter.nom || M.modes.intervalles : S.nomMin || M.modes.minuteur;
  const ecrireTemps = (/** @type {string} */ t) => { if (chiffres.textContent === t) return; chiffres.textContent = t; chiffres.style.setProperty('--l', String(t.length <= 4 ? 2.3 : t.length === 5 ? 2.9 : 4.1)); };
  /** @type {number|undefined} */
  let minuterie;
  const fini = () => {   // tout se rallume en vert : on lit de loin que c'est fini
    clearInterval(minuterie); ecrireTemps('0:00'); mot.textContent = M.fini; mot.className = 'mot-marche fini'; sous.textContent = inter ? M.seriesFaites(nbSeries) : '';
    a.verte(); l.verte(); gauche.textContent = T.fermer; droite.textContent = M.recommencer;
  };
  const maj = () => {
    if (!chiffres.isConnected) { clearInterval(minuterie); return; }
    if (chronoIci) {
      const ms = S.chrono ? ecouleMs(S.chrono, Date.now()) : 0, sec = Math.floor(ms / 1000);
      ecrireTemps(mmss(sec)); a.fait(sec % 60); l.fait(sec % 60 / 60); mot.textContent = pause ? T.seance.enPauseLib : ''; sous.textContent = pause ? `${mmss(sec)},${Math.floor(ms / 100) % 10}` : M.chronoAide;
      return;
    }
    ticMinuteur();
    const e = S.dernier && S.actif ? S.dernier : null;
    if (!e) { fini(); return; }
    ecrireTemps(mmss(e.reste)); const p = e.duree ? e.reste / e.duree : 0; a.reste(p); l.reste(p);
    mot.textContent = pause ? T.seance.enPauseLib : inter ? e.phase === 'pause' ? M.pauseLib : M.travail : ''; mot.className = `mot-marche ${e.phase === 'pause' ? 'pause' : ''}`;
    if (inter) {
      sous.textContent = M.ensuite(e.serie, nbSeries, e.phase === 'travail' ? e.serie < nbSeries && S.inter.pause ? M.dePause(mmss(S.inter.pause)) : e.serie < nbSeries ? M.deTravail(mmss(S.inter.travail)) : M.cestFini : M.deTravail(mmss(S.inter.travail)));
      [...(traits?.children ?? [])].forEach((x, i) => x.classList.toggle('fait', i < e.serie));
    } else sous.textContent = M.sur(mmss(S.min));
  };
  afficher(racine, h('section.ecran.nuit.en-marche', { 'data-ecran': `minuteur-marche:${o.mode}` },
    h('header.entete.tete-marche', h('button.icone', { 'aria-label': T.retour, on: { click: o.quitter } }, '‹'), h('div.titres', h('h1', nom), h('span.sous-titre', [nom === M.modes[o.mode] ? '' : M.modes[o.mode].toLowerCase(), s ? `${o.activite ? nomAct(o.activite).toLowerCase() : M.seance} · ${hm(dureeSeance(s))}` : ''].filter(Boolean).join(' · ')))),
    h('div.phase-marche', mot, traits, sous),
    h('div.cadran-marche', a.el, chiffres), l.el,
    h('div.boutons-marche', gauche, droite)));
  maj();
  minuterie = window.setInterval(maj, 200);
}
