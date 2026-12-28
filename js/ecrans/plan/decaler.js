// « Décaler la suite » à l'écran (Gᴿ 1.5.1, toile page 30, N8) : on voit tout ce qui bouge avant de le faire.

import { date, dateCourte, JOUR, minuit, prochainLundi, semainesEntre } from '../../noyau/dates.js';
import { decalage } from '../../noyau/decaler.js';
import { lire } from '../../noyau/modele.js';
import { changer, ensemble } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { nomCycle } from '../commun/activite.js';
import { h, message, panneau } from '../commun/dom.js';
import { mesCycles, mesPrevues, mesSeances } from '../commun/mesdonnees.js';
import { nombres, roueEnLigne } from '../commun/roue.js';

const D = T.decaler;

/** @param {string} id @param {() => void} apres */
export function panneauDecaler(id, apres) {
  const etat = { semaines: 1, depuis: /** @type {'aujourdhui'|'lundi'} */ ('aujourdhui') },
    zone = h('div.apercu-regle', { role: 'status', 'data-nom': 'apercu-decalage' }),
    garde = h('p.petit', { style: 'margin:0' });
  const lundi = prochainLundi(Date.now()),
    jm = (/** @type {number} */ t) => date(t, { day: 'numeric', month: 'short' });
  const calcul = () => {
    const c = coffre.trouver(id);
    return c ? decalage(c, { ...etat, prevues: mesPrevues(), seances: mesSeances(), cycles: mesCycles() }) : null;
  };
  const lignes = h('div.segments', { role: 'group', 'aria-label': D.aPartir });
  const dessiner = () => {
    lignes.replaceChildren(
      .../** @type {const} */ ([
        ['aujourdhui', D.aujourdhui],
        ['lundi', D.lundi(jm(lundi))]
      ]).map(([k, t]) =>
        h(
          'button',
          {
            'aria-pressed': String(etat.depuis === k),
            on: {
              click: () => {
                etat.depuis = k;
                dessiner();
              }
            }
          },
          t
        )
      )
    );
    const x = calcul(),
      c = coffre.trouver(id);
    if (!x || !c) return;
    const change = (/** @type {string} */ lib, /** @type {string} */ a, /** @type {string} */ b) =>
      h('span', `${lib} : ${a} → `, h('b', b));
    zone.replaceChildren(
      h('b', D.deplacees(x.bougent)),
      ...[
        x.prochaine && change(D.prochaine, dateCourte(x.prochaine.avant), dateCourte(x.prochaine.apres)),
        change(D.fin, jm(x.fin.avant - JOUR / 2), jm(x.fin.apres - JOUR / 2)),
        ...x.suivants.map(y => h('span', D.suivant(nomCycle(y.cycle), jm(y.avant), jm(y.apres))))
      ].filter(y => y instanceof Node)
    );
    // un objectif garde sa date : on dit seulement le temps qui reste
    const objectif = /** @type {string[]} */ (lire(c, 'objectifs', []))
      .map(i => coffre.trouver(i))
      .filter(o => o && Number(lire(o, 'echeance', 0)) > minuit(Date.now()))
      .sort((a, b) => Number(lire(/** @type {any} */ (a), 'echeance', 0)) - Number(lire(/** @type {any} */ (b), 'echeance', 0)))[0];
    const e = objectif ? Number(lire(objectif, 'echeance', 0)) : 0,
      reste = (/** @type {number} */ f) => semainesEntre(f, e);
    garde.textContent = !e
      ? ''
      : reste(x.fin.apres) < 0
        ? D.objectifMordu(jm(e))
        : D.objectif(jm(e), reste(x.fin.apres), reste(x.fin.avant));
    garde.hidden = !e;
  };
  dessiner();
  panneau(D.titre, fermer => [
    h('p', { style: 'margin:0;line-height:1.45' }, D.aide),
    h('span.etiquette', D.combien),
    roueEnLigne(
      D.combien,
      [{ valeurs: nombres(1, 12, 1, T.stats.semaines), choix: 1 }],
      ([v]) => {
        etat.semaines = Number(v);
        dessiner();
      },
      { nom: 'semaines-decalage' }
    ),
    h('span.etiquette', D.aPartir),
    lignes,
    zone,
    garde,
    h(
      'div.rangee.deux',
      h('button.btn', { on: { click: fermer } }, T.cycle.annuler),
      h(
        'button.btn.principal',
        {
          'data-nom': 'decaler',
          on: {
            click: async () => {
              const x = calcul();
              if (!x) return;
              fermer();
              /** Pour « Annuler » : chaque élément tel qu'il était. */
              const avant = x.changements.map(({ el, valeurs }) => ({
                id: el.id,
                valeurs: Object.fromEntries(
                  Object.keys(valeurs).map(k => [k, lire(el, k, k === 'exceptions' ? {} : k === 'absentes' ? [] : k === 'cle' ? '' : 0)])
                )
              }));
              const c = coffre.trouver(id),
                trace = c ? /** @type {unknown[]} */ (lire(c, 'decalages', [])) : [];
              await ensemble(async () => {
                for (const { el, valeurs } of x.changements)
                  await changer(coffre.trouver(el.id) ?? el, {
                    ...valeurs,
                    ...(el.id === id ? { decalages: [...trace, { date: Date.now(), semaines: x.n, depuis: x.depuis }] } : {})
                  });
              });
              apres();
              message(D.fait(x.n), {
                annuler: async () => {
                  await ensemble(async () => {
                    for (const y of avant) {
                      const el = coffre.trouver(y.id);
                      if (el) await changer(el, { ...y.valeurs, ...(y.id === id ? { decalages: trace } : {}) });
                    }
                  });
                  apres();
                }
              });
            }
          }
        },
        D.decaler
      )
    )
  ]);
}
