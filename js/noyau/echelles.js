// Échelles de cotation. L'échelle commune de l'app (décision du 8/12/2026) :
// Fontainebleau pour le bloc, française pour la voie. Chaque salle a sa propre
// liste de niveaux, et pour chacun son équivalence dans l'échelle commune.
// Les cotations restent telles que sur le mur (D3) ; l'équivalence sert aux comptes.

/** @typedef {'bloc'|'voie'} Discipline */
/** @typedef {{n: string, eq: string}} Niveau  n = cotation de la salle, eq = cotation commune */
/** @typedef {'niveaux'|'couleurs'|'fontainebleau'|'francaise'} Modele */

/** @type {Record<Discipline, string[]>} */
export const COMMUNE = {
  bloc: [
    '3',
    '4',
    '4+',
    '5',
    '5+',
    '6A',
    '6A+',
    '6B',
    '6B+',
    '6C',
    '6C+',
    '7A',
    '7A+',
    '7B',
    '7B+',
    '7C',
    '7C+',
    '8A',
    '8A+',
    '8B',
    '8B+',
    '8C',
    '8C+',
    '9A'
  ],
  voie: [
    '3',
    '4a',
    '4b',
    '4c',
    '5a',
    '5b',
    '5c',
    '6a',
    '6a+',
    '6b',
    '6b+',
    '6c',
    '6c+',
    '7a',
    '7a+',
    '7b',
    '7b+',
    '7c',
    '7c+',
    '8a',
    '8a+',
    '8b',
    '8b+',
    '8c',
    '8c+',
    '9a',
    '9a+',
    '9b',
    '9b+',
    '9c'
  ]
};

/**
 * 1.9 (PR17) : une salle neuve va jusqu'en haut de l'échelle ; les graphes n'en montrent que la partie utile (B30).
 * @param {Discipline} d
 */
const pourSalle = d => [...COMMUNE[d]];

/**
 * Les cotes qu'on trouve dans un topo de falaise (1.2, Q357) : telles qu'elles sont écrites. Celles qui
 * n'existent pas dans l'échelle commune (5b+, 4, 5+…) comptent comme la cote juste en dessous.
 * @type {Record<Discipline, string[]>}
 */
export const COTES_TOPO = {
  bloc: COMMUNE.bloc,
  voie: [
    '3',
    '3+',
    '4',
    '4+',
    '4a',
    '4a+',
    '4b',
    '4b+',
    '4c',
    '4c+',
    '5',
    '5+',
    '5a',
    '5a+',
    '5b',
    '5b+',
    '5c',
    '5c+',
    ...COMMUNE.voie.slice(COMMUNE.voie.indexOf('6a'))
  ]
};

/**
 * Cote commune d'une cote de topo (Q357) : elle-même si elle existe, sinon la plus proche en dessous
 * (« 5b+ » → « 5b », « 5 » → « 5a »). undefined si elle n'est pas reconnue : la voie ne compte alors pas.
 * @param {Discipline} d @param {string} cote
 * @returns {string|undefined}
 */
export function coteTopo(d, cote) {
  const c = d === 'bloc' ? cote.trim().toUpperCase() : cote.trim().toLowerCase();
  const l = COMMUNE[d];
  if (l.includes(c)) return c;
  const base = c.replace(/\+$/, '');
  if (l.includes(base)) return base;
  if (d === 'voie' && /^[4-9]$/.test(base)) return base + 'a';
  if (d === 'bloc' && /^[45][ABC]$/.test(base)) return base[0];
  return undefined;
}

/** Modèles d'échelle proposés pour une salle neuve, à ajuster ensuite. */
export const MODELES = /** @type {const} */ ({
  niveaux: { nom: 'Niveaux 1 à 9', disciplines: ['bloc', 'voie'] },
  couleurs: { nom: 'Couleurs', disciplines: ['bloc', 'voie'] },
  fontainebleau: { nom: 'Fontainebleau', disciplines: ['bloc'] },
  francaise: { nom: 'Française', disciplines: ['voie'] }
});

/**
 * Niveaux d'un modèle, avec des équivalences de départ (à ajuster par la personne).
 * @param {Modele} m
 * @param {Discipline} d
 * @returns {Niveau[]}
 */
export function niveauxDuModele(m, d) {
  if (m === 'fontainebleau') return pourSalle('bloc').map(n => ({ n, eq: n }));
  if (m === 'francaise') return pourSalle('voie').map(n => ({ n, eq: n }));
  if (m === 'couleurs') {
    const eqs = d === 'bloc' ? ['4', '5', '5+', '6A', '6B', '6C', '7A'] : ['4c', '5b', '6a', '6b', '6c', '7a', '7b'];
    return ['Vert', 'Bleu', 'Jaune', 'Orange', 'Rouge', 'Noir', 'Violet'].map((n, i) => ({ n, eq: eqs[i] }));
  }
  const eqs =
    d === 'bloc' ? ['4', '4+', '5', '5+', '6A', '6B+', '6C+', '7A+', '7B+'] : ['4b', '5a', '5c', '6a', '6b', '6c', '7a', '7b', '7c'];
  return eqs.map((eq, i) => ({ n: String(i + 1), eq }));
}

/**
 * L'échelle d'une salle est-elle déjà l'échelle commune ? (alors pas d'équivalence affichée)
 * @param {Niveau[]} niveaux
 */
export function estCommune(niveaux) {
  return niveaux.length > 0 && niveaux.every(x => x.n === x.eq);
}

/**
 * Équivalence d'une cotation de salle.
 * @param {Niveau[]} niveaux
 * @param {string} n
 * @returns {string|undefined}
 */
export function equivalence(niveaux, n) {
  return niveaux.find(x => x.n === n)?.eq;
}

/**
 * Rang d'une cotation commune (pour comparer et classer). -1 si inconnue.
 * @param {Discipline} d
 * @param {string} eq
 */
export function rang(d, eq) {
  return COMMUNE[d].indexOf(eq);
}

/** Inclinaisons (décision du 8/12/2026 : Dalle ajoutée). */
export const INCLINAISONS = /** @type {const} */ ({
  dalle: { nom: 'Dalle', trace: 'M3 1L11 13' },
  vertical: { nom: 'Vertical', trace: 'M5 1v12' },
  devers: { nom: 'Dévers', trace: 'M3 13L11 1' },
  toit: { nom: 'Toit', trace: 'M2 13V4h10' }
});

/** Couleurs de prises : nom, fond, encre lisible dessus. */
export const COULEURS = /** @type {const} */ ({
  jaune: { nom: 'Jaune', fond: '#F2C230', encre: '#151515' },
  vert: { nom: 'Vert', fond: '#4CB35A', encre: '#151515' },
  bleu: { nom: 'Bleu', fond: '#2A74B0', encre: '#FFFFFF' },
  rouge: { nom: 'Rouge', fond: '#C73E33', encre: '#FFFFFF' },
  noir: { nom: 'Noir', fond: '#26282D', encre: '#FFFFFF' },
  rose: { nom: 'Rose', fond: '#E77DB4', encre: '#151515' },
  violet: { nom: 'Violet', fond: '#7A5BB5', encre: '#FFFFFF' },
  orange: { nom: 'Orange', fond: '#F09A3E', encre: '#151515' },
  blanc: { nom: 'Blanc', fond: '#FFFFFF', encre: '#151515' }
});

/** Nuances d'une couleur de prise (Q27) : appui long sur la couleur. */
export const NUANCES = /** @type {const} */ ({ claire: 'clair', normale: '', foncee: 'foncé' });

/** @param {string} hex @param {string} vers @param {number} t */
function melanger(hex, vers, t) {
  const a = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const b = [1, 3, 5].map(i => parseInt(vers.slice(i, i + 2), 16));
  return (
    '#' +
    a
      .map((v, i) =>
        Math.round(v + (b[i] - v) * t)
          .toString(16)
          .padStart(2, '0')
      )
      .join('')
      .toUpperCase()
  );
}

/** @param {string} hex */
function luminance(hex) {
  const [r, g, b] = [1, 3, 5]
    .map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Couleur affichée d'une prise, avec sa nuance (Q27) ; l'encre (noire ou
 * blanche) est choisie pour le meilleur contraste.
 * @param {string} couleur clé de COULEURS @param {string} [nuance] 'claire' | 'foncee' | ''
 * @returns {{nom: string, fond: string, encre: string}}
 */
export function teinte(couleur, nuance = '') {
  const c = COULEURS[/** @type {keyof typeof COULEURS} */ (couleur)] ?? COULEURS.blanc;
  if (nuance !== 'claire' && nuance !== 'foncee') return c;
  const fond =
    nuance === 'claire'
      ? melanger(c.fond, '#FFFFFF', couleur === 'noir' ? 0.45 : 0.45)
      : melanger(c.fond, '#000000', couleur === 'blanc' ? 0.18 : 0.35);
  const L = luminance(fond);
  const encre = (L + 0.05) / (luminance('#151515') + 0.05) >= 1.05 / (L + 0.05) ? '#151515' : '#FFFFFF';
  return { nom: `${c.nom} ${NUANCES[nuance]}`, fond, encre };
}

/** Au-delà de ce nombre de niveaux, un graphe ne montre que la partie utile de l'échelle (B30). */
export const NIVEAUX_LISIBLES = 10;

/**
 * B30 : les bornes (premier et dernier rang) à montrer d'une échelle, d'après le nombre de blocs par
 * niveau. Une échelle courte, ou sans aucun bloc, se montre en entier.
 * @param {number[]} totaux @returns {[number, number]}
 */
export function plageUtile(totaux) {
  const entier = /** @type {[number, number]} */ ([0, totaux.length - 1]);
  if (totaux.length <= NIVEAUX_LISIBLES) return entier;
  const de = totaux.findIndex(n => n > 0);
  if (de < 0) return entier;
  let a = totaux.length - 1;
  while (totaux[a] === 0) a--;
  return [de, a];
}

/**
 * Les huit couleurs d'un lieu (1.8), dans l'ordre de la feuille de style (--lieu-1 à --lieu-8), et celles d'avant la 1.8.
 * Ce que l'athlète a choisi n'est jamais réécrit : l'ancienne valeur montre la nouvelle teinte, au même rang.
 */
export const LIEUX = ['#EBCF8A', '#E4C0CC', '#BFCDE1', '#C9D4AE', '#EABFA3', '#CFC5E0', '#B8D4C7', '#CDCCC5'];

const LIEUX_AVANT = ['#F2D98A', '#E8C3E1', '#C6D3F0', '#CFE3BE', '#F5C9B4', '#D9D0F0', '#BFE8D6', '#CFD6DE'];

/**
 * Le rang (1 à 8) d'une couleur gardée ; une couleur inconnue (fichier reçu) prend la plus proche ; 0 si rien n'est choisi.
 * @param {string} c
 */
export function rangLieu(c) {
  if (!/^#[0-9a-f]{6}$/i.test(c)) return 0;
  const x = c.toUpperCase(),
    i = LIEUX.indexOf(x),
    j = i >= 0 ? i : LIEUX_AVANT.indexOf(x);
  if (j >= 0) return j + 1;
  const rgb = (/** @type {string} */ h) => [1, 3, 5].map(k => parseInt(h.slice(k, k + 2), 16)),
    v = rgb(x);
  const ecart = LIEUX.map(l => rgb(l).reduce((n, y, k) => n + (y - v[k]) ** 2, 0));
  return ecart.indexOf(Math.min(...ecart)) + 1;
}

/**
 * Une prise qui se confond avec le fond gris des tuiles, en clair ou en sombre (1.8) : elle garde un contour fin. @param {string} fond
 * @returns {''|'prise-claire'|'prise-foncee'}
 */
export function priseConfondue(fond) {
  if (!/^#[0-9a-f]{6}$/i.test(fond)) return '';
  const [r, v, b] = [1, 3, 5].map(k => parseInt(fond.slice(k, k + 2), 16)),
    l = (r * 299 + v * 587 + b * 114) / 1000,
    gris = Math.max(r, v, b) - Math.min(r, v, b) < 60;
  return gris && l > 205 ? 'prise-claire' : gris && l < 95 ? 'prise-foncee' : '';
}
