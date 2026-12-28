// Forme du jour en 5 niveaux (D3 modifiée du 20/12) : 1 très fatigué … 5 très en forme.
// Couleur (texte blanc ≥ 4,5:1, vérifié par un test) et remplissage de la batterie.

export const FORME = /** @type {const} */ ([
  { fond: '#7A3D2D', w: 2 },
  { fond: '#8F5522', w: 6 },
  { fond: '#6B6A1C', w: 10 },
  { fond: '#3F7434', w: 14 },
  { fond: '#1F6B45', w: 17 }
]);
