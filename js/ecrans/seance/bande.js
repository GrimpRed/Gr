// Le bandeau d'une séance : chrono, pause, repos, minuteur. Une seule minuterie à la fois ; arreterTic l'arrête quand on quitte
// l'écran.

import { heureCentree } from '../commun/heure.js';
import { bip, preparerSon, sonVoulu } from '../../adaptateurs/son.js';
import { vibrer } from '../../adaptateurs/vibrer.js';
import { chrono, duree, hm } from '../../noyau/calculs.js';
import { lire } from '../../noyau/modele.js';
import { changer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { h, picto, PICTOS } from '../commun/dom.js';
import { rangee } from '../commun/lumieres.js';
import { appuiLong } from '../commun/appuilong.js';
import { ecrans } from '../registre.js';
import { ticMinuteur } from './intervalles.js';
import { lancerRepos, panneauRepos, reposParDefaut } from './repos.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */

const X = T.seance;

/** @type {number|undefined} */
let minuterie;

/** Arrête le chrono du bandeau (on quitte l'écran). */
export const arreterTic = () => clearInterval(minuterie);

/**
 * Le haut de la séance (Q258, refait en 1.5.1, toile page 30, N1 et N11) : le lieu, puis la durée de la séance, seule et
 * grande ; pause et ⏲. Le repos est une ligne à part (`repos`), à poser en tête de la barre du bas : elle n'apparaît que
 * quand il court, et dit « À toi » à la fin. Commun à la séance, à la falaise, à la journée tests et à la compétition.
 * @param {HTMLElement} racine
 * @param {Element} seance
 * @param {string} act
 * @param {{titre: string, sous?: string, quitter: () => void, menu: () => void, nomMenu?: string, classe?: string, sousTemps?: string}}
 * haut
 * @param {() => void} neuf redessine l'écran au repos (pause, retour du minuteur)
 */
export function bande(racine, seance, act, haut, neuf) {
  clearInterval(minuterie);
  const id = seance.id,
    comp = act === 'competition';
  /** @type {Array<{debut: number, fin?: number}>} */
  const pauses = lire(seance, 'pauses', []);
  const enPause = pauses.some(p => !p.fin);
  const cleRepos = 'repos-' + id,
    cleTotal = 'repos-total-' + id,
    cleSonne = 'repos-sonne-' + id;
  const finRepos = () => Number(sessionStorage.getItem(cleRepos) || 0);
  const lancer = (/** @type {number} */ ms) => {
    lancerRepos(id, ms);
    tic();
  };
  const oublier = () => {
    sessionStorage.removeItem(cleRepos);
    sessionStorage.removeItem(cleSonne);
  };
  const arreter = () => {
    clearInterval(minuterie);
    oublier();
  };
  const prevue = coffre.trouver(String(lire(seance, 'prevue', ''))),
    prevu = !comp && prevue ? Number(lire(prevue, 'duree', 0)) : 0;
  const grand = h('b.temps-seance', { 'data-nom': 'duree-seance', class: enPause ? 'arretee' : '' }),
    lum = prevu ? rangee(16, 'fines') : null;
  const lib = comp ? T.competition.bandeLib : enPause ? X.enPauseLib : X.seanceLib;
  const affRepos = h('b.temps-repos'),
    btnRepos = /** @type {HTMLButtonElement} */ (
      h(
        'button.btn-repos',
        { 'data-nom': 'changer-repos', 'aria-label': X.reposChanger, on: { click: () => panneauRepos(id, act, tic) } },
        affRepos,
        picto(PICTOS.chevron, { taille: 16, trait: 2.6 })
      )
    ),
    motRepos = h('span.mot-repos'),
    lumRepos = rangee(24);
  const fermerRepos = h(
    'button.rond-nuit.petit-rond',
    {
      on: {
        click: () => {
          oublier();
          tic();
        }
      }
    },
    '✕'
  );
  const repos = h(
    'div.ligne-repos',
    { 'data-nom': 'repos', role: 'group', 'aria-label': X.reposBtn, hidden: true },
    motRepos,
    btnRepos,
    lumRepos.el,
    fermerRepos
  );
  const affMinuteur = h('span.bande-minuteur');
  const btnMinuteur = h(
    'button.rond-nuit.btn-minuteur',
    {
      'aria-label': X.minuteur,
      on: {
        click: () => {
          clearInterval(minuterie);
          preparerSon();
          ecrans.ecranMinuteur(racine, neuf, { activite: act, seance: id });
        }
      }
    },
    picto(PICTOS.minuteur, { taille: 20 }),
    affMinuteur
  );
  // 1.12 (CV15) : un appui long lance le repos tout de suite
  appuiLong(btnMinuteur, () => {
    preparerSon();
    lancer(reposParDefaut(act) * 60_000);
  });
  const tic = () => {
    const d = duree(seance),
      [heures, min] = hm(d).split(':');
    if (grand.dataset.t !== hm(d)) {
      grand.dataset.t = hm(d);
      grand.replaceChildren(heureCentree(`${heures}:${min}`));
      grand.setAttribute('aria-label', X.dureeDite(Number(heures), Number(min)));
    }
    lum?.fait(d / (prevu * 60_000));
    const m = ticMinuteur(); // le minuteur continue derrière la séance, avec son bip
    affMinuteur.textContent = m ?? '';
    btnMinuteur.classList.toggle('en-cours', m !== null);
    const fin = finRepos(),
      reste = fin - Date.now(),
      total = Number(sessionStorage.getItem(cleTotal)) || reposParDefaut(act) * 60_000;
    // « À toi » attend le passage suivant ou ✕ ; dix minutes après, il n'a plus rien à dire
    if (fin && reste < -600_000) oublier();
    const montre = finRepos() > 0,
      fini = montre && reste <= 0;
    repos.hidden = !montre;
    if (!montre) return;
    repos.classList.toggle('fini', fini);
    motRepos.textContent = fini ? X.reposFini : X.reposMot;
    btnRepos.disabled = fini;
    affRepos.replaceChildren(fini ? X.aToi : heureCentree(chrono(Math.ceil(reste / 1000) * 1000)));
    fermerRepos.setAttribute('aria-label', fini ? T.fermer : X.reposArreter);
    if (fini) {
      lumRepos.verte();
      if (!sessionStorage.getItem(cleSonne)) {
        sessionStorage.setItem(cleSonne, 'oui');
        vibrer();
        if (sonVoulu()) bip();
      }
    } else lumRepos.reste(reste / total);
  };
  tic();
  minuterie = window.setInterval(() => {
    if (grand.isConnected) tic();
  }, 1000);
  const pause = async () => {
    const p = pauses.map(x => ({ ...x }));
    if (enPause) /** @type {any} */ (p[p.length - 1]).fin = Date.now();
    else {
      p.push({ debut: Date.now() });
      oublier();
    }
    await changer(coffre.trouver(id) ?? seance, { pauses: p });
    neuf();
  };
  const el = h(
    'header.entete.tete-seance',
    { class: haut.classe ?? '' },
    h(
      'div.rang-titre',
      h(
        'button.icone',
        {
          'aria-label': X.quitter,
          on: {
            click: () => {
              clearInterval(minuterie);
              haut.quitter();
            }
          }
        },
        '‹'
      ),
      h('div.titres', h('h1', haut.titre), haut.sous && h('span.sous-titre', haut.sous)),
      h('button.icone', { 'aria-label': haut.nomMenu ?? X.laSeance, on: { click: haut.menu } }, '⋯')
    ),
    h(
      'div.rang-temps',
      grand,
      h(
        'span.a-cote-temps',
        (enPause || comp) && h('b', lib),
        lum?.el,
        (prevu > 0 || haut.sousTemps) && h('span', prevu > 0 ? X.surDuree(T.dureeTexte(prevu)) : haut.sousTemps)
      ),
      // 1.3 : pas de pause en compétition, le temps ne court que pendant un tour
      !comp &&
        h(
          'button.rond-nuit',
          { 'aria-label': enPause ? X.reprendre : X.pause, 'aria-pressed': String(enPause), on: { click: pause } },
          enPause ? picto(PICTOS.lancer, { taille: 18, plein: true, trait: 1.5 }) : picto(PICTOS.pause, { taille: 18, trait: 3 })
        ),
      btnMinuteur
    )
  );
  return { el, repos, lancer, arreter, arreterTic: () => clearInterval(minuterie) };
}
