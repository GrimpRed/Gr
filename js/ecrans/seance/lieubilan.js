// Le lieu d'une séance finie (1.14, B50) : le mettre s'il manque, ou le corriger. Les passages notés par la cote suivent, car le lieu
// décide comment leur cote se lit ; un bloc choisi par sa tuile garde sa salle.

import { coteAilleurs } from '../../noyau/calculs.js';
import { lire } from '../../noyau/modele.js';
import { changer, ensemble } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { h, message, panneau } from '../commun/dom.js';
import { mesSites } from '../lieux/falaisecommun.js';
import { disciplinesDe, echelleDe, sallesEnService } from '../lieux/sallecommun.js';
import { ecrans } from '../registre.js';
import { passagesDe } from './passages.js';
import { ecrire, ligneFin } from './piecesbilan.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('./bilan.js').BilanOuvert} BilanOuvert */

const B = T.bilan;

const EPINGLE = 'M12 21s-7-6.500-7-11a7 7 0 0 1 14 0c0 4.500-7 11-7 11zM12 12.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z';

/** Les passages notés par leur cote. @param {Element[]} ps */
const parLaCote = ps => ps.filter(p => !lire(p, 'bloc', ''));

/** @param {BilanOuvert} O */
export const ligneLieu = O =>
  ligneFin(
    O,
    'lieu-bilan',
    EPINGLE,
    B.lieu,
    () => (O.salle ? String(lire(O.salle, 'nom', '')) : B.lieuManque(parLaCote(O.ps).length)),
    () => panneauLieu(O)
  );

/** @param {BilanOuvert} O */
function panneauLieu(O) {
  // une journée de falaise reste en falaise ; une séance de salle, en salle
  const lieux = O.falaise
      ? mesSites()
      : sallesEnService(O.salle?.id).filter(x => disciplinesDe(x).includes(/** @type {any} */ (O.act)) || x.id === O.salle?.id),
    ps = parLaCote(O.ps),
    disc = (/** @type {Element} */ p) => /** @type {any} */ (String(lire(p, 'discipline', O.act)));
  let choisi = O.salle ?? (lieux.length === 1 ? lieux[0] : undefined);
  const echelle = (/** @type {Element} */ s, /** @type {any} */ d) => (s.type === 'site' ? [] : echelleDe(s, d));
  /** @param {Element} p @param {Element} s */
  const coteLa = (p, s) => {
    const c = String(lire(p, 'cote', '')),
      avant = coffre.trouver(String(lire(p, 'salle', '')));
    return O.falaise ? c : coteAilleurs(c, avant ? echelle(avant, disc(p)) : null, echelle(s, disc(p)));
  };
  panneau(B.lieu, fermer => {
    if (!lieux.length) return [h('p', { style: 'margin:0' }, B.aucuneSalle)];
    const zone = h('div', { style: 'display:flex;flex-direction:column;gap:12px' });
    const d = () => {
      const la = choisi,
        changees = la
          ? [...new Set(ps.filter(p => coteLa(p, la) !== lire(p, 'cote', '')).map(p => `${lire(p, 'cote', '')} → ${coteLa(p, la)}`))]
          : [];
      zone.replaceChildren(
        h(
          'div.lignes',
          ...lieux.map(x =>
            h(
              'button.ligne.choix-lieu',
              {
                'aria-pressed': String(x.id === la?.id),
                on: {
                  click: () => {
                    choisi = x;
                    d();
                  }
                }
              },
              h('span.lib', String(lire(x, 'nom', ''))),
              x.id === la?.id && h('span', { 'aria-hidden': 'true' }, '✓')
            )
          )
        ),
        h(
          'p',
          { style: 'margin:0', role: 'status' },
          [
            la && la.id !== O.salle?.id ? B.lieuSuit(ps.length) : '',
            la && changees.length ? B.lieuCotes(String(lire(la, 'nom', '')), changees) : '',
            la && la.id !== O.salle?.id && O.ps.length > ps.length ? B.lieuTuiles : ''
          ]
            .filter(Boolean)
            .join(' ')
        )
      );
    };
    d();
    return [
      zone,
      h(
        'button.btn.principal',
        {
          'data-nom': 'garder-lieu',
          on: {
            click: async () => {
              const la = choisi;
              if (!la || la.id === O.salle?.id) {
                fermer();
                return;
              }
              await ecrire(O, Boolean(lire(O.seance, 'bilanFait', false)));
              await ensemble(async () => {
                await changer(coffre.trouver(O.id) ?? O.seance, { salle: la.id });
                for (const p of parLaCote(passagesDe(O.id))) await changer(p, { salle: la.id, cote: coteLa(p, la) });
              });
              fermer();
              message(B.lieuChange(String(lire(la, 'nom', ''))));
              ecrans.ecranBilan(O.racine, O.id, O.retour, O.o);
            }
          }
        },
        T.enregistrer
      )
    ];
  });
}
