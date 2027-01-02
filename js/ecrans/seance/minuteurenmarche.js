// Le minuteur en marche, en très grand.

import { heureCentree } from '../commun/heure.js';
import { duree as dureeSeance, hm } from '../../noyau/calculs.js';
import { ecouleMs, mmss } from '../../noyau/minuteur.js';
import { seanceEnCours } from '../../session.js';
import { T } from '../../textes.js';
import { afficher, h, picto } from '../commun/dom.js';
import { anneau, rangee } from '../commun/lumieres.js';
import { nomAct } from '../commun/mesdonnees.js';
import { enArret, S, ticMinuteur } from './intervalles.js';

/** @typedef {import('./minuteur.js').Mode} Mode */

const M = T.minuteur;

/**
 * En marche : l'anneau de lumières, et le chiffre seul, géant, quand le téléphone est couché. Sans calcul à faire :
 * travail ou pause, quelle série, ce qui vient ensuite.
 * @param {HTMLElement} racine
 * @param {{mode: Mode, quitter: () => void, demarrer: () => void, annuler: () => void, remettre: () => void, ici: () => void, activite?: string}} o
 */
export function ecranEnMarche(racine, o) {
  const chronoIci = o.mode === 'chrono',
    inter = o.mode === 'intervalles',
    pause = enArret(chronoIci ? S.chrono : S.marche),
    n = chronoIci ? 60 : 40;
  const s = seanceEnCours(),
    a = anneau(n),
    l = rangee(n),
    chiffres = h('b.chiffres-marche', { role: 'timer' }),
    mot = h('b.mot-marche'),
    sous = h('span.sous-marche');
  const nbSeries = inter ? S.inter.series : 0,
    traits =
      inter && nbSeries <= 12
        ? h('span.traits-series', { 'aria-hidden': 'true' }, ...Array.from({ length: nbSeries }, () => h('i')))
        : null;
  const ecoule = (chronoIci ? S.chrono : S.marche) ? ecouleMs(/** @type {any} */ (chronoIci ? S.chrono : S.marche), Date.now()) : 0,
    pret = pause && ecoule === 0;
  // 1.16 (R85) : toujours les trois mêmes boutons, à la même place ; ↺ est grisé quand il n'y a rien à remettre
  const gauche = h('button.btn.arreter-marche', { on: { click: o.annuler } }, M.arreter),
    zero = h(
      'button.btn.zero-marche',
      { 'aria-label': M.remettre, disabled: pret, on: { click: o.remettre } },
      picto('M4 5v5h5M4.600 10a8 8 0 1 1-.4 4.500', { taille: 23, trait: 2.4 })
    ),
    droite = h('button.btn.principal', { on: { click: o.demarrer } }, pret ? `▶ ${M.demarrer}` : pause ? M.reprendre : M.pause);
  const nom = chronoIci ? M.modes.chrono : inter ? S.inter.nom || M.modes.intervalles : S.nomMin || M.modes.minuteur;
  const ecrireTemps = (/** @type {string} */ t) => {
    if (chiffres.textContent === t) return;
    chiffres.replaceChildren(heureCentree(t));
    chiffres.style.setProperty('--l', String(t.length <= 4 ? 2.3 : t.length === 5 ? 2.9 : 4.1));
  };
  /** @type {number|undefined} */
  let minuterie;
  const fini = () => {
    // tout se rallume en vert : on lit de loin que c'est fini
    clearInterval(minuterie);
    ecrireTemps('0:00');
    mot.textContent = M.fini;
    mot.className = 'mot-marche fini';
    sous.textContent = inter ? M.seriesFaites(nbSeries) : '';
    a.verte();
    l.verte();
    gauche.textContent = T.fermer;
    droite.textContent = M.relancer;
  };
  const maj = () => {
    if (!chiffres.isConnected) {
      clearInterval(minuterie);
      return;
    }
    if (chronoIci) {
      const ms = S.chrono ? ecouleMs(S.chrono, Date.now()) : 0,
        sec = Math.floor(ms / 1000);
      ecrireTemps(mmss(sec));
      a.fait(sec % 60);
      l.fait((sec % 60) / 60);
      mot.textContent = pret ? M.pret : pause ? T.seance.enPauseLib : '';
      sous.textContent = pause && !pret ? `${mmss(sec)},${Math.floor(ms / 100) % 10}` : '';
      return;
    }
    ticMinuteur();
    const e = S.dernier && S.actif ? S.dernier : null;
    if (!e) {
      fini();
      return;
    }
    ecrireTemps(mmss(e.reste));
    const p = e.duree ? e.reste / e.duree : 0;
    a.reste(p);
    l.reste(p);
    mot.textContent = pret ? M.pret : pause ? T.seance.enPauseLib : inter ? (e.phase === 'pause' ? M.pauseLib : M.travail) : '';
    mot.className = `mot-marche ${e.phase === 'pause' ? 'pause' : ''}`;
    if (pret && inter) sous.textContent = M.reglage(nbSeries, mmss(S.inter.travail), S.inter.pause ? mmss(S.inter.pause) : '');
    else if (inter) {
      sous.textContent = M.ensuite(
        e.serie,
        nbSeries,
        e.phase === 'travail'
          ? e.serie < nbSeries && S.inter.pause
            ? M.dePause(mmss(S.inter.pause))
            : e.serie < nbSeries
              ? M.deTravail(mmss(S.inter.travail))
              : M.cestFini
          : M.deTravail(mmss(S.inter.travail))
      );
      [...(traits?.children ?? [])].forEach((x, i) => x.classList.toggle('fait', i < e.serie));
    } else sous.textContent = M.sur(mmss(S.min));
  };
  afficher(
    racine,
    h(
      'section.ecran.nuit.en-marche',
      { 'data-ecran': `minuteur-marche:${o.mode}` },
      h(
        'header.entete.tete-marche',
        h('button.icone', { 'aria-label': T.retour, on: { click: o.quitter } }, '‹'),
        h(
          'div.titres',
          h('h1', nom),
          h(
            'span.sous-titre',
            [
              nom === M.modes[o.mode] ? '' : M.modes[o.mode].toLowerCase(),
              s ? `${o.activite ? nomAct(o.activite).toLowerCase() : M.seance} · ${hm(dureeSeance(s))}` : ''
            ]
              .filter(Boolean)
              .join(' · ')
          )
        )
      ),
      // 1.11 (RS17) : la durée réglée se lit dans l'anneau, sous le chiffre ; les intervalles gardent leur phrase en haut
      h('div.phase-marche', mot, traits, inter && sous),
      h('div.cadran-marche', a.el, chiffres, !inter && sous),
      l.el,
      h('div.boutons-marche', gauche, zero, droite)
    )
  );
  maj();
  minuterie = window.setInterval(maj, 200);
}
