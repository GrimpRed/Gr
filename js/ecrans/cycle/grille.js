// La grille « semaine × jour » (Gᴿ 1.9, PR19) : encoder le programme d'un coach d'un coup d'œil. Une ligne par semaine, une colonne par
// jour ; un toucher sur une case montre ses séances dessous ; un toucher sur « S2 » recopie cette semaine sur les suivantes.

import { JOURS } from './jours.js';
import { momentEcrit } from './memejour.js';
import { cleLibre, momentDuCycle, MOMENTS, ordreMoment, seul } from '../../noyau/memejour.js';
import { jourMois, plusJours } from '../../noyau/dates.js';
import * as G from '../../noyau/grille.js';
import { etapesDe, gabaritDe } from '../../noyau/plan.js';
import { T } from '../../textes.js';
import { choixActivite, lettreAct, P } from '../commun/activite.js';
import { afficher, h, message, panneau } from '../commun/dom.js';
import { exemples } from '../commun/exemples.js';
import { activitesProposees, nomAct } from '../commun/mesdonnees.js';
import { nombres, roue } from '../commun/roue.js';

/** @typedef {import('../../noyau/plan.js').Brouillon} Brouillon */

const X = T.grille;

const LETTRES = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

/** La case regardée, gardée tant que l'app tourne. */
const vu = { w: 0, j: 0, b: /** @type {Brouillon|null} */ (null) };

/** Matin, après-midi ou soir ; toucher de nouveau l'enlève. @param {{moment: string}} v @param {() => void} dessiner */
const quand = (v, dessiner) => [
  h('span.etiquette', X.quand),
  h(
    'div.segments',
    { role: 'group', 'aria-label': X.quand, 'data-nom': 'moment' },
    ...MOMENTS.map(k =>
      h(
        'button',
        {
          'aria-pressed': String(v.moment === k),
          'data-moment': k,
          on: {
            click: () => {
              v.moment = v.moment === k ? '' : k;
              dessiner();
            }
          }
        },
        T.prevue.moments[k]
      )
    )
  )
];

/**
 * @param {HTMLElement} racine
 * @param {Brouillon} b
 * @param {{marquer: () => void, retour: () => void, creer: () => Promise<void>, sous: string}} o
 */
export function ecranGrille(racine, b, o) {
  if (vu.b !== b) {
    vu.b = b;
    vu.w = vu.j = 0;
  }
  vu.w = Math.min(vu.w, b.semaines - 1);
  const ici = () => ecranGrille(racine, b, o),
    maj = () => {
      o.marquer();
      ici();
    },
    { w, j } = vu;
  const momentDe = (/** @type {string} */ cle) => gabaritDe(b, w, j, cle).moment ?? momentDuCycle(b, j, cle),
    du = G.duJour(b, w, j).sort((p, q) => ordreMoment(momentDe(p)) - ordreMoment(momentDe(q)));

  /** @param {string} [act] la séance à changer ; sans elle, une nouvelle */
  const editer = (act = '') => {
    const g = act ? gabaritDe(b, w, j, act) : { titre: '', etapes: [] },
      libres = activitesProposees([seul(act)]).map(a => a.cle);
    const plusieurs = du.length > 1 || (!act && du.length > 0);
    const v = { act: act || libres.find(a => !du.includes(a)) || libres[0], duree: Number(g.duree ?? 0), moment: act ? momentDe(act) : '' };
    panneau(`${X.semaine(w + 1)} · ${JOURS[j]}`, fermer => {
      const titre = /** @type {HTMLInputElement} */ (
          h('input.texte', { type: 'text', maxlength: 80, value: g.titre ?? '', 'aria-label': X.titre })
        ),
        etapes = /** @type {HTMLTextAreaElement} */ (
          h('textarea.texte', { rows: 5, maxlength: 4000, 'aria-label': X.etapes, })
        ),
        consigne = /** @type {HTMLInputElement} */ (
          h('input.texte', { type: 'text', maxlength: 600, value: g.consigne ?? '', 'aria-label': X.consigne })
        );
      etapes.value = etapesDe(g).join('\n');
      const zone = h('div', { style: 'display:flex;flex-direction:column;gap:10px' });
      const d = () =>
        zone.replaceChildren(
          choixActivite(
            seul(v.act),
            a => {
              v.act = a;
              d();
            },
            T.prevue.activite
          ),
          ...(plusieurs ? quand(v, d) : []),
          h(
            'div.lignes',
            h(
              'button.ligne',
              {
                'data-nom': 'duree-grille',
                on: {
                  click: () =>
                    roue(
                      T.cycle.dureeMin,
                      [{ valeurs: [{ v: 0, t: '—' }, ...nombres(15, 240, 15, n => P.environ(n))], choix: v.duree }],
                      ([n]) => {
                        v.duree = Number(n);
                        d();
                      }
                    )
                }
              },
              h('span.lib', T.cycle.dureeMin),
              h('span.val', v.duree ? P.environ(v.duree) : '—'),
              h('span.fleche', { 'aria-hidden': 'true' }, '›')
            )
          )
        );
      d();
      return [
        zone,
        h('label.champ', X.titre, titre),
        h('label.champ', X.etapes, etapes),
        exemples(etapes, [{ titre: T.parties.exemple, l: [X.etapesAide] }]),
        h('label.champ', X.consigne, consigne),
        act &&
          h(
            'button.btn.danger.moyen',
            {
              'data-nom': 'retirer-seance',
              on: {
                click: () => {
                  fermer();
                  G.retirer(b, w, j, act);
                  maj();
                }
              }
            },
            X.retirer
          ),
        h(
          'button.btn.principal',
          {
            'data-nom': 'garder-seance',
            on: {
              click: () => {
                const lignes = etapes.value
                  .split('\n')
                  .map(x => x.trim())
                  .filter(Boolean)
                  .slice(0, 30);
                fermer();
                // la même activité garde sa clé ; une autre, ou une séance de plus, prend la première libre
                const cle = act && seul(v.act) === seul(act) ? act : cleLibre(du, seul(v.act));
                G.ecrire(
                  b,
                  w,
                  j,
                  cle,
                  {
                    ...g,
                    titre: titre.value.trim(),
                    consigne: consigne.value.trim(),
                    etapes: lignes,
                    duree: v.duree,
                    ...(v.moment || (act && momentDe(act)) ? { moment: v.moment } : {}),
                    ...(lignes.join('\n') === etapesDe(g).join('\n') ? {} : { parties: [] })
                  },
                  act
                );
                maj();
              }
            }
          },
          T.enregistrer
        )
      ];
    });
  };
  const semaine = (/** @type {number} */ k) =>
    panneau(X.semaine(k + 1), fermer => [
      h(
        'div.lignes',
        k < b.semaines - 1 &&
          h(
            'button.ligne',
            {
              'data-nom': 'recopier-tout',
              on: {
                click: () => {
                  fermer();
                  G.recopier(b, k);
                  message(X.recopiee(k + 1));
                  maj();
                }
              }
            },
            h('span.lib', X.recopier, h('span.petit', X.recopierAide)),
            h('span.fleche', { 'aria-hidden': 'true' }, '›')
          ),
        k < b.semaines - 1 &&
          h(
            'button.ligne',
            {
              'data-nom': 'recopier-une',
              on: {
                click: () => {
                  fermer();
                  G.recopier(b, k, 1);
                  maj();
                }
              }
            },
            h('span.lib', X.recopierUne(k + 2)),
            h('span.fleche', { 'aria-hidden': 'true' }, '›')
          ),
        h(
          'button.ligne',
          {
            on: {
              click: () => {
                fermer();
                for (let q = 0; q < 7; q++) for (const a of G.duJour(b, k, q)) G.retirer(b, k, q, a);
                maj();
              }
            }
          },
          h('span.lib', { style: 'color:var(--echec-texte)' }, X.vider)
        )
      )
    ]);

  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-ecran': 'grille' },
      h(
        'header.entete',
        h('button.icone', { 'aria-label': T.retour, on: { click: o.retour } }, '‹'),
        h('div.titres', h('h1', X.ecran), o.sous && h('span.sous-titre', o.sous))
      ),
      h(
        'div.contenu',
        h(
          'section.carte.grille-cycle',
          { 'data-nom': 'grille' },
          h('div.rang-grille.tete', h('span'), ...LETTRES.map(l => h('span', { 'aria-hidden': 'true' }, l))),
          ...Array.from({ length: b.semaines }, (_, k) =>
            h(
              'div.rang-grille',
              h(
                'button.bouton-semaine',
                { 'data-semaine': String(k), 'aria-label': X.options(k + 1), on: { click: () => semaine(k) } },
                `S${k + 1}`
              ),
              ...LETTRES.map((_, q) => {
                const l = G.duJour(b, k, q);
                return h(
                  'button.case-grille',
                  {
                    'aria-pressed': String(k === w && q === j),
                    'data-case': `${k}|${q}`,
                    'aria-label': `${X.semaine(k + 1)}, ${JOURS[q]} : ${l.map(a => nomAct(seul(a))).join(', ') || X.repos}`,
                    on: {
                      click: () => {
                        vu.w = k;
                        vu.j = q;
                        ici();
                      }
                    }
                  },
                  ...l.slice(0, 2).map(a => lettreAct(seul(a))),
                  l.length > 2 && h('span.petit', `+${l.length - 2}`)
                );
              })
            )
          ),
          h('p.petit', { style: 'margin:4px 0 0' }, X.aide)
        ),
        h(
          'section.carte',
          { 'data-nom': 'case' },
          h('h2', `${X.semaine(w + 1)} · ${JOURS[j]}`, h('span.petit', jourMois(plusJours(b.debut, 7 * w + j)))),
          du.length
            ? h(
                'div.lignes',
                ...du.map(a => {
                  const g = gabaritDe(b, w, j, a);
                  return h(
                    'button.ligne',
                    { 'data-seance-grille': a, on: { click: () => editer(a) } },
                    lettreAct(seul(a)),
                    h(
                      'span.lib',
                      h('b', g.titre || nomAct(seul(a))),
                      h(
                        'span.petit',
                        [
                          momentEcrit({ moments: { [`${j}|${a}`]: momentDe(a) } }, j, a),
                          g.duree ? P.environ(g.duree) : '',
                          T.cycle.nEtapes(etapesDe(g).length)
                        ]
                          .filter(Boolean)
                          .join(' · ')
                      )
                    ),
                    h('span.fleche', { 'aria-hidden': 'true' }, '›')
                  );
                })
              )
            : h('p.petit', { style: 'margin:0' }, X.vide),
          h('button.btn.ajout', { 'data-nom': 'plus-seance-grille', on: { click: () => editer() } }, X.plus)
        ),
        h('p.petit', { style: 'margin:0' }, X.total(G.total(b)))
      ),
      h(
        'div.bas.rangee',
        h('button.btn', { on: { click: o.retour } }, X.etapesBtn),
        h('button.btn.principal', { 'data-nom': 'creer-grille', disabled: !G.total(b), on: { click: () => o.creer() } }, X.creer)
      )
    )
  );
}
