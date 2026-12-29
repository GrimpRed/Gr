// « Au programme » : les étapes de la séance prévue, à cocher dans l'ordre qu'on veut.

import { boutonChrono } from './chronoetape.js';
import { lire } from '../../noyau/modele.js';
import { etapesDe } from '../../noyau/plan.js';
import { changer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { h, panneau, picto, PICTOS } from '../commun/dom.js';
import { boutonFiche, choisirExercice } from '../outils/choisirexercice.js';
import { ligneForce } from './force.js';
import { lignesAuProgramme } from './programmeseance.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */

const X = T.seance;

/**
 * « Au programme » (Q75 repris, 0.2) : les étapes de la séance (copiées de la séance prévue au départ),
 * à cocher dans n'importe quel ordre ; « + Étape » en ajoute (prépa, course ou séance libre).
 * Repliée en séance de grimpe (une ligne « Au programme · 2/6 ›»), ouverte en prépa et course.
 * @param {Element} seance @param {boolean} ouvertParDefaut @param {() => void} redessiner
 */
export function carteAuProgramme(seance, ouvertParDefaut, redessiner) {
  const etapes = etapesDe(seance);
  if (!etapes.length && !ouvertParDefaut) return null;
  const act = String(lire(seance, 'activite', '')),
    consigne = String(lire(coffre.trouver(String(lire(seance, 'prevue', ''))) ?? seance, 'consigne', '')).trim();
  /** @type {number[]} */
  const faites = lire(seance, 'etapesFaites', []);
  const cle = 'prog-' + seance.id;
  const ouvert = (sessionStorage.getItem(cle) ?? (ouvertParDefaut ? 'oui' : 'non')) === 'oui';
  const basculer = () => {
    sessionStorage.setItem(cle, ouvert ? 'non' : 'oui');
    redessiner();
  };
  const teteProgramme = (/** @type {string} */ t, /** @type {string} */ n) => {
    const e = h(
      'div.ligne-titre-carte',
      h('b', t),
      consigne &&
        h(
          'button.info',
          {
            'data-nom': 'consigne',
            'aria-label': X.consigne,
            on: { click: () => panneau(X.consigne, () => [h('p', { style: 'margin:0;line-height:1.5;white-space:pre-line' }, consigne)]) }
          },
          'ⓘ'
        ),
      h(
        'button.compte-programme',
        { 'aria-expanded': String(ouvert), 'aria-label': `${t} ${n}`, on: { click: basculer } },
        n,
        picto(PICTOS.chevron, { taille: 15, trait: 2.6, classe: ouvert ? 'retourne' : '' })
      )
    );
    return e;
  };
  const cocher = async (/** @type {number} */ i) => {
    const s = coffre.trouver(seance.id) ?? seance;
    /** @type {number[]} */
    const f = lire(s, 'etapesFaites', []);
    await changer(s, { etapesFaites: f.includes(i) ? f.filter(x => x !== i) : [...f, i] });
    redessiner();
  };
  const ajouterEtape = () =>
    panneau(X.nouvelleEtape, fermer => {
      const t = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'text', maxlength: 200, 'aria-label': X.nouvelleEtape }));
      const biblio = async (/** @type {string} */ nom) => {
        const s = coffre.trouver(seance.id) ?? seance;
        await changer(s, { etapes: [...etapesDe(s), `« ${nom} »`] });
        redessiner();
      };
      return [
        h(
          'button.btn.tonal',
          {
            on: {
              click: () => {
                fermer();
                choisirExercice(biblio);
              }
            }
          },
          T.biblio.depuisBiblio
        ),
        h('label.champ', T.biblio.texteLibre, t),
        h(
          'button.btn.principal',
          {
            on: {
              click: async () => {
                if (!t.value.trim()) return;
                const s = coffre.trouver(seance.id) ?? seance;
                await changer(s, { etapes: [...etapesDe(s), t.value.trim()] });
                fermer();
                redessiner();
              }
            }
          },
          T.enregistrer
        )
      ];
    });
  /**
   * Une étape en texte, et ce qu'elle compte une fois cochée (1.9, PR2).
   * @param {string} e
   * @param {number} i
   */
  const etapeTexte = (e, i) =>
    [
      h(
        'div.etape-coche',
        { class: faites.includes(i) ? 'fait' : '' },
        h(
          'button.coche-seance',
          { role: 'checkbox', 'aria-checked': String(faites.includes(i)), 'aria-label': X.cocher(e), on: { click: () => cocher(i) } },
          h('span.rond-coche', { 'aria-hidden': 'true' }, faites.includes(i) ? '✓' : '')
        ),
        h('span.lib', e),
        boutonChrono(e, act, seance.id, redessiner),
        boutonFiche(e, redessiner)
      ),
      faites.includes(i) ? ligneForce(seance, i, e, redessiner) : null
    ].filter(x => x !== null);
  // 1.6 : une séance en parties ; ce qu'on ajoute en route reste une étape en texte, après elles
  const lp = lignesAuProgramme(seance, redessiner),
    nb = lp?.total ?? 0;
  if (lp)
    return h(
      'section.carte.au-programme.en-parties',
      { 'data-nom': 'au-programme' },
      teteProgramme(X.auProgramme, X.nSurN(lp.faites + faites.filter(i => i >= nb && i < etapes.length).length, etapes.length)),
      ouvert &&
        h(
          'div.etapes-seance',
          ...lp.corps,
          ...etapes
            .slice(nb)
            .map((e, k) => {
              const i = nb + k;
              return etapeTexte(e, i);
            })
            .flat(),
          lp.compte && h('p.petit', { style: 'margin:4px 0 0' }, T.parties.aide),
          h('button.btn.ajout.petit-btn', { style: 'align-self:flex-start;margin-top:6px', on: { click: ajouterEtape } }, X.plusEtape)
        )
    );
  return h(
    'section.carte.au-programme',
    { 'data-nom': 'au-programme' },
    teteProgramme(
      etapes.length ? X.auProgramme : X.ceQueJeFais,
      etapes.length ? X.nSurN(faites.filter(i => i < etapes.length).length, etapes.length) : ''
    ),
    ouvert &&
      h(
        'div.etapes-seance',
        !etapes.length && h('p.petit', { style: 'margin:0' }, X.ceQueJeFaisAide),
        ...etapes.flatMap((e, i) => etapeTexte(e, i)),
        h('button.btn.ajout.petit-btn', { style: 'align-self:flex-start;margin-top:6px', on: { click: ajouterEtape } }, X.plusEtape)
      )
  );
}
