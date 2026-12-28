// « Toujours en cours ? » (Gᴿ 1.5.1, AU1, toile page 30, N9) : une séance ouverte où rien n'est noté depuis plus de 3 h.
// L'app ne devine plus l'heure de fin : elle propose une heure, l'athlète la corrige. Tant qu'il n'a pas répondu, la
// séance reste ouverte.

import { aDemander, finDe, pausesJusqua } from '../../noyau/calculs.js';
import { date, heureCourte, minuit } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import { dureeHabituelle } from '../../noyau/plan.js';
import { changer, seanceEnCours } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { h, panneau } from '../commun/dom.js';
import { mesSeances, nomAct } from '../commun/mesdonnees.js';
import { nombres, roue } from '../commun/roue.js';
import { ecrans } from '../registre.js';
import { passagesDe } from './passages.js';

const E = T.enCours;

const PAS = 5 * 60_000;

/** @param {HTMLElement} racine @param {() => void} suite après le bilan */
export function demanderEnCours(racine, suite) {
  const s = seanceEnCours();
  if (!s || document.querySelector('.panneau') || !aDemander(s, passagesDe(s.id))) return;
  const act = String(lire(s, 'activite', 'bloc')),
    debut = Number(lire(s, 'debut', 0)),
    t = Date.now();
  // une première heure à corriger : le début de la pause ouverte, sinon la durée prévue, sinon celle d'habitude
  const ouverte = /** @type {Array<{debut: number, fin?: number}>} */ (lire(s, 'pauses', [])).find(p => !p.fin),
    prevue = coffre.trouver(String(lire(s, 'prevue', '')));
  const longueur =
    Number(prevue ? lire(prevue, 'duree', 0) : 0) * 60_000 ||
    dureeHabituelle(
      mesSeances().filter(x => x.id !== s.id && lire(x, 'fin', 0)),
      act
    ) ||
    90 * 60_000;
  const borner = (/** @type {number} */ x) => Math.max(debut + PAS, Math.min(t, x));
  let fin = borner(Math.round((ouverte?.debut ?? debut + longueur) / PAS) * PAS);
  const temps = () => fin - debut - pausesJusqua(s, fin).reduce((n, p) => n + p.fin - p.debut, 0);
  const val = h('button.val-pas.grande-heure', {
    on: {
      click: () =>
        roue(
          E.finieA,
          [
            { valeurs: nombres(0, 23, 1, n => `${n} h`), choix: new Date(fin).getHours() },
            { valeurs: nombres(0, 59, 1, n => String(n).padStart(2, '0')), choix: new Date(fin).getMinutes() }
          ],
          ([a, b]) => {
            const d = new Date(debut);
            d.setHours(Number(a), Number(b), 0, 0);
            if (d.getTime() <= debut) d.setDate(d.getDate() + 1);
            fin = borner(d.getTime());
            maj();
          }
        )
    }
  });
  const dit = h('b', { style: 'text-align:center' }),
    moins = h(
      'button.pas',
      {
        'aria-label': E.plusTot,
        on: {
          click: () => {
            fin = borner(fin - PAS);
            maj();
          }
        }
      },
      '−'
    ),
    plus = h(
      'button.pas',
      {
        'aria-label': E.plusTard,
        on: {
          click: () => {
            fin = borner(fin + PAS);
            maj();
          }
        }
      },
      '+'
    );
  const maj = () => {
    const autreJour = minuit(fin) !== minuit(t);
    val.textContent = `${autreJour ? `${date(fin, { weekday: 'short' })} ` : ''}${heureCourte(fin)}`;
    val.setAttribute('aria-label', E.changer(heureCourte(fin)));
    dit.textContent = E.duree(T.dureeTexte(Math.max(1, Math.round(temps() / 60_000))));
    /** @type {HTMLButtonElement} */ (moins).disabled = fin <= debut + PAS;
    /** @type {HTMLButtonElement} */ (plus).disabled = fin >= t;
  };
  maj();
  const jour = minuit(debut) === minuit(t) ? '' : `${date(debut, { weekday: 'long' })} `;
  panneau(E.titre, fermer => [
    h(
      'p',
      { style: 'margin:0;line-height:1.45' },
      E.phrase(nomAct(act), `${jour}${E.a(heureCourte(debut))}`, T.dureeTexte(Math.round((t - debut) / 60_000)))
    ),
    h(
      'button.btn',
      {
        'data-nom': 'encore',
        on: {
          click: async () => {
            fermer();
            await changer(coffre.trouver(s.id) ?? s, { encoreLa: Date.now() });
          }
        }
      },
      E.oui
    ),
    h('b', { style: 'border-top:1px solid var(--sep);padding-top:12px' }, E.finieA),
    h('div.rangee-heure', moins, val, plus),
    dit,
    h(
      'button.btn.principal',
      {
        'data-nom': 'terminer-oubliee',
        on: {
          click: async () => {
            fermer();
            await changer(coffre.trouver(s.id) ?? s, finDe(coffre.trouver(s.id) ?? s, fin));
            ecrans.ecranBilan(racine, s.id, suite);
          }
        }
      },
      E.terminer
    ),
    h('p.petit', { style: 'margin:0' }, E.aide)
  ]);
}
