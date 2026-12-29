// Noter une douleur, pendant une séance ou à part.

import { ajouter } from '../../session.js';
import { T } from '../../textes.js';
import { h, panneau, picto, PICTOS } from '../commun/dom.js';
import { aDeuxCotes, choixZone } from '../corps/zones.js';

const X = T.seance;

/**
 * Panneau « Douleur » (décision du 8/12/2026) : zone, côté, intensité 0 à 10 ; conseil à 7 ou plus.
 * Sans séance (Mon jour), la douleur est notée seule, à son heure.
 * @param {string} idSeance
 * @param {() => void} [apres]
 * @param {number} [heure] heure de la douleur (séance passée : celle de la séance, R19)
 * @param {string} [zoneDepart] une zone déjà choisie (1.5 : les doigts)
 */
export function panneauDouleur(idSeance, apres, heure, zoneDepart = '') {
  const etat = { zone: zoneDepart, detail: '', cote: '', intensite: -1 };
  const conseil = h('div');
  const err = h('p.erreur', { role: 'alert' });
  /** @param {HTMLElement} groupe @param {string} cle @param {string} v */
  const choisir = (groupe, cle, v) => (/** @type {Event} */ e) => {
    /** @type {any} */ (etat)[cle] = cle === 'intensite' ? Number(v) : v;
    groupe.querySelectorAll('[aria-pressed]').forEach(x => x.setAttribute('aria-pressed', String(x === e.currentTarget)));
    if (cle === 'intensite')
      conseil.replaceChildren(
        etat.intensite >= 7 ? h('div.rappel', { style: 'padding:10px 12px' }, h('span', h('b', X.douleurForte), ' ', X.douleurConseil)) : ''
      );
  };
  const zones = choixZone(etat); // 1.9 (PR13) : quel doigt, quel côté du coude, des zones à soi
  const cotes = h('div.segments', { role: 'group', 'aria-label': X.cote });
  cotes.append(
    ...Object.entries(X.cotes).map(([k, lib]) =>
      h('button', { 'aria-pressed': 'false', on: { click: choisir(cotes, 'cote', k) } }, lib)
    )
  );
  const intens = h('div.boites.intensite', {
    role: 'group',
    'aria-label': X.combien,
    style: 'grid-template-columns:repeat(11,1fr);gap:3px'
  });
  intens.append(
    ...Array.from({ length: 11 }, (_, i) =>
      h('button.boite', { 'aria-pressed': 'false', style: 'padding:0', on: { click: choisir(intens, 'intensite', String(i)) } }, String(i))
    )
  );
  panneau(X.douleur, fermer => [
    h('div', { style: 'display:flex;flex-direction:column;gap:8px' }, h('span.etiquette', X.ou), zones),
    h('div', { style: 'display:flex;flex-direction:column;gap:8px' }, h('span.etiquette', X.cote), cotes),
    h(
      'div',
      { style: 'display:flex;flex-direction:column;gap:8px' },
      h('span.etiquette', X.combien),
      intens,
      h('div', { style: 'display:flex;justify-content:space-between', class: 'petit' }, h('span', X.rien), h('span', X.insupportable))
    ),
    conseil,
    err,
    h(
      'button.btn.principal',
      {
        on: {
          click: async () => {
            if (!etat.zone || etat.intensite < 0) {
              err.textContent = X.douleurManque;
              return;
            }
            // 1.11 (RS22) : aucun côté n'est choisi d'avance ; il se demande, sauf pour une zone qui n'en a pas
            if (!etat.cote && aDeuxCotes(etat.zone)) {
              err.textContent = X.coteManque;
              return;
            }
            await ajouter('douleur', {
              seance: idSeance,
              zone: etat.zone,
              ...(etat.detail ? { detail: etat.detail } : {}),
              cote: etat.cote,
              intensite: etat.intensite,
              heure: heure ?? Date.now()
            });
            fermer();
            apres?.();
          }
        }
      },
      X.noterDouleur
    ),
    h(
      'span.petit',
      { style: 'text-align:center;display:flex;align-items:center;justify-content:center;gap:4px' },
      picto(PICTOS.cadenas, { taille: 12 }),
      X.douleurPrive
    )
  ]);
}
