// Ce que les dates changent (Gᴿ 1.9, PR9) : le choix de l'importance, et, dans Plan, une ligne avant une date qui compte pour alléger
// les dernières séances. Rien ne change sans l'accord de l'athlète.

import { allegee } from '../../mots/alleger.js';
import { date, dateCourte } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import * as PL from '../../noyau/plan.js';
import * as RV from '../../noyau/rendezvous.js';
import { changer, ensemble } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { titrePrevue } from '../commun/activite.js';
import { h, message, panneau } from '../commun/dom.js';
import { affiche, mesObjectifs, mesPrevues, mesSeances, phaseDu } from '../commun/mesdonnees.js';
import { monReglage, panneauReglages } from '../commun/reglerici.js';

const X = T.rendezvous;

export const mesDates = () => RV.dates(mesObjectifs(), mesPrevues());

/**
 * Grand rendez-vous · Important · Pour le plaisir ; rien de choisi : « pour le plaisir », ou grand s'il est seul.
 * @param {string} choisi
 * @param {(v: RV.Importance) => void} f
 */
export function choixImportance(choisi, f) {
  const v = choisi || 'plaisir';
  return h(
    'div',
    { style: 'display:flex;flex-direction:column;gap:6px', 'data-nom': 'importance' },
    h('span.etiquette', X.titre),
    h(
      'div.lignes.lignes-plates',
      { role: 'radiogroup', 'aria-label': X.titre },
      ...RV.IMPORTANCES.map(k =>
        h(
          'button.ligne',
          { role: 'radio', 'aria-checked': String(v === k), 'data-importance': k, on: { click: () => f(k) } },
          h('span.lib', X.noms[k], h('span.petit', X.aides[k])),
          h('span.val', { class: v === k ? 'choisie' : '' }, v === k ? '✓' : '')
        )
      )
    ),
    !choisi && h('span.petit', X.seule)
  );
}

/** La ligne de Plan, ou null. @param {() => void} apres */
export function ligneAvantDate(apres) {
  if (!affiche('conseils')) return null;
  const seances = mesSeances(),
    aFaire = mesPrevues().filter(p => ['aujourdhui', 'avenir'].includes(PL.statut(p, seances)));
  const x = RV.avantDate(mesDates(), aFaire, phaseDu, { jours: monReglage('joursImportant'), semaines: monReglage('semainesGrand') });
  if (!x) return null;
  const quand = date(x.rdv.jour, { weekday: 'long', day: 'numeric', month: 'long' }),
    titre = x.rdv.titre || X.uneDate;
  return h(
    'button.ligne-conseil',
    {
      'data-nom': 'conseil',
      'data-conseil': 'date',
      on: {
        click: () =>
          panneau(X.alleger, fermer => {
            const l = x.prevues.map(p => ({ p, a: allegee(p, 'alleger', 0) }));
            return [
              h(
                'p',
                { style: 'margin:0;line-height:1.5' },
                h('b', `${titre}, ${quand}. `),
                x.rdv.importance === 'grand' ? X.pourquoiGrand : X.pourquoiImportant
              ),
              h(
                'div',
                ...l.map(({ p, a }) =>
                  h(
                    'div.ligne-resultat',
                    h('span', `${dateCourte(Number(lire(p, 'jour', 0)))} · ${titrePrevue(p)}`),
                    h('b', a.duree.avant ? `${T.dureeTexte(a.duree.avant)} → ${T.dureeTexte(a.duree.apres)}` : X.effort(a.effort.apres))
                  )
                )
              ),
              h('p.petit', { style: 'margin:0;line-height:1.45' }, X.aide),
              h(
                'button.btn',
                {
                  'data-nom': 'regler-dates',
                  on: {
                    click: () => {
                      fermer();
                      panneauReglages(X.regler, X.aide, ['semainesGrand', 'joursImportant'], apres);
                    }
                  }
                },
                X.regler
              ),
              h(
                'button.btn.principal',
                {
                  'data-nom': 'alleger-date',
                  on: {
                    click: async () => {
                      fermer();
                      const avant = l.map(({ p }) => ({
                        id: p.id,
                        v: { duree: Number(lire(p, 'duree', 0)), effort: Number(lire(p, 'effort', 0)), allegee: false }
                      }));
                      await ensemble(async () => {
                        for (const { p, a } of l)
                          await changer(coffre.trouver(p.id) ?? p, {
                            ...(a.duree.avant ? { duree: a.duree.apres } : {}),
                            effort: a.effort.apres,
                            allegee: true
                          });
                      });
                      apres();
                      message(X.fait(l.length), {
                        annuler: async () => {
                          await ensemble(async () => {
                            for (const y of avant) {
                              const p = coffre.trouver(y.id);
                              if (p) await changer(p, y.v);
                            }
                          });
                          apres();
                        }
                      });
                    }
                  }
                },
                X.allegerN(l.length)
              )
            ];
          })
      }
    },
    h('span.lib', h('b', X.dans(titre, quand)), ' ', X.ligne(x.prevues.length)),
    h('span.fleche', { 'aria-hidden': 'true' }, '›')
  );
}
