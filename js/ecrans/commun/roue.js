// G2 (0.7.1) : au-delà de 3 choix (nombres, longues listes), une roue en bas d'écran comme sur iPhone.
// Chaque colonne défile ; la ligne du milieu est le choix ; « OK » enregistre, « Annuler » ferme.

import { h, retenir } from './dom.js';

const HAUT = 40;

/**
 * @typedef {{valeurs: Array<{v: string|number, t: string}>, choix: string|number|undefined}} Colonne
 * @param {string} titre
 * @param {Colonne[]} colonnes
 * @param {(choix: Array<string|number>) => void} ok
 * @param {{effacer?: () => void, aide?: string, entetes?: string[], raccourcis?: Array<{t: string, f: () => void}>}} [o] effacer : bouton
 * « Effacer » (valeur facultative) ;
 *   entetes : un petit titre au-dessus de chaque colonne (DU · AU) ; raccourcis : choix tout faits sous la roue (0.7.2)
 */
export function roue(titre, colonnes, ok, o = {}) {
  // 1.5.3 (R36) : la roue passe devant le panneau déjà ouvert ; rien derrière elle ne se touche avant OK ou Annuler
  const voile = h('div.voile.voile-roue', { on: { click: () => fermer() } });
  const fermer = retenir(() => {
    voile.remove();
    boite.remove();
  });
  const { index, cols, placer } = colonnesDe(titre, colonnes);
  const boite = h(
    'section.panneau.roue',
    { role: 'dialog', 'aria-modal': 'true', 'aria-label': titre },
    h(
      'div.roue-tete',
      h('button.btn-texte', { on: { click: fermer } }, 'Annuler'),
      h('b', titre),
      h(
        'button.btn-texte.ok',
        {
          on: {
            click: () => {
              fermer();
              ok(index.map((k, i) => colonnes[i].valeurs[k]?.v ?? ''));
            }
          }
        },
        'OK'
      )
    ),
    o.entetes && h('div.roue-entetes', ...o.entetes.map(t => h('span', t))),
    h('div.roue-corps', h('div.roue-repere'), ...cols),
    o.raccourcis &&
      h(
        'div.roue-raccourcis',
        ...o.raccourcis.map(r =>
          h(
            'button.btn.petit-btn',
            {
              on: {
                click: () => {
                  fermer();
                  r.f();
                }
              }
            },
            r.t
          )
        )
      ),
    o.aide && h('p.petit', { style: 'margin:0' }, o.aide),
    o.effacer &&
      h(
        'button.btn.petit-btn.roue-effacer',
        {
          on: {
            click: () => {
              fermer();
              o.effacer?.();
            }
          }
        },
        'Effacer'
      )
  );
  document.body.append(voile, boite);
  requestAnimationFrame(placer);
  cols[0]?.focus();
  return fermer;
}

/**
 * Les colonnes d'une roue, dans un panneau ou posées dans l'écran.
 * @param {string} titre @param {Colonne[]} colonnes @param {(choix: Array<string|number>) => void} [surChange]
 */
function colonnesDe(titre, colonnes, surChange) {
  /** @type {number[]} */
  const index = colonnes.map(c =>
    Math.max(
      0,
      c.valeurs.findIndex(x => x.v === c.choix)
    )
  );
  /** Défilement lancé par un toucher sur une ligne : on garde ce choix jusqu'à l'arrivée. @type {Array<number|null>} */
  const vise = colonnes.map(() => null);
  const cols = colonnes.map((c, i) => {
    const liste = h(
      'div.roue-col',
      { role: 'listbox', 'aria-label': titre, tabindex: '0' },
      h('div.roue-marge'),
      ...c.valeurs.map((x, k) => h('div.roue-item', { role: 'option', 'data-k': String(k), on: { click: () => aller(i, k, true) } }, x.t)),
      h('div.roue-marge')
    );
    let minuterie = 0;
    liste.addEventListener('scroll', () => {
      clearTimeout(minuterie);
      minuterie = window.setTimeout(() => {
        if (!liste.isConnected) return; // la roue a disparu : sa position ne veut plus rien dire
        const v = vise[i];
        if (v !== null && Math.abs(liste.scrollTop - v * HAUT) > 2) return;
        vise[i] = null;
        index[i] = Math.max(0, Math.min(c.valeurs.length - 1, Math.round(liste.scrollTop / HAUT)));
        marquer(i);
        surChange?.(valeurs());
      }, 60);
    });
    liste.addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        aller(i, Math.min(c.valeurs.length - 1, index[i] + 1), true);
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        aller(i, Math.max(0, index[i] - 1), true);
      }
    });
    return liste;
  });
  /** @param {number} i */
  const marquer = i => cols[i].querySelectorAll('.roue-item').forEach((el, k) => el.setAttribute('aria-selected', String(k === index[i])));
  /** @param {number} i @param {number} k @param {boolean} doux */
  const aller = (i, k, doux) => {
    index[i] = k;
    vise[i] = doux ? k : null;
    cols[i].scrollTo({ top: k * HAUT, behavior: doux ? 'smooth' : 'auto' });
    marquer(i);
  };
  const valeurs = () => index.map((k, i) => colonnes[i].valeurs[k]?.v ?? '');
  return { index, cols, valeurs, placer: () => colonnes.forEach((_, i) => aller(i, index[i], false)) };
}

/**
 * 1.5.1 : la même roue, posée dans un panneau ou une page (Ma règle, un classement, le minuteur) ; elle prévient quand
 * elle s'arrête sur un nombre, sans se redessiner.
 * @param {string} titre
 * @param {Colonne[]} colonnes
 * @param {(choix: Array<string|number>) => void} surChange
 * @param {{entetes?: string[], cinq?: boolean, nom?: string}} [o] cinq : 5 lignes au lieu de 3
 */
export function roueEnLigne(titre, colonnes, surChange, o = {}) {
  const { cols, placer } = colonnesDe(titre, colonnes, surChange);
  if (o.entetes) cols.forEach((c, i) => c.setAttribute('aria-label', `${titre} : ${o.entetes?.[i] ?? ''}`));
  const el = h(
    'div.roue-posee',
    { 'data-nom': o.nom },
    o.entetes && h('div.roue-entetes', ...o.entetes.map(t => h('span', t))),
    h('div.roue-corps', { class: o.cinq ? '' : 'trois' }, h('div.roue-repere'), ...cols)
  );
  // posée quand elle est vraiment à l'écran : avant, rien ne défile
  const essayer = (/** @type {number} */ n) =>
    requestAnimationFrame(() => {
      if (el.isConnected) placer();
      else if (n) essayer(n - 1);
    });
  essayer(30);
  return el;
}

/**
 * 1.5.1 : la réussite minimum à une cote ; « sans » au départ.
 * @param {number} choix
 * @returns {Colonne}
 */
export const colonneTaux = choix => ({
  valeurs: [{ v: 0, t: 'sans' }, ...nombres(5, 100, 5, n => `${n} %`)],
  choix: Math.round(choix / 5) * 5
});

/** Valeurs de 1 à 12 → noms des mois. */
export const MOIS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre'
].map((t, i) => ({ v: i + 1, t }));

/** Années, de la plus récente à la plus ancienne. @param {number} de @param {number} a */
export const annees = (de, a) => Array.from({ length: de - a + 1 }, (_, i) => ({ v: de - i, t: String(de - i) }));

/**
 * Nombres de a à b par pas.
 * @param {number} a
 * @param {number} b
 * @param {number} [pas]
 * @param {(n: number) => string} [f]
 */
export const nombres = (a, b, pas = 1, f = String) =>
  Array.from({ length: Math.floor((b - a) / pas) + 1 }, (_, i) => ({ v: a + i * pas, t: f(a + i * pas) }));
