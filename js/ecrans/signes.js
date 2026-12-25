// Le signe devant le titre d'une carte (Gᴿ 1.5.3, R31, toile page 31, V18) : un rond prune et un dessin, pour se
// retrouver sur une page qui a beaucoup de cartes. Le dessin vient des mots du titre ; sans mot connu, trois lignes.

/** @type {Array<[RegExp, string]>} */
const SIGNES = [
  [/feux|critère|réussite|première/i, 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12l3 3 5-6'],
  [/douleur|mal|blessure|santé|épisode/i, 'M13 3L5 14h6l-1 7 8-11h-6z'],
  [/semaine|jours?\b|quand|saison|programme|autres cycles|cycles?$|départ|point/i, 'M4 5h16v15H4zM4 10h16M9 3v4M15 3v4'],
  [/objectif|sert|jusqu|travaille|cap\b|cible/i, 'M6 21V4h11l-2.5 4L17 12H6'],
  [/phases|semaines|charge|niveau|progr|résumé|chiffres|état|tendance|passé|temps/i, 'M4 20V11M10 20V4M16 20v-6M22 20H2'],
  [/étapes|séance|batterie|tests?|maintenant|liste/i, 'M4 6l1.5 1.5L8 5M4 12l1.5 1.5L8 11M4 18l1.5 1.5L8 17M11 6h9M11 12h9M11 18h9'],
  [/sorte|activité|pratique|discipline|style/i, 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z'],
  [/note|consigne|bilan|carnet|journal|appris|ressenti|retenir|prochaine|garde/i, 'M4 20l4-1 10-10-3-3L5 16zM14 7l3 3'],
  [/regarder|surveiller|alerte|remarque/i, 'M12 3l10 18H2zM12 10v5M12 18v.5'],
  [/passages|essais|blocs?|voies?|projets?|longueurs?/i, 'M4 19l3-9 5-4 6 3 2 10z'],
  [/exercice|suspension|doigts|gainage|capacités|fiche|suivi/i, 'M4 9v6M7 6v12M17 6v12M20 9v6M7 12h10'],
  [/coach|personne|avec/i, 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 4-6 8-6s8 2 8 6'],
  [/effort|forme|énergie/i, 'M4 14a8 8 0 1 1 16 0M12 14l4-5'],
  [/modèle|donnée|sauvegarde/i, 'M4 6c0-2 16-2 16 0v12c0 2-16 2-16 0zM4 6c0 2 16 2 16 0M4 12c0 2 16 2 16 0']
];
const LIGNES = 'M5 7h14M5 12h14M5 17h9';

/** @param {string} titre */
export const signeDe = (titre) => SIGNES.find(([r]) => r.test(titre))?.[1] ?? LIGNES;
