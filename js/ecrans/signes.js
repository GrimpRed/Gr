// Le signe devant le titre d'une carte (Gᴿ 1.5.3, R31, toile page 31, V18) : un rond prune et un dessin, pour se
// retrouver sur une page qui a beaucoup de cartes. Le dessin vient des mots du titre ; sans mot connu, trois lignes.

/** @type {Array<[RegExp, string]>} */
const SIGNES = [
  // 1.7 : les titres des nouvelles pages, avant les mots plus larges
  [/régularité|périodes/i, 'M4 5h16v15H4zM4 10h16M9 3v4M15 3v4'], [/côte à côte/i, 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-5 4-7 8-7s8 2 8 7'], [/pyramide|inclinaisons|mon niveau/i, 'M4 19l3-9 5-4 6 3 2 10z'], [/causes|fausse/i, 'M12 3l10 18H2zM12 10v5M12 18v.500'],
  [/a changé/i, 'M3 17l6-6 4 4 8-9M15 6h6v6'], [/savoir plus/i, 'M12 6c-2-1.500-5-2-8-2v14c3 0 6 .5 8 2 2-1.500 5-2 8-2V4c-3 0-6 .5-8 2zM12 6v14'], [/à travailler|niveau en/i, 'M4 19l3-9 5-4 6 3 2 10z'], [/pour finir|premier but/i, 'M6 21V4h11l-2.500 4L17 12H6'],
  [/moments forts|mes étapes|grandes étapes|premières réussites/i, 'M12 3l2.700 5.800 6.300.800-4.600 4.400 1.200 6.300L12 17.200 6.400 20.300l1.200-6.300L3 9.600l6.300-.800z'], [/vers la suite/i, 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z'], [/mois par mois|mes tests/i, 'M4 20V11M10 20V4M16 20v-6M22 20H2'],
  [/prévu et fait|consigne/i, 'M4 20l4-1 10-10-3-3L5 16zM14 7l3 3'], [/effort de la|mon suivi|intensité/i, 'M4 9v6M7 6v12M17 6v12M20 9v6M7 12h10'], [/ensuite|programme/i, 'M4 6l1.500 1.500L8 5M4 12l1.500 1.500L8 11M4 18l1.500 1.500L8 17M11 6h9M11 12h9M11 18h9'], [/construire|familles|secteurs/i, 'M12 4l9 4.500-9 4.500-9-4.500zM3 12.500l9 4.500 9-4.500M3 16.500l9 4.500 9-4.500'], [/ma santé/i, 'M12 20C5 15 3 11.500 3 8.500A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 9 1.500c0 3-2 6.500-9 11.500z'], [/mon état/i, 'M20 14.500A8 8 0 1 1 9.500 4a6.500 6.500 0 0 0 10.500 10.500z'], [/surveiller/i, 'M12 3l10 18H2zM12 10v5M12 18v.500'], [/régler/i, 'M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4'],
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
