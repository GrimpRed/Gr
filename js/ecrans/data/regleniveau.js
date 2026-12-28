// « Ma règle » : combien de réussites différentes, en combien de semaines, font un niveau tenu.

import { COMMUNE } from '../../noyau/echelles.js';
import { lire } from '../../noyau/modele.js';
import * as N from '../../noyau/stats.js';
import { ajouter, changer } from '../../session.js';
import { T } from '../../textes.js';
import { h, message, panneau } from '../commun/dom.js';
import { affiche, monProfil } from '../commun/mesdonnees.js';
import { colonneTaux, nombres, roueEnLigne } from '../commun/roue.js';
import { maRegle } from './analyse.js';

const S = T.stats;

// ---- Ma règle ----
/**
 * « Ma règle » (St3) : le résultat se voit avant d'enregistrer.
 * @param {ReturnType<typeof import('./analyse.js').analyse>} x
 * @param {number} a
 * @param {() => void} ici
 */
export function panneauRegle(x, a, ici) {
  // 1.9 (PR1) : la falaise a sa règle ; on ne montre que ce que l'athlète pratique
  /** @typedef {'bloc'|'voie'|'falaise-voie'|'falaise-bloc'} CleRegle */
  const lieuDe = (/** @type {CleRegle} */ k) => /** @type {'salle'|'falaise'} */ (k.startsWith('falaise') ? 'falaise' : 'salle'),
    disc = (/** @type {CleRegle} */ k) => /** @type {'bloc'|'voie'} */ (k.replace('falaise-', ''));
  const dehors = (/** @type {'bloc'|'voie'} */ d) => affiche('falaise') && x.notes.some(n => n.falaise && n.d === d);
  const cles = /** @type {CleRegle[]} */ ([
    'bloc',
    'voie',
    ...(dehors('voie') || (affiche('falaise') && !dehors('bloc')) ? ['falaise-voie'] : []),
    ...(dehors('bloc') ? ['falaise-bloc'] : [])
  ]);
  const nomRegle = (/** @type {CleRegle} */ k) =>
    k === 'falaise-voie' ? S.falaise : k === 'falaise-bloc' ? S.blocFalaise : S[/** @type {'bloc'} */ (k)];
  const avant = /** @type {Record<CleRegle, import('../../noyau/stats.js').Regle>} */ (
    Object.fromEntries(
      /** @type {CleRegle[]} */ (['bloc', 'voie', 'falaise-voie', 'falaise-bloc']).map(k => [k, maRegle(disc(k), lieuDe(k))])
    )
  );
  const r = structuredClone(avant);
  let plateau = N.plateauDe(monProfil());
  const cote = (/** @type {CleRegle} */ q, /** @type {import('../../noyau/stats.js').Regle} */ g) => {
    const d = disc(q),
      c = N.chronologie(x.notes, d, lieuDe(q), g);
    const k = N.connuA(c, a);
    return S.niveauDe(nomRegle(q), k >= 0 ? COMMUNE[d][k] : '');
  };
  const phrase = (/** @type {typeof avant} */ g) => cles.map(k => cote(k, g[k])).join(', ');
  const texteAvant = phrase(avant);
  panneau(S.regleTitre, fermer => {
    const zone = h('div.zone-regle'),
      boiteApercu = h('div.apercu-regle', { role: 'status', 'data-nom': 'apercu-regle' });
    const apercu = () => boiteApercu.replaceChildren(h('b', S.avecRegle(phrase(r))), h('span.petit', S.avantRegle(texteAvant)));
    const dessiner = () => {
      // 1.5.1 : des roues, plus de liste fermée ; seul l'aperçu se redessine quand on tourne
      zone.replaceChildren(
        ...cles.flatMap(d => [
          h('span.pilule-act', { class: d.split('-')[0] }, nomRegle(d)),
          roueEnLigne(
            nomRegle(d),
            [
              { valeurs: nombres(...N.REGLE_N), choix: r[d].n },
              { valeurs: nombres(...N.REGLE_SEMAINES, 1, S.semCourt), choix: r[d].semaines },
              colonneTaux(r[d].taux)
            ],
            ([a, b, t]) => {
              r[d] = { n: Number(a), semaines: Number(b), taux: Number(t) };
              apercu();
            },
            { entetes: [S.differents, S.surLes, S.auMoins], nom: `regle-${d}` }
          )
        ]),
        h('span.petit', S.tauxAide),
        // Q416 (Red) : au bout de combien de temps dire « plateau »
        h('span.etiquette', S.plateauApres),
        roueEnLigne(
          S.plateauApres,
          [{ valeurs: nombres(...N.PLATEAU_BORNES, 1, S.semaines), choix: plateau }],
          ([v]) => {
            plateau = Number(v);
          },
          { nom: 'plateau' }
        ),
        h('span.petit', S.plateauAide),
        boiteApercu
      );
      apercu();
    };
    dessiner();
    const garder = async () => {
      const p = monProfil(),
        v = {
          regleNiveau: { ...(p ? lire(p, 'regleNiveau', /** @type {any} */ ({})) : {}), ...structuredClone(r) },
          plateauSemaines: plateau
        };
      if (p) await changer(p, v);
      else await ajouter('profil', v);
      fermer();
      ici();
      message(S.regleGardee);
    };
    return [
      h('p.petit', { style: 'margin:0;line-height:1.45' }, S.regleAide),
      zone,
      h('p.petit', { style: 'margin:0' }, S.regleRecalcul),
      h(
        'button.btn',
        {
          on: {
            click: () => {
              for (const k of /** @type {CleRegle[]} */ (Object.keys(r)))
                r[k] = { ...(lieuDe(k) === 'falaise' ? N.REGLE_FALAISE : N.REGLE) };
              plateau = N.PLATEAU;
              dessiner();
            }
          }
        },
        S.regleDefaut
      ),
      h('button.btn.principal', { on: { click: garder } }, T.enregistrer)
    ];
  });
}
