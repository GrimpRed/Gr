// Tous les textes de l'app, en un seul endroit (prêt pour d'autres langues).

export const T = {
  app: 'Gᴿ',
  // 1.5.1
  pasEnregistre: 'Pas enregistré : le téléphone a refusé d\'écrire. Fais de la place, puis note-le encore une fois.',
  nouvelleVersion: 'Nouvelle version prête : ferme l\'app et rouvre-la.',
  /** « 1 h 45 », « 45 min ». @param {number} m minutes */
  dureeTexte: (/** @type {number} */ m) => m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, '0')}` : ''}` : `${m} min`,
  /** « , à 50 % de réussite ». @param {number} t */
  /** Un feu vert, écrit (1.6). @param {import('./noyau/plan.js').Feu} f @param {string} [objectif] @param {string} [inclinaison] @returns {string} */
  feuEcrit: (f, objectif = '', inclinaison = '') => f.type === 'cote' ? T.cycle.feuCoteTexte(f.blocs, f.cote, f.discipline, f.lieu, f.taux, { inclinaison, assurage: f.assurage }) : f.type === 'objectif' ? T.cycle.feuObjectifTexte(objectif)
    : f.type === 'seances' ? T.cycle.feuSeances(f.n) : f.type === 'douleur' ? T.cycle.feuDouleur(f.zone ? T.seance.zones[/** @type {'doigts'} */ (f.zone)] ?? f.zone : T.cycle.feuPartout, f.max, f.semaines) : f.type === 'test' ? T.cycle.feuTest(f.test, String(f.cible).replace('.', ','), f.unite ?? '', f.sens === 'bas') : f.texte,
  auTaux: (/** @type {number} */ t) => t ? `, avec ${t} % de réussite à cette cote` : '',
  // 1.7.2 : quand le téléphone n'arrive pas à lire ou à écrire le carnet
  panne: {
    titre: 'Ton carnet ne répond pas', texte: 'Le téléphone n\'arrive pas à l\'ouvrir pour le moment. Rien n\'est effacé.',
    quoiFaire: 'Touche Réessayer. Si ça ne suffit pas, ferme complètement l\'app et rouvre-la, puis redémarre le téléphone et vérifie qu\'il lui reste de la place.', reessayer: 'Réessayer'
  },
  abimes: {
    titre: (/** @type {number} */ n) => n > 1 ? `${n} éléments ne se lisent plus` : 'Un élément ne se lit plus', sous: 'mis de côté, rien n\'est effacé',
    texte: 'Une petite partie de ton carnet est abîmée sur ce téléphone. L\'app l\'a mise de côté : rien n\'est effacé, et tout le reste est là.',
    quoiFaire: 'Ouvre ta dernière sauvegarde : ce qui manque revient, sans toucher au reste.', ouvrir: 'Ouvrir une sauvegarde…'
  },
  dejaEnCours: 'Une séance est déjà en cours : la voici.',
  enCours: {
    titre: 'Toujours en cours ?', a: (/** @type {string} */ h) => `à ${h}`,
    phrase: (/** @type {string} */ act, /** @type {string} */ quand, /** @type {string} */ d) => `Ta séance ${/^[aeiouyéèêh]/i.test(act) ? 'd\'' : 'de '}${act.toLowerCase()} a commencé ${quand}, il y a ${d}. Aucun essai n\'y est noté.`,
    oui: 'Oui, je continue', finieA: 'Non, elle est finie à', changer: (/** @type {string} */ h) => `Heure de fin : ${h}, changer`, plusTot: '5 minutes plus tôt', plusTard: '5 minutes plus tard',
    duree: (/** @type {string} */ d) => `Durée : ${d}`, terminer: 'Terminer et faire le bilan', aide: 'Tant que tu n\'as pas répondu, l\'app garde la séance ouverte et n\'invente pas d\'heure.'
  },
  enGros: {
    titre: 'En gros', aide: 'Tu n\'as pas noté bloc par bloc ? Compte par cote. Ça s\'ajoute à ce qui est déjà noté.', cote: 'cote', ok: 'réussis', essais: 'essayés', autre: 'Une autre cote', plusAutre: '+ Une autre cote',
    compte: 'Compte dans la pyramide, l\'intensité et le taux de réussite, pas dans les blocs différents de ton niveau : l\'app ne sait pas si ce sont des blocs différents.',
    moins: (/** @type {string} */ k, /** @type {string} */ c) => `Un de moins, ${k} en ${c}`, plus: (/** @type {string} */ k, /** @type {string} */ c) => `Un de plus, ${k} en ${c}`, changer: (/** @type {string} */ k, /** @type {string} */ c, /** @type {number} */ n) => `${n} ${k} en ${c}, changer`,
    unParUn: 'Noter bloc par bloc', unParUnAide: 'choisir chaque bloc, ou chaque voie'
  },
  decaler: {
    titre: 'Décaler la suite', sous: 'malade, en voyage, en vacances', aide: 'Les séances à venir reculent toutes ensemble. Celles déjà faites ne bougent pas.', combien: 'De combien ?', aPartir: 'À partir de', aujourdhui: 'Aujourd\'hui', lundi: (/** @type {string} */ d) => `Lundi ${d}`,
    deplacees: (/** @type {number} */ n) => n ? `${n} séance${n > 1 ? 's' : ''} déplacée${n > 1 ? 's' : ''}` : 'Aucune séance à déplacer', prochaine: 'Prochaine séance', fin: 'Fin du cycle', suivant: (/** @type {string} */ n, /** @type {string} */ a, /** @type {string} */ b) => `${n} recule aussi : du ${a} au ${b}.`,
    objectif: (/** @type {string} */ d, /** @type {number} */ n, /** @type {number} */ avant) => `Ton objectif du ${d} garde sa date : il reste ${n} semaine${n > 1 ? 's' : ''} après ce cycle, au lieu de ${avant}.`, objectifMordu: (/** @type {string} */ d) => `Attention : le cycle finira après ton objectif du ${d}. Sa date ne change pas toute seule.`,
    decaler: 'Décaler', fait: (/** @type {number} */ n) => `Décalé de ${n} semaine${n > 1 ? 's' : ''}.`, trace: (/** @type {number} */ n, /** @type {string} */ d) => `Décalé de ${n} semaine${n > 1 ? 's' : ''} à partir du ${d}`
  },
  bienvenue: {
    titre: 'Bienvenue dans Gᴿ',
    // A9 : la passkey reste dans le trousseau après « Tout effacer »
    efface: 'Tes données sont effacées.',
    passkeyARetirer: 'Ta passkey « Gᴿ » reste dans le trousseau du téléphone : retire-la dans Réglages › Mots de passe (cherche « Gᴿ »).',
    intro1: 'Ton carnet d\'athlète : tes séances, ton corps et ta progression restent ',
    intro2: 'sur ce téléphone, chiffrés',
    intro3: '. Pas de compte, pas de serveur.',
    prenom: 'Ton prénom (facultatif)',
    continuer: 'Continuer',
    passer: 'Passer', commencer: 'Commencer', suivant: 'Suivant', etapeN: (/** @type {number} */ n, /** @type {number} */ t) => `${n} / ${t}`,
    tonPrenom: 'Ton prénom', tuGrimpes: 'Tu grimpes surtout…', enBloc: 'En bloc', enVoie: 'En voie', lesDeux: 'Les deux', grimpeur: 'Grimpeur', },
  choix: {
    titre: "Ouvrir l'app",
    aide: "Ce qui protège tes données si quelqu'un prend ton téléphone. Modifiable plus tard dans les réglages.",
    faceid: ['Face ID + code (conseillé)', 'Face ID pour ouvrir ; le code si Face ID échoue. Le plus sûr et le plus rapide.'],
    faceidAbsent: "Ce téléphone ou ce navigateur ne permet pas Face ID ici. Choisis le code seul.",
    faceidRate: "Face ID n'a pas pu être activé : l'app s'ouvre avec le code. Tu pourras réessayer dans Réglages.",
    code: ['Code seul', '6 chiffres, à taper à chaque ouverture.'],
    sans: ['Sans code', 'Le plus simple, le moins protégé. Un avertissement suit.'],
    continuer: 'Continuer'
  },
  code: {
    titre: 'Ton code',
    choisir: 'Choisis 6 chiffres',
    aide: "Personne ne peut le retrouver pour toi : retiens-le bien.",
    confirmer: 'Les mêmes, encore une fois',
    differents: 'Ce ne sont pas les mêmes chiffres. Recommence.',
    actuel: 'Ton code actuel',
    nouveau: 'Ton nouveau code',
    faux: "Ce n'est pas le bon code.",
    change: 'Code changé.', mis: 'Code gardé : il sera demandé à la prochaine ouverture.',
    aussiFaceId: 'Face ID aussi ?', aussiFaceIdAide: 'Face ID ouvre l\'app d\'un regard ; ton code reste le secours.',
    pourFaceId: "Il sert à relier Face ID à tes données. Face ID te sera demandé ensuite.",
    faceIdImpossible: "Face ID n'a pas pu être activé sur ce téléphone. Vérifie qu'iOS est à jour (18 ou plus) et que le trousseau iCloud est activé.",
    faceIdActive: 'Face ID activé.',
    faceIdRetire: 'Face ID retiré : le code seul ouvre l\'app.',
    sansCodeOui: 'Retirer le code', garderCode: 'Garder mon code', pourSansCode: 'Pour vérifier que c\'est bien toi.', retire: 'Code retiré : l\'app s\'ouvre directement.', retirePasskey: 'Code retiré. Ta passkey « Gᴿ » ne sert plus : retire-la dans Réglages › Mots de passe.',
    sansCodeSuite: 'Tes données, ta clé de secours et tes sauvegardes ne changent pas. Tu pourras remettre un code quand tu veux.'
  },
  sans: {
    titre: 'Sans code',
    quoi: 'Ce que ça veut dire',
    texte1: 'Tes données restent chiffrées dans le téléphone, mais ',
    texte2: 'quiconque a ton téléphone déverrouillé peut tout lire',
    texte3: " dans l'app : séances, douleurs, notes.",
    mettreCode: 'Mettre un code',
    continuer: 'Continuer sans code'
  },
  verrou: {
    entreCode: 'Entre ton code',
    faceid: 'Ouvrir avec Face ID',
    code: 'Ton code',
    faux: 'Ce code ne convient pas.',
    // A8 : après 5 codes faux, l'attente s'allonge (30 s, 1, 2, 5, 15 min)
    attendre: (/** @type {number} */ s) => `Trop de codes faux. Réessaie dans ${s < 60 ? `${s} s` : `${Math.ceil(s / 60)} min`}.`,
    faceidEchec: 'Face ID n\'a pas ouvert l\'app. Utilise ton code.'
  },
  attente: 'Un instant…',
  onglets: { titre: 'Onglets', plan: 'Plan', carnet: 'Carnet', data: 'Data', outils: 'Outils', commencer: 'Commencer une séance', reprendre: (/** @type {string} */ d) => `Reprendre la séance en cours (${d})` },
  jour: {
    titre: 'Mon jour', facultatif: 'facultatif', titreDu: (/** @type {string} */ d) => `Mon jour · ${d}`,
    nuit: 'Nuit', forme: 'Forme', douleur: 'Douleur', aucune: 'aucune', pasNotee: 'pas notée',
    noterNuit: 'Noter la nuit', noterForme: 'Noter la forme', plus: 'Douleur et autres notes du jour', plusTitre: 'Mon jour', choisirOptions: 'Choisir ce que je suis',
    nuitNotee: (/** @type {number} */ q, /** @type {number} */ hrs) => `Nuit ${q} sur 5${hrs ? `, ${String(hrs).replace('.', ',')} h` : ''}`,
    douleursActuelles: (/** @type {number} */ n) => `${n} douleur${n > 1 ? 's' : ''} en cours ; toucher pour en noter une`,
    formes: { '1': 'Très fatigué', '2': 'Fatigué', '3': 'Normal', '4': 'En forme', '5': 'Très en forme' },
    formeAide: 'Une fois par jour. Elle est reprise au départ d\'une séance et dans le bilan.',
    qualite: 'Qualité de la nuit', qualites: ['Très mauvaise', 'Mauvaise', 'Moyenne', 'Bonne', 'Très bonne'], qualitesCourt: ['très mauv.', 'mauvaise', 'moyenne', 'bonne', 'très bonne'],
    heures: 'Heures de sommeil', heuresFacultatif: 'Heures de sommeil (facultatif)', heuresFausses: 'Un nombre d\'heures entre 0 et 24, par exemple 7,5.',
    signes: (/** @type {number} */ n, /** @type {number} */ f, /** @type {number} */ d) => [n ? `nuit ${n} sur 5` : '', f ? `forme ${f} sur 5` : '', d ? `${d} douleur${d > 1 ? 's' : ''}` : ''].filter(Boolean).join(', '),
    encoreMal: (/** @type {string} */ z) => `Encore mal ${z.startsWith('é') || z.startsWith('a') ? 'à l\'' : z.endsWith('s') ? 'aux ' : 'au '}${z} ?`,
    encoreMalAide: (/** @type {string} */ z, /** @type {number} */ n) => `${z}, notée ${n}/10. Une douleur reste « en cours » jusqu'à ce que tu dises qu'elle est passée, ou 14 jours.`,
    cestPasse: 'Non, c\'est passé', ouiCombien: 'Oui, combien aujourd\'hui ? (0 à 10)',
    optionsTitre: 'Mon jour : ce que je suis', optionsAide: 'Nuit, forme et douleur sont toujours là. Ajoute seulement ce que tu veux vraiment noter.',
    opts: { fc: ['FC au repos', 'au réveil, en battements par minute'], poids: ['Poids', 'en kg'], motivation: ['Motivation', 'de 1 à 5'], stress: ['Stress', 'de 1 à 5'], cycle: ['Cycle menstruel', 'les jours de règles ; le jour du cycle s\'en déduit'] },
    reglesAujourdhui: 'Règles', noterOption: (/** @type {string} */ n) => `Noter : ${n}`, valeurFausse: (/** @type {number} */ a, /** @type {number} */ b) => `Un nombre entre ${a} et ${b}.`, },
  filtres: { voir: 'Voir', plus: 'Plus', autres: 'Autres filtres', seulement: 'Tu vois seulement', caches: (/** @type {number} */ n) => `${n} caché${n > 1 ? 's' : ''}`, toutVoir: 'Tout voir' },
  plan: {
    brouillon: 'Tu construisais un cycle', brouillonModifie: 'Tu modifiais un cycle', brouillonAide: (/** @type {string} */ n, /** @type {number} */ k, /** @type {string} */ e) => `${n} · étape ${k} sur 7, ${e}. Gardé, mais pas encore dans ton plan.`, jeter: 'Jeter', brouillonJete: 'Brouillon jeté.', ficheEtReglages: 'Fiche et réglages',
    titre: 'Plan', aujourdhui: (/** @type {string} */ d) => `Aujourd'hui · ${d}`,
    aRegler: (/** @type {number} */ n) => `${n} à régler`, noteeLe: (/** @type {string} */ j, /** @type {number} */ n) => `notée ${j}, ${n}/10`,
    bilanACompleter: (/** @type {string} */ a, /** @type {string} */ j) => `Bilan à compléter · ${a} de ${j}`, arreteeSeule: 'arrêtée d\'office (3 h sans rien noter)', arreteeFalaise: 'arrêtée d\'office (6 h sans rien noter)',
    enCoursDepuis: (/** @type {string} */ a, /** @type {string} */ d) => `${a} en cours · ${d}`, reprendre: 'Reprendre ›',
    faitAujourdhui: (/** @type {string} */ a, /** @type {string} */ d) => `✓ ${a} · ${d}`,
    rienPrevu: 'Rien de prévu aujourd\'hui', rienPrevuAide: 'Pour une séance libre, touche ▶ en bas. Pour prévoir, touche + en haut.',
    prochaine: (/** @type {string} */ j, /** @type {string} */ t) => `Prochaine : ${j} · ${t}`,
    pourCommencer: 'Pour commencer', ajouterSalle: 'Ajouter ma salle', ajouterSalleAide: 'son échelle de cotes, ses secteurs, ses blocs',
    premiereSeance: 'Première séance', premiereSeanceAide: 'touche ▶ en bas de l\'écran',
    construire: 'Construire', unCycle: 'Un cycle', unCycleAide: 'l\'assistant en 7 étapes', monProgramme: 'Mon programme', monProgrammeAide: 'de ma vision jusqu\'au prochain cycle', nParties: (/** @type {number} */ n) => `${n} partie${n > 1 ? 's' : ''}`, construireCycle: 'Construire un cycle', construireCycleAide: 'tes semaines, seul ou avec le programme d\'un coach',
    cetteSemaine: 'Cette semaine',
    faitesSur: (/** @type {number} */ f, /** @type {number} */ n) => `${f} / ${n} faite${n > 1 ? 's' : ''}`,
    effort: (/** @type {number} */ e) => `effort ${e}`, fait: 'fait', aCompleter: 'bilan', enCours: 'en cours', prevu: 'prévu', sautee: 'sautée', passee: 'pas faite', faiteMot: 'faite',
    resteVide: 'Plus rien de prévu d\'ici dimanche.', nFaites: (/** @type {number} */ n, /** @type {string} */ d) => `✓ ${n} séance${n > 1 ? 's' : ''} faite${n > 1 ? 's' : ''} · ${d}`,
    nManquees: (/** @type {number} */ n) => `${n} prévue${n > 1 ? 's' : ''} pas faite${n > 1 ? 's' : ''}`,
    aujourdhuiCourt: 'aujourd\'hui', vues: 'Vues du plan', semaine: 'Semaine', mois: 'Mois', cycle: 'Cycle', calendrier: 'Calendrier', cycles: 'Cycles', ajouter: 'Ajouter au plan',
    nFaitesCourt: (/** @type {number} */ n) => `${n} faite${n > 1 ? 's' : ''}`, nPrevues: (/** @type {number} */ n) => `${n} prévue${n > 1 ? 's' : ''}`, conseille: 'jour conseillé', semainesAvant: '5 semaines avant', semainesApres: '5 semaines après', construireCelui: 'Construire ce cycle', surN: (/** @type {number} */ k, /** @type {number} */ n) => `${k} sur ${n}`,
    // 1.6 (Q471, Q472) : un calendrier qui se déplie, et la saison en haut de Cycles
    voirN: (/** @type {number} */ n) => `Voir ${n} semaines`, uneSemaine: 'Une seule semaine', semaineAvant: 'Semaine d\'avant', semaineApres: 'Semaine d\'après', aujourdhuiJour: (/** @type {string} */ j) => `Aujourd'hui, ${j}`, ensuite: 'Ensuite', prevoirJour: '+ Prévoir ce jour-là', jourConseille: 'En pointillés', jourConseilleAide: 'les jours conseillés, avec un jour de repos à côté. Tu peux choisir n\'importe quel autre jour.', nouveauJour: 'Touche le nouveau jour', legende: 'Point plein : fait · cercle : prévu · gris : pas fait. Appui long sur un jour prévu : déplacer.',
    saisonDe: (/** @type {string} */ n) => `Saison ${n}`, finiMot: 'Fini ✓', enCoursMot: 'En cours', aCreer: 'À créer', aVenirMot: 'À venir', but: (/** @type {string} */ b) => `But : ${b}`, nBilans: (/** @type {number} */ n) => `${n} bilan${n > 1 ? 's' : ''}`, saisonVide: 'Aucun cycle dans cette saison.', surSemaines: (/** @type {number} */ k, /** @type {number} */ n, /** @type {string} */ p) => `S${k} sur ${n}${p ? ` · ${p}` : ''}`,
    source: { moi: 'mon plan', coach: (/** @type {string} */ n) => `plan de ${n}`, coachLong: (/** @type {string} */ n) => `plan de ${n} (coach)` },
    sansNomCoach: 'mon coach', sert: 'Sert :', dureeMot: 'durée', partiesMot: (/** @type {number} */ n) => n > 1 ? 'parties' : 'partie', etapesMot: (/** @type {number} */ n) => n > 1 ? 'étapes' : 'étape', finPrevue: 'fin prévue', semaineSur: (/** @type {number} */ k, /** @type {number} */ n) => `Semaine ${k} sur ${n}`, 
    commencer: 'Commencer', deplacer: 'Déplacer', modifier: 'Modifier', sauter: 'Sauter', planB: 'Plan B',
    environ: (/** @type {number} */ m) => m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, '0')}` : ''}` : `${m} min`, semaineDe: (/** @type {number} */ k, /** @type {number} */ n) => `S${k} de ${n}`,
    feuxVerts: (/** @type {string} */ x) => `feux verts ${x}`,
    autreAujourdhui: (/** @type {string} */ t) => `Aussi aujourd'hui : ${t}`,
    alertes: {
      colles: (/** @type {string} */ j) => `Deux jours de grimpe collés (${j})`, jour: (/** @type {string} */ j, /** @type {number} */ n) => `${n} séances le même jour (${j})`,
      semaine: (/** @type {string} */ j, /** @type {number} */ n) => `${n} séances la semaine du ${j}`, decharge: 'Plus de 6 semaines sans décharge',
      aide: 'Un conseil sur l\'ensemble de tes plans, jamais un blocage : c\'est toi qui décides.'
    },
    // vue Mois
    aujourdhuiBtn: 'Aujourd\'hui', 
    deplacerQ: 'Déplacer la séance ?', laquelle: 'Laquelle déplacer ?', deplacerVers: (/** @type {string} */ t, /** @type {string} */ j) => `${t} → ${j}`, deplacerBtn: 'Déplacer',
    jourVide: 'Rien ce jour-là.', ajouterCeJour: '+ Ajouter une séance ce jour', ajouterPasse: '+ Séance passée ce jour', unInstant: 'Un instant…',
    // vue Cycle
    aucunCycle: 'Aucun cycle pour l\'instant', aucunCycleAide: 'Un cycle, ce sont quelques semaines d\'entraînement : les tiennes, ou le programme d\'un coach.',
    cycleEnCours: 'Cycle en cours', cycleAVenir: 'Cycle à venir', cycleFini: 'Cycle fini', semaineParSemaine: 'Semaine par semaine', semaineAria: (/** @type {number} */ k, /** @type {string} */ ph, /** @type {number} */ f, /** @type {number} */ n) => `Semaine ${k}${ph ? `, ${ph}` : ''} : ${n ? `${f} séance${f > 1 ? 's' : ''} faite${f > 1 ? 's' : ''} sur ${n}` : 'rien de prévu'}`, rienCetteSemaine: 'Rien de prévu cette semaine-là.',
    seances: 'séances', feux: 'feux verts', effortMoyen: 'effort moyen', 
    autresCycles: 'Autres cycles', du: (/** @type {string} */ a, /** @type {string} */ b) => `${a} → ${b}`, nSemaines: (/** @type {number} */ n) => `${n} semaine${n > 1 ? 's' : ''}`,
    objectifAConfirmer: (/** @type {string} */ t) => `Objectif atteint ? ${t}`, objectifAConfirmerAide: 'tous ses critères sont remplis : à toi de confirmer',
    aConstruire: (/** @type {string} */ n) => `Cycle à construire : ${n}`, aConstruireAide: (/** @type {string} */ d) => `commence ${d} · jours et séances à choisir`
  },
  ajouterPlan: {
    titre: 'Ajouter au plan',
    cycle: 'Construire un cycle', cycleAide: 'l\'assistant en 7 étapes, libres · de zéro ou du cycle précédent',
    coach: 'Programme d\'un coach', coachAide: 'sur papier, PDF ou de vive voix : l\'assistant avec sa source et son texte',
    fichier: 'Ouvrir un fichier reçu', fichierAide: 'un programme ou un modèle envoyé par fichier',
    modele: 'Partir d\'un modèle', modeleAide: 'les tiens et ceux de l\'app',
    seule: 'Une séance seule', seuleAide: 'un jour, une activité, des étapes · source au choix',
    tests: 'Une journée tests', testsAide: 'ta batterie, guidée test par test',
    recu: (/** @type {string} */ n) => `Modèle reçu : ${n}`, pasProgramme: 'Ce fichier n\'est pas un programme Gᴿ.'
  },
  cycle: {
    titre: 'Construire un cycle', titreModifier: 'Modifier le cycle', titreRemplir: 'Remplir le cycle',
    // 1.0 (Q311) : un cycle « à construire » se remplit à partir de l'un des 4 départs, en gardant ses dates, sa phase et ses objectifs
    remplirGarde: (/** @type {string} */ d, /** @type {number} */ n, /** @type {string} */ ph) => `Gardés : ${d}, ${n} semaine${n > 1 ? 's' : ''}${ph ? `, ${ph}` : ''} et les objectifs visés. Le départ choisi apporte les jours et les séances.`, duCoach: (/** @type {string} */ n) => `programme de ${n}`,
    etapes: ['Départ', 'Objectif', 'Jours', 'Phases', 'Séances', 'Feux verts', 'Récap.'], etapeN: (/** @type {number} */ n, /** @type {string} */ t) => `Étape ${n} : ${t}`,
    passer: 'Passer', suivant: 'Suivant ›', precedent: '‹ Précédent', pourquoi: 'Pourquoi ?', creer: 'Créer le cycle', enregistrer: 'Enregistrer le cycle', annuler: 'Annuler',
    abandonner: 'Quitter l\'assistant ?', quitterAide: 'Ton cycle n\'est pas encore enregistré. Gardé, il t\'attend en haut de Plan.', garderBrouillon: 'Garder pour plus tard', brouillonTitre: 'Tu avais commencé', brouillonAide: (/** @type {string} */ d) => `Un travail commencé ${d} n'est pas enregistré.`, recommencer: 'Repartir', reprendre: 'Reprendre', lundiRetenu: (/** @type {string} */ d) => `Commence le lundi ${d}.`,
    rouvrir: 'Rouvrir le cycle', rouvrirAide: (/** @type {string} */ d) => `terminé le ${d} · ses séances à venir reviennent`, rouvert: (/** @type {number} */ n) => n > 0 ? `Cycle rouvert : ${n} séance${n > 1 ? 's reviennent' : ' revient'}.` : 'Cycle rouvert.', abandonnerAide: 'Rien n\'est enregistré tant que tu n\'as pas touché « Créer le cycle ».', abandonnerOui: 'Jeter', continuer: 'Continuer',
    // 1 Départ
    departs: { zero: ['De zéro', 'tous les choix à faire'], modele: ['D\'un modèle', 'les tiens et ceux de l\'app'], precedent: ['Du cycle précédent', 'mêmes jours et séances, à la suite'], coach: ['Programme d\'un coach', 'la source est notée, tout reste libre'] },
    pasDePrecedent: 'Pas encore de cycle : commence de zéro ou d\'un modèle.', 
    coach: 'Coach', choisirCoach: 'Choisir le coach', nouveauCoach: '+ Nouveau coach', nomCoach: 'Nom du coach', coachAucun: 'à choisir', ajouterCoach: 'Ajouter',
    nom: 'Nom du cycle', nomAide: 'ex. Force et dévers', debut: 'Début (un lundi)', duree: 'Durée', semaines: (/** @type {number} */ n) => `${n} semaine${n > 1 ? 's' : ''}`,
    texteCoach: 'Son texte, tel quel', texteCoachAide: 'Il reste visible dans la fiche du cycle. Les étapes suivantes servent à le découper en séances, si tu veux.',
    pourquoiDepart: 'Garder la source permet plus tard de comparer ce qui a été prescrit et fait, coach par coach, sans verdict.',
    lesModeles: 'Les modèles', mesModeles: 'Mes modèles', 
    // 2 Objectif
    objectif: 'Objectif du cycle', objectifAide: 'ex. Passer 3 blocs en 6C en dévers', filRouge: 'Fil rouge', filRougeAide: 'un thème travaillé tout le cycle, ex. lecture des dévers',
    pourquoiObjectif: 'Un cycle sert un ou plusieurs objectifs de Cap : on voit alors, dans la fiche de chaque objectif, ce qui y travaille. Le texte libre reste pour le dire avec tes mots.',
    // 3 Jours
    joursAide: 'Touche une activité pour l\'ajouter à ce jour (jusqu\'à 4).', parSemaine: (/** @type {number} */ n) => `${n} séance${n > 1 ? 's' : ''} par semaine`,
    pourquoiJours: 'Les jours se répètent chaque semaine du cycle. Une séance se déplace ensuite d\'un jour à l\'autre sans rien casser.',
    // 4 Phases
    phasesAide: 'Choisis une phase, puis touche les semaines (pinceau).', phasesDefaut: 'Remettre les phases conseillées',
    phases: { decharge: 'Décharge', respiration: 'Respiration', base: 'Base', construction: 'Construction', realisation: 'Réalisation' },
    phasesCourt: { decharge: 'Déch.', respiration: 'Resp.', base: 'Base', construction: 'Constr.', realisation: 'Réal.' },
    pourquoiPhases: 'Base : du volume sous ton niveau. Construction : l\'intensité monte. Réalisation : peu d\'essais, de qualité. Décharge : on récupère. Respiration : au plaisir.',
    // 5 Séances
    seancesAide: 'Toucher une séance : changer son titre, ses étapes, une consigne libre.', conseil: (/** @type {string} */ p, /** @type {string} */ r) => `Conseillé en ${p.toLowerCase()} : ${r}.`,
    sansJour: 'Choisis d\'abord des jours (étape 3).', nEtapes: (/** @type {number} */ n) => `${n} étape${n > 1 ? 's' : ''}`, planBCourt: 'plan B',
    pourquoiSeances: 'Trois réglages font monter la charge : le nombre d\'essais, le volume, la difficulté. Les repères ne sont que des repères : c\'est toi qui décides.',
    seanceDe: (/** @type {string} */ j, /** @type {string} */ a) => `${j} · ${a}`, titreSeance: 'Titre', consigne: 'Consigne', etapesUneParLigne: 'Étapes (une par ligne)', planB: 'Plan B (sans partenaire…)', dureeMin: 'Durée prévue (min)',
    pourToute: (/** @type {string} */ p) => p ? `Toute la phase ${p}` : 'Toutes les semaines sans phase', pourCetteSemaine: (/** @type {number} */ k) => `S${k} seulement`, pourCetteSemaineAide: 'les autres ne changent pas',
    // 6 Feux verts
    feuTexte: '+ Un critère libre', feuCoteTexte: (/** @type {number} */ n, /** @type {string} */ c, /** @type {string} */ d, /** @type {string} */ l = 'salle', /** @type {number} */ taux = 0, /** @type {{inclinaison?: string, assurage?: string}} */ plus = {}) => `${n} ${d === 'voie' ? 'voie' : 'bloc'}${n > 1 ? 's' : ''} différent${d === 'voie' ? 'e' : ''}${n > 1 ? 's' : ''} en ${c} ou plus${plus.inclinaison ? `, en ${plus.inclinaison}` : ''}${l === 'falaise' ? ', en falaise' : plus.assurage === 'tete' ? ', en tête' : ''}${taux ? `, avec ${taux} % de réussite à cette cote` : ''}`,
    // 1.6 : les nouveaux feux
    feuSeances: (/** @type {number} */ n) => `${n} séance${n > 1 ? 's' : ''} du cycle faite${n > 1 ? 's' : ''}`, feuDouleur: (/** @type {string} */ z, /** @type {number} */ m, /** @type {number} */ s) => `${z} : douleur de ${m} au plus, ${s > 1 ? `les ${s} dernières semaines` : 'la dernière semaine'}`, feuTest: (/** @type {string} */ t, /** @type {string} */ v, /** @type {string} */ u, /** @type {boolean} */ bas) => `${t} ${bas ? '≤' : '≥'} ${v}${u ? ` ${u}` : ''}`, feuPartout: 'Partout',
    critere: 'Critère', retirer: 'Retirer', aucunFeu: 'Aucun feu vert : facultatif.', discipline: 'Discipline', cote: 'Cote (échelle commune)', combien: 'Combien de différents',
    pourquoiFeux: 'Sans feu vert, on change de cycle à la date. Avec, on sait si l\'on est prêt, sans se fier à l\'impression du jour.',
    // 7 Récap
    recapAide: 'Rien n\'est enregistré avant « Créer le cycle ». Tout se modifie ensuite dans la fiche du cycle.',
    recapSeances: (/** @type {number} */ n) => `${n} séance${n > 1 ? 's' : ''} prévue${n > 1 ? 's' : ''}`, alertesTitre: 'À regarder (jamais bloquant)', aucuneAlerte: 'Rien à signaler.',
    aussiModele: 'Garder aussi comme modèle', cree: 'Cycle créé.', modifie: 'Cycle modifié : les séances à venir suivent, celles déjà faites ne bougent pas.',
    seChevauche: (/** @type {string} */ n) => `Se superpose à « ${n} » : les deux plans vivent ensemble.`,
    sansNom: 'Cycle sans nom',
    // fiche du cycle
    fiche: 'Fiche du cycle', etapeX: (/** @type {number} */ n) => `étape ${n}`, sonTexte: 'Son texte, tel quel', joursLigne: (/** @type {string} */ t) => t || 'aucun jour choisi',
    seancesLigne: (/** @type {number} */ p, /** @type {number} */ t, /** @type {number} */ f) => `${p} par semaine · ${t} en tout · ${f} faite${f > 1 ? 's' : ''}`, feuxLigne: (/** @type {number} */ n, /** @type {number} */ v) => n ? `${n} critère${n > 1 ? 's' : ''} · ${v} vert${v > 1 ? 's' : ''}` : 'aucun',
    commeModele: 'Enregistrer comme modèle', partager: 'Partager en fichier', partagerAide: 'un modèle en clair (sans dates, sans santé), pour un autre athlète',
    terminer: 'Faire le point et choisir la suite', terminerAide: 'continuer, prolonger, terminer ou faire une pause',
    supprimer: 'Supprimer le cycle', supprimerAide: 'Le cycle et ses séances à venir disparaissent. Les séances faites restent dans ton Carnet.', supprimerOui: 'Supprimer', supprime: 'Cycle supprimé.',
    modeleEnregistre: 'Modèle enregistré.', nomModele: 'Nom du modèle', aucunObjectif: 'pas d\'objectif écrit', aucunFil: 'pas de fil rouge',
    // 0.3 : liens avec Cap, cycle à construire, bilan de fin de cycle
    objectifsCap: 'Objectifs de Cap', objectifsCapAide: 'Coche ceux que ce cycle sert (facultatif, plusieurs possibles).', aucunObjectifCap: 'Aucun objectif dans Cap pour l\'instant : ils se fixent dans Data › Cap.',
    feuObjectifAide: 'Le feu passe au vert quand tu as confirmé cet objectif atteint dans Cap.', feuObjectifTexte: (/** @type {string} */ t) => `Objectif atteint : ${t || 'objectif retiré'}`,
    aConstruire: 'Cycle à construire', aConstruireAide: 'Posé par « Construire la saison » : ses dates et sa phase sont là, ses jours et ses séances restent à choisir.', remplir: 'Remplir avec l\'assistant',
    bilanCycle: 'Bilan du cycle', ecrireBilan: 'Écrire le bilan', bilanVide: 'Pas encore de bilan écrit.', plusTard: 'Plus tard',
    bilanAide: 'Ce qui a marché, ce qui a coincé, ce que tu changes pour la suite…', bilanQuestions: 'Ce qui a marché ? Ce qui a coincé ? Ce que tu gardes ou changes pour le cycle suivant ?',
    bilanResume: (/** @type {number} */ f, /** @type {number} */ t, /** @type {number} */ v, /** @type {number} */ n) => `${f} séance${f > 1 ? 's' : ''} faite${f > 1 ? 's' : ''} sur ${t} prévue${t > 1 ? 's' : ''}${n ? ` · feux verts ${v} / ${n}` : ''}`,
    // modèles
    modeles: 'Modèles', modelesAide: 'Un modèle garde les semaines, phases, jours, séances et feux verts, sans dates.', utiliser: 'Utiliser', supprimerModele: 'Supprimer ce modèle', recuDe: (/** @type {string} */ a) => a ? `reçu de ${a}` : 'reçu par fichier', deLApp: 'de l\'app'
  },
  prevue: {
    moment: 'À quel moment', momentAide: 'facultatif', moments: { matin: 'Matin', apresmidi: 'Après-midi', soir: 'Soir' },
    titre: 'Séance prévue', nouvelle: 'Une séance seule', modifierTitre: 'Modifier la séance prévue',
    jour: 'Jour', activite: 'Activité', source: 'Source', moi: 'Moi', titreChamp: 'Titre (facultatif)', salle: 'Lieu (facultatif)', aucuneSalle: 'aucun',
    repeter: 'Répéter', repeterN: (/** @type {number} */ n) => n > 1 ? `${n} semaines` : 'une fois',
    consigne: 'Consigne', etapes: 'Étapes', sansEtape: 'Pas d\'étape : une séance libre.', planB: 'Plan B', cycle: 'Cycle', semaineDuCycle: (/** @type {string} */ n, /** @type {number} */ k, /** @type {number} */ t, /** @type {string} */ p) => `${n} · S${k}/${t}${p ? ' · ' + p.toLowerCase() : ''}`,
    creer: 'Prévoir', cree: 'Séance prévue.', creees: (/** @type {number} */ n) => `${n} séances prévues.`,
    options: 'Options de la séance prévue', deplacer: 'Déplacer à un autre jour', deplacerAide: 'seule cette séance bouge', deplacee: 'Séance déplacée.',
    copier: 'Copier vers une autre date', copierAide: 'une nouvelle séance prévue, la même', copierBtn: 'Copier', copiee: 'Séance copiée.',
    sauter: 'Sauter cette séance', raisonAide: 'Pourquoi ? (facultatif, ça aide à comprendre plus tard)', raisons: ['Fatigue', 'Douleur', 'Temps', 'Pas de partenaire', 'Autre'], sansRaison: 'Sans raison',
    sauteeOk: 'Séance sautée.', plusSautee: 'Ne plus la marquer sautée', sauteeCar: (/** @type {string} */ r) => r ? `Sautée : ${r.toLowerCase()}` : 'Sautée',
    supprimer: 'Supprimer', supprimee: 'Séance prévue supprimée.', faite: 'Faite', voirSeance: 'Voir la séance faite',
    effortVise: (/** @type {number} */ n) => `effort visé ${n}`,
    commencer: '▶ Commencer', commencerAutreJour: 'Commencer maintenant', pasFaite: 'Jour passé : pas faite.', aujourdhui: 'C\'est aujourd\'hui.',
    dureeHabituelle: (/** @type {string} */ d) => `durée habituelle ${d}`
  },
  minuteur: {
    titre: 'Minuteur', modes: { chrono: 'Chrono', minuteur: 'Minuteur', intervalles: 'Intervalles' },
    annuler: 'Annuler', demarrer: 'Démarrer', pause: 'Pause', reprendre: 'Reprendre', tour: 'Tour', fini: 'Fini',
    travail: 'Travail', pauseLib: 'Pause', series: 'Séries', son: 'Son à la fin', sons: { bip: 'Bip court', aucun: 'Aucun' },
    enregistrerComme: (/** @type {string} */ n) => `Enregistrer comme « ${n} »`, nomMinuteur: 'Nom du minuteur', garder: 'Garder ce minuteur', enregistre: 'Minuteur enregistré.',
    mesMinuteurs: 'Mes minuteurs', aucun: 'Enregistre un réglage pour le relancer d\'un toucher.', lancer: (/** @type {string} */ n) => `Lancer ${n}`, retirer: (/** @type {string} */ n) => `Retirer ${n}`,
    duree: 'Durée', autre: 'Autre…', 
    repos: 'Repos entre les passages', reposAuto: 'Repos automatique', enCours: (/** @type {string} */ t) => `Minuteur ${t}`,
    aide: 'Le minuteur continue si tu reviens à la séance : ⏲ montre le temps qui reste.',
    // 1.5.1 : en marche, plein écran
    arreter: 'Arrêter', remettre: 'Remettre à 0', recommencer: 'Recommencer', enregistrerSous: 'Enregistrer sous un nom', lancerRepos: 'Lancer le repos maintenant', seance: 'séance', chronoAide: 'une lumière par seconde, un tour par minute', cestFini: 'c\'est fini',
    ensuite: (/** @type {number} */ k, /** @type {number} */ n, /** @type {string} */ x) => `série ${k} sur ${n} · ensuite ${x}`, dePause: (/** @type {string} */ d) => `${d} de pause`, deTravail: (/** @type {string} */ d) => `${d} de travail`, seriesFaites: (/** @type {number} */ n) => `${n} série${n > 1 ? 's' : ''} faite${n > 1 ? 's' : ''}`, sur: (/** @type {string} */ d) => `sur ${d}`
  },
  carnet: {
    titre: 'Carnet', pages: { journal: 'Journal', bilans: 'Bilans' }, pagesTitre: 'Pages du Carnet', noter: 'Mon jour +', rienCeJour: 'Rien de noté ce jour-là.', ajouterPassee: '+ Ajouter une séance passée', ajouterCeJour: '+ Ajouter ce jour-là', cetteSemaine: 'Cette semaine',
    resume: (/** @type {number} */ n, /** @type {string} */ d) => `${n} séance${n > 1 ? 's' : ''} · ${d}`,
    semainePrecedente: 'Semaine précédente', semaineSuivante: 'Semaine suivante', 
    filtrer: 'Filtrer le carnet', tout: 'Tout', seances: 'Séances', corps: 'Corps', tests: 'Tests', vie: 'Vie', nValeurs: (/** @type {number} */ n) => `${n} valeur${n > 1 ? 's' : ''}`, episode: (/** @type {string} */ t, /** @type {string} */ e) => `${t} · ${e}`, momentsForts: 'Moments forts', momentFort: 'moment fort',
    aujourdhui: 'aujourd\'hui', monJourDe: (/** @type {string} */ d) => `Mon jour du ${d}`, rien: 'rien de noté',
    enCours: 'en cours', essais: (/** @type {number} */ n, /** @type {number} */ ok) => `${n} essai${n > 1 ? 's' : ''} · ${ok} ✓`, meilleure: (/** @type {string} */ c) => `meilleure ${c}`, effort: (/** @type {number} */ e) => `effort ${e}`,
    bilanACompleter: 'bilan à compléter',
    douleur: (/** @type {string} */ z, /** @type {number} */ n) => `Douleur · ${z} ${n}/10`, horsSeance: 'notée hors séance', encoreMal: 'encore là', passee: 'passée',
    ajouter: 'Ajouter au carnet', seancePassee: 'Séance passée', seancePasseeAide: 'une séance faite sans l\'app',
    unJour: 'Nuit ou forme d\'un autre jour', unJourAide: 'Mon jour, noté après coup', quelJour: 'Quel jour ?', ouvrirJour: 'Ouvrir ce jour',
    episodeAide: 'début, zone, avis d\'un professionnel', ajouterAide: 'Une entrée peut se relier à un objectif, une qualité ou un exercice, et se marquer ★.',
    videTitre: 'Rien cette semaine', vide: 'Ce que tu fais et vis s\'écrit ici, jour par jour.', videEtoiles: 'L\'app repère tes moments forts, et tu marques ★ les tiens (⋯ d\'une séance ou d\'une entrée).'
  },
  cap: {
    titre: 'Cap', vues: 'Vues de Cap', objectifs: 'Objectifs', saisonVue: 'Saison',
    nouvelTitre: 'Nouvel objectif', modifierTitre: 'Modifier l\'objectif', 
    sortes: { resultat: ['Résultat', 'cote, croix, classement'], performance: ['Performance', 'un test chiffré'], processus: ['Processus', 'une régularité'], apprentissage: ['Apprentissage', 'un savoir-faire'] },
    sorteCourt: { resultat: 'résultat', performance: 'perf.', processus: 'processus', apprentissage: 'apprentissage' },
    horizons: { vision: 'Un jour', annees: 'Dans quelques années', saison: 'Cette saison', cycle: 'Ce cycle', semaine: 'Cette semaine' },
    // 1.6 (Q474) : quatre groupes, chacun avec sa durée, à régler
    annees: (/** @type {number} */ de, /** @type {number} */ a) => `Dans ${de} à ${a} ans`, jusquA: (/** @type {string} */ d) => `jusqu'au ${d}`, jusquEn: (/** @type {number} */ a) => `jusqu'en ${a}`, 
    dureesAide: 'Un objectif se range tout seul, d\'après sa date. Change jusqu\'où va chaque groupe ; tes objectifs ne changent pas.', dureeDe: (/** @type {string} */ g) => `Durée de « ${g} »`, nMois: (/** @type {number} */ n) => `${n} mois`, finSaison: 'fin de la saison', nAns: (/** @type {number} */ n) => `${n} an${n > 1 ? 's' : ''}`, deEntete: 'DE', aEntete: 'À',
    horizonsCourt: { vision: 'un jour', annees: 'quelques années', saison: 'saison', cycle: 'cycle', semaine: 'semaine' },
    etats: { nonevalue: 'sans critère', avenir: 'à venir', encours: 'en cours', aconfirmer: 'atteint ?', atteint: 'atteint', nonatteint: 'non atteint', abandonne: 'abandonné' },
    // carte
    videTitre: 'Où vas-tu ?', vide: 'Fixe ta vision (sur des années) puis les objectifs qui y mènent : une saison, un cycle, une habitude, un savoir-faire.', premier: 'Fixer un premier objectif',
    aideCarte: 'Toucher un objectif ouvre sa fiche ; appui long pour le relier à un autre.', aucunVivant: 'Aucun objectif en cours : touche + pour en fixer un.',
    passes: 'Objectifs passés',
    sert: 'sert', servi: (/** @type {number} */ n) => `${n} lien${n > 1 ? 's' : ''}`, sansDate: 'sans date',
    // liste
    groupes: { aconfirmer: 'Atteints ? À confirmer', encours: 'En cours', avenir: 'À venir', nonevalue: 'Sans critère', atteint: 'Atteints', nonatteint: 'Non atteints', abandonne: 'Abandonnés' },
    // 1.0 (Q307) : l'app ne marque jamais un objectif atteint seule
    objectifAtteintQ: 'Objectif atteint ?',
    aConfirmerAide: 'Tous ses critères sont remplis. Gᴿ ne le marque pas atteint sans toi.', confirmer: 'Confirmer', voir: 'Voir',
    confirmerAtteint: 'Atteint ? Confirmer', confirmerAide: 'Tous les critères sont remplis : confirme-le, et il restera atteint, même si les chiffres bougent ensuite.', atteint: 'Objectif atteint', continuer: 'Continuer', voirObjectif: 'Voir l\'objectif', leJour: (/** @type {string} */ d) => `Le ${d}`, sertA: (/** @type {string} */ t) => `Il sert : ${t}`,
    pasEncore: 'Pas d\'accord ? Ajoute un critère ou change la fenêtre d\'un critère (⋯ › Modifier l\'objectif).',
    // relier
    relier: 'Relier à un autre objectif', relierAide: (/** @type {string} */ t) => `« ${t} » sert…`, relierBoucle: 'impossible : il le sert déjà, de près ou de loin', relie: 'Lien enregistré.', delie: 'Lien retiré.',
    // fiche
    fiche: 'Objectif', criteres: 'Critères', aucunCritere: 'Pas de critère : l\'objectif est « non évalué ». Tu peux le marquer atteint toi-même.',
    commentCalcule: 'Comment c\'est calculé', ceQuiYTravaille: 'Ce qui y travaille', rien: 'Rien encore : relie un cycle (assistant, étape Objectif) ou un autre objectif.',
    dansLeCarnet: 'Dans le Carnet', carnetAide: 'les séances où un passage a compté', aucuneSeance: 'Aucune séance n\'a encore compté.',
    noterValeur: '+ Noter une valeur', valeur: 'Valeur', mesureNotee: 'Valeur notée.', autoEval: 'Où tu en es (1 à 5)', acquis: 'Acquis',
    marquerAtteint: 'Marquer atteint', rouvrir: 'Rouvrir', abandonner: 'Abandonner', reprendre: 'Reprendre', supprimer: 'Supprimer l\'objectif', supprimerAide: 'L\'objectif disparaît, ses liens aussi. Rien n\'est effacé du Carnet.', supprimerOui: 'Supprimer', supprime: 'Objectif supprimé.',
    atteintLe: (/** @type {string} */ d) => `atteint le ${d}`, dansN: (/** @type {string} */ d) => `dans ${d}`, depuisLe: (/** @type {string} */ d) => `compté depuis le ${d}`,
    serviPar: 'objectif', cycleServi: 'cycle',
    // nouvel objectif
    enMots: 'En quelques mots', enMotsAide: 'ex. 7a en dévers, Doigts +10 %, 3 séances par semaine', sorte: 'Sorte', critere: 'Critère', retirer: 'Retirer',
    quand: 'Quand', echeance: 'Échéance', horizon: 'Groupe', horizonDeduit: (/** @type {string} */ h) => `${h} · déduit de la date`, horizonChoisi: (/** @type {string} */ h) => `${h} · choisi`, horizonAuto: 'Déduire de la date',
    horizonAide: 'Il se range tout seul d\'après sa date. Les durées se règlent dans Cap, en touchant celle d\'un groupe.', commence: 'Commence', du: 'Du', au: 'Au (facultatif)', datesAide: '« Du » est le jour où tu commences à compter. « Au » est l\'échéance : laisse-la vide si tu n\'en as pas.', debutFutur: (/** @type {string} */ d) => `Rien ne compte avant le ${d}. Tu commences aujourd'hui ? Mets la date du jour dans « Du ».`, datesFausses: 'La fin est avant le début.', corrigerDates: 'Corriger les dates', corriger: 'Corriger ›', pasCommence: 'pas encore commencé : rien ne compte avant', duAu: (/** @type {string} */ a, /** @type {string} */ b) => b ? `Du ${a} au ${b}` : `Depuis le ${a}, sans échéance`, jusquau: (/** @type {string} */ b) => `Jusqu'au ${b}`,
    ilSert: 'Il sert', note: 'Note', noteAide: 'pourquoi c\'est important pour toi', enregistre: 'Objectif enregistré.', titreManque: 'Donne-lui quelques mots.',
    // critères
    c: {
      typeCote: 'n blocs ou voies à une cote', coche: 'Un critère à cocher', classement: 'Un classement', test: 'Un test chiffré', regularite: 'Une régularité', auto: 'Auto-évaluation de 1 à 5', acquis: 'Case « acquis »',
      discipline: 'Discipline', bloc: 'Bloc', voie: 'Voie', cote: 'Cote (ou plus dure)', combien: 'Combien de différents', inclinaison: 'Inclinaison', toute: 'toutes',
      texte: 'Le critère', texteAide: 'ex. finale de l\'Open de Namur', nomTest: 'Test', nomTestAide: 'ex. Suspension 20 mm, Planche', cible: 'Atteindre', unite: 'Unité', uniteAide: 's, kg, cm…', sens: 'Mieux quand', haut: 'plus haut', bas: 'plus bas',
      seancesSem: 'Séances par semaine', activite: 'Activité', toutes: 'toutes', cibleAuto: 'Niveau visé',
      phraseCote: (/** @type {number} */ n, /** @type {string} */ c, /** @type {string} */ d, /** @type {string} */ i, /** @type {number} */ w = 4, /** @type {boolean} */ f = false, /** @type {boolean} */ tete = false) => `${n} ${d === 'voie' ? `voie${n > 1 ? 's' : ''}` : `bloc${n > 1 ? 's' : ''}`} ${c} différent${d === 'voie' ? 'e' : ''}${n > 1 ? 's' : ''}${i ? `, en ${i}` : ''}${f ? `, en falaise${d === 'voie' ? ' (en tête)' : ''}` : tete ? ', en tête' : ''}, ${w === 0 ? 'depuis le début' : `sur ${w} semaine${w > 1 ? 's' : ''}`}`,
      dansLes: 'Dans les premiers', quelleCompetition: 'À quelle compétition ?', nimporte: 'N\'importe laquelle', nimporteAide: 'depuis le début de l\'objectif', prevueDansPlan: 'prévue dans Plan', dejaFaite: 'déjà faite', classementAide: 'Se remplit quand tu notes ton classement. L\'app te demande ensuite « Atteint ? » : c\'est toi qui confirmes.',
      phraseClassement: (/** @type {number} */ n, /** @type {string} */ c) => `${n === 1 ? 'à la 1re place' : `dans les ${n} premiers`}${c ? ` : ${c}` : ', à n\'importe quelle compétition'}`,
      infoClassement: 'Ta meilleure place notée (bilan d\'une compétition), toutes catégories confondues. Pour « n\'importe laquelle », seules comptent les compétitions faites depuis le début de l\'objectif, jusqu\'à l\'échéance.',
      phraseTest: (/** @type {string} */ t, /** @type {string} */ v, /** @type {string} */ u, /** @type {boolean} */ bas) => `${t} ${bas ? '≤' : '≥'} ${v}${u ? ' ' + u : ''}`,
      phraseRegularite: (/** @type {number} */ n, /** @type {string} */ a, /** @type {number} */ w) => `${n} séance${n > 1 ? 's' : ''}${a ? ` de ${a}` : ''} par semaine, ${w} semaines de suite`,
      phraseAuto: (/** @type {number} */ n) => `auto-évaluation ${n} / 5`, phraseAcquis: 'acquis',
      infoCote: 'Blocs ou voies différents réussis (✓) à cette cote commune ou plus dure, toutes salles confondues (ou en falaise, si tu l\'as choisi : cote du topo, voies en tête seulement), sur la fenêtre choisie : depuis le début de l\'objectif, ou les dernières semaines. Après l\'échéance, la fenêtre s\'arrête à l\'échéance. Un passage sans bloc précis ne compte pas. Si tu demandes un taux de réussite, il regarde tous tes essais à cette cote, sur la même fenêtre.',
      fenetre: 'Compté sur', fenetreAide: 'les semaines glissantes regardent le niveau qui tient ; « depuis le début » compte tout depuis « Commence »',
      fenetreVal: (/** @type {number} */ n) => n === 0 ? 'depuis le début' : `${n} semaine${n > 1 ? 's' : ''} glissante${n > 1 ? 's' : ''}`,
      fenetreCourt: (/** @type {number} */ n) => n === 0 ? 'depuis le début' : `sur ${n} sem.`,
      infoTest: 'La dernière valeur notée pour ce test (bouton « + Noter une valeur »). Les tests de la batterie se notent aussi pendant une journée tests.',
      infoRegularite: 'Séances finies, semaine par semaine (lundi → dimanche), sur les 4 dernières semaines finies ; la semaine en cours ne compte pas encore.',
      infoAuto: 'Ta propre note, de 1 à 5 : elle se change sur la fiche.', infoCoche: 'Coché à la main.', derniere: (/** @type {string} */ d) => `dernière valeur le ${d}`, aucuneValeur: 'aucune valeur notée'
    },
    // saisons
    saison: (/** @type {number} */ n) => `Saison ${n}`, saisonDu: (/** @type {string} */ a, /** @type {string} */ b) => `${a} → ${b}`, nSemaines: (/** @type {number} */ n) => `${n} semaine${n > 1 ? 's' : ''}`,
    aujourdhui: 'aujourd\'hui', aucunCycleSaison: 'Aucun cycle dans cette saison.',
    cyclesSaison: 'Cycles', enCours: 'en cours', fait: 'fait', aVenir: 'à venir', aConstruire: (/** @type {number} */ n) => `à construire · ${n} sem.`,
    bilans: 'Bilans', ficheSaison: (/** @type {string} */ n) => `Saison ${n}`, monBut: 'Mon but', objectifsDates: 'Objectifs datés', aucunDate: 'Aucun objectif daté dans cette saison.', encoreSemaines: (/** @type {number} */ n) => `encore ${n} semaine${n > 1 ? 's' : ''}`, saisonAvant: 'Saison d\'avant', saisonApres: 'Saison d\'après', bilanSaison: (/** @type {number} */ n) => `Saison ${n}`, bilanEcrit: (/** @type {string} */ d) => `écrit le ${d}`, bilanAFaire: (/** @type {string} */ m) => `à faire en ${m}`, bilanAEcrire: 'à écrire', bilanEcritCourt: 'bilan écrit',
    ecrireBilan: (/** @type {number} */ n) => `Bilan de la saison ${n}`, bilanQuestions: 'Ce qui a fait progresser ? Ce qui a manqué ? Ce que tu gardes, ce que tu changes pour la saison suivante ?', bilanEnregistre: 'Bilan enregistré.',
    construire: 'Construire la saison', debutSaison: 'Début de saison', debutSaisonAide: 'Une saison va de ce mois au même mois l\'année suivante.', reglerDebut: 'Mois de début de saison',
    // construire la saison
    construireTitre: 'Construire la saison', jusqua: 'Jusqu\'à', choisirObjectif: 'Choisir un objectif daté', aucunObjectifDate: 'Il faut un objectif avec une échéance : fixe-le d\'abord dans Cap.',
    depuis: (/** @type {string} */ d, /** @type {string} */ apres, /** @type {number} */ n) => `Depuis : ${d}${apres ? ` (après « ${apres} »)` : ''} · ${n} semaine${n > 1 ? 's' : ''}`,
    proposition: 'Proposition', moins: 'Une semaine de moins', plus: 'Une semaine de plus', ajouterLigne: '+ Ajouter un cycle ou un repos', retirerLigne: 'Retirer',
    noms: { base: 'Base', construction: 'Construction', realisation: 'Réalisation', decharge: 'Décharge', respiration: 'Repos' },
    conseil: 'Conseil', conseilObjectif: (/** @type {string} */ t, /** @type {string} */ d, /** @type {number} */ s, /** @type {string} */ p) => `« ${t} » (${d}) tombe en semaine ${s} de ${p} : prévois une semaine plus légère avant.`,
    conseilDepasse: (/** @type {number} */ n) => `La proposition dépasse l'échéance de ${n} semaine${n > 1 ? 's' : ''}.`, conseilManque: (/** @type {number} */ n) => `Il reste ${n} semaine${n > 1 ? 's' : ''} libre${n > 1 ? 's' : ''} avant l'échéance.`,
    conseilFin: 'Ce n\'est qu\'un conseil.', creerAide: 'Créer pose les cycles sur la frise, « à construire » ; chacun se remplit ensuite avec « Construire un cycle » (ou le programme d\'un coach).',
    creerCycles: 'Créer les cycles', cyclesCrees: (/** @type {number} */ n) => `${n} cycle${n > 1 ? 's' : ''} posé${n > 1 ? 's' : ''} sur la saison.`, annuler: 'Annuler', tropCourt: 'L\'échéance est trop proche : pas une semaine entière avant elle.',
    nomCycle: (/** @type {string} */ p, /** @type {string} */ o) => `${p} · ${o}`
  },
  moi: {
    titre: 'Moi', outils: 'Outils', sansPrenom: 'Mon carnet', 
    photo: 'Ta photo', photoMettre: 'Mettre une photo', photoChanger: 'Changer la photo', photoRetirer: 'Retirer la photo', photoRefusee: 'Cette image ne peut pas être lue.', photoAide: 'Elle reste sur ce téléphone, chiffrée avec ton carnet et dans ta sauvegarde. Jamais dans un partage, ni dans un bilan ou un export.',
    seances: (/** @type {number} */ n) => ` séance${n > 1 ? 's' : ''}`, heures: ' de grimpe et d\'entraînement', salles: (/** @type {number} */ n) => ` salle${n > 1 ? 's' : ''}`,
    infos: 'Infos',
    grimpeDepuis: (/** @type {number} */ mois) => mois < 1 ? 'grimpe depuis ce mois-ci' : mois < 24 ? `grimpe depuis ${mois} mois` : `grimpe depuis ${Math.floor(mois / 12)} ans${mois % 12 ? ` et ${mois % 12} mois` : ''}`,
    etat: 'État', etatVide: 'Note ta nuit et ta forme dans Mon jour : la tendance apparaît ici.', 
    capacites: 'Capacités', capacitesVide: 'Fais une première journée tests pour voir ton profil.', dernierTest: (/** @type {string} */ d) => `Derniers tests : ${d}`, testsPrevus: (/** @type {string} */ d) => `Journée tests prévue ${d}`,
    sante: 'Santé', santeVide: 'Aucune douleur en cours.', 
    exercices: 'Exercices', },
  // 1.7 (R46, toile page 33) : Data, avec ses pages Évolution, Cap et Corps
  data: {
    titre: 'Data', vuesTitre: 'Pages de Data', vues: { evolution: 'Évolution', cap: 'Cap', corps: 'Corps' }, completer: 'touche pour compléter tes infos',
    periodes: { '4s': '4 sem.', '3m': '3 mois', '1a': '1 an', tout: 'Tout' }, voirPeriodes: { '4s': '4 semaines', '3m': '3 derniers mois', '1a': '1 an', tout: 'Toute ma carrière', choisir: 'Choisir les dates…' },
    nSurveiller: (/** @type {number} */ n) => `${n} chose${n > 1 ? 's' : ''} à surveiller`, enSalle: (/** @type {string} */ x) => `${x}, salle`, stable: 'stable', premierBut: 'Donne-toi un premier but',
    avantLe: (/** @type {string} */ d, /** @type {number} */ s) => `avant le ${d}${s >= 1 ? ` · encore ${s} semaine${s > 1 ? 's' : ''}` : ''}`,
    // le niveau
    auj: 'auj.', detail: 'Le détail', coteDepuis: (/** @type {string} */ c, /** @type {string} */ d) => `${c} depuis le ${d}`, tenuDepuis: (/** @type {string} */ d) => `tenu depuis le ${d}`, revuLe: (/** @type {string} */ d) => `au ${d}, pas revu depuis`, niveauAncien: (/** @type {string} */ c, /** @type {string} */ d) => `${c} au ${d}, pas revu depuis`,
    niveauEn: (/** @type {string} */ x) => /falaise|dehors/.test(x) ? `Niveau, ${x}` : `Mon niveau en ${x}`, encore: (/** @type {number} */ n, /** @type {boolean} */ voie) => `Encore ${n} ${voie ? 'voie' : 'bloc'}${n > 1 ? 's' : ''} pour l'afficher`,
    encoreAide: (/** @type {number} */ n, /** @type {number} */ sur, /** @type {boolean} */ voie) => `${n} ${voie ? 'voie' : 'bloc'}${n > 1 ? 's' : ''} différent${voie ? 'e' : ''}${n > 1 ? 's' : ''} réussi${voie ? 'e' : ''}${n > 1 ? 's' : ''} sur ${sur}. Note tes ${voie ? 'voies' : 'blocs'} pendant la séance : la courbe se dessine toute seule.`,
    versNiveauAide: 'la courbe, mes étapes, ma règle', record: 'ton plus haut niveau tenu, et aujourd\'hui', mesEtapes: 'Mes étapes',
    // 1.9 (PR1) : deux chiffres, le plus dur réussi et le niveau tenu
    plusDur: 'Le plus dur réussi', niveauTenu: 'Niveau tenu', tenuCourt: (/** @type {string} */ c) => `tenu : ${c}`, tenuEn: (/** @type {string} */ c, /** @type {string} */ x) => `Niveau tenu : ${c}, ${x}`,
    tenuManque: (/** @type {number} */ n, /** @type {boolean} */ voie) => `encore ${n} ${voie ? 'voie' : 'bloc'}${n > 1 ? 's' : ''} pour l'afficher`, coteEn: (/** @type {string} */ c, /** @type {string} */ x) => `${c} en ${x === 'bloc dehors' ? 'bloc, dehors' : x}`,
    apres: (/** @type {string} */ d, /** @type {string} */ c) => `après ${d} en ${c}`, avecQui: (/** @type {string} */ n) => `avec ${n}`, versSuite: 'Vers la suite',
    prochaineCote: (/** @type {string} */ c, /** @type {number} */ n, /** @type {number} */ s, /** @type {boolean} */ voie) => `Prochaine cote : ${c}, ${n} ${voie ? 'voie' : 'bloc'}${n > 1 ? 's' : ''} sur ${s}`,
    maRegleDit: (/** @type {string} */ x) => `Ma règle : ${x}.`, reglerRegle: 'Régler ma règle',
    // ce qui a changé
    change: 'Ce qui a changé', changeAria: 'Comparer sur', mieux: 'mieux', moins: 'moins, ni bien ni mal', moinsBien: 'moins bien', puis: 'puis', seancesSemaine: 'Séances par semaine', reussiteEn: (/** @type {string} */ x) => `Réussite en ${x}`,
    enBloc: 'en bloc', enVoie: 'en voie', testDu: (/** @type {string} */ d) => `test du ${d}`, voiesMois: 'Voies réussies par mois', blocsMois: 'Blocs réussis par mois', rienChange: 'Rien n\'a bougé sur cette période.', pasAvant: 'La comparaison arrive quand ton carnet couvre deux périodes.',
    // ma régularité, à travailler, mes tests
    regularite: 'Ma régularité', regulariteVide: 'Tes semaines apparaissent après ta première séance.', cetteSemaine: 'cette semaine', dontCetteSemaine: (/** @type {number} */ n, /** @type {number} */ s) => `${n} séance${n > 1 ? 's' : ''}, dont ${s} cette semaine`,
    bonDebut: 'Bon début. La comparaison arrive après 6 semaines.', surPrevues: (/** @type {number} */ f, /** @type {number} */ t) => `${f} séance${f > 1 ? 's' : ''} sur ${t} prévue${t > 1 ? 's' : ''}.`, nSeances: (/** @type {number} */ n) => `${n} séance${n > 1 ? 's' : ''}.`,
    suite: (/** @type {number} */ n) => `Ta plus longue suite : ${n} semaines à 2 séances ou plus.`,
    travailler: 'À travailler', sur3mois: (/** @type {string} */ x) => `${x.toLowerCase()} · 3 mois`, faible: (/** @type {string} */ x) => `Point faible : ${x}.`, equilibre: 'Aucun point faible net.', pasAssezIncl: 'Pas encore assez d\'essais pour comparer les inclinaisons.',
    monte: (/** @type {string} */ v) => `En hausse : ${v} il y a 3 mois.`, descend: (/** @type {string} */ v) => `En baisse : ${v} il y a 3 mois.`, enCause: (/** @type {string} */ x) => `Souvent en cause : ${x}.`,
    mesTests: 'Mes tests', testsVide: 'Une première journée tests donne ton point de départ.', prevoirTests: 'Prévoir une journée tests', premiereFois: 'première fois',
    savoirPlus: 'Pour en savoir plus', coachsAide: 'comparer les périodes', toutesStats: 'Toutes mes stats', toutesStatsAide: 'pyramide, intensité, charge, plan suivi',
    // Corps
    monEtat: 'Mon état', pasNote: 'pas noté', surCinq: (/** @type {string} */ v) => `${v} sur 5`, unPeuPlus: 'un peu mieux', unPeuMoins: 'un peu moins', commeAvant: 'comme avant', mesCapacites: 'Mes capacités', aujourdhui: 'aujourd\'hui', ilYa3mois: 'il y a 3 mois',
    voirMesures: 'Voir mes mesures', faireTests: 'Faire mes tests', maSante: 'Ma santé', depuisLe: (/** @type {string} */ d) => `depuis le ${d}`, finie: (/** @type {string} */ a, /** @type {string} */ b) => `finie · de ${a} à ${b}`, touteMaSante: 'Toute ma santé', touteMaSanteAide: 'douleurs, épisodes, par zone'
  },
  // 1.4 (Q401 à Q405, toile page 26) : Data › Toutes mes stats
  stats: {
    titre: 'Toutes mes stats', vide: 'Tes stats apparaissent après ta première séance.', ouverture: 'J\'ouvre tes années précédentes…', periode: 'Période',
    raccourcis: { '4s': '4 sem.', '3m': '3 mois', '1a': '1 an', tout: 'Tout', choisir: 'Choisir…' }, dates: (/** @type {string} */ a, /** @type {string} */ b) => `${a} – ${b}`,
    // Choisir une période (St4)
    choisirTitre: 'Choisir une période', mesCycles: 'Mes cycles', mesSaisons: 'Mes saisons', autres: (/** @type {number} */ n) => `${n} de plus`, enCours: ', en cours', deA: 'Ou de telle date à telle date', du: 'Du', au: 'Au', datesFausses: 'La fin est avant le début.', dansLeFutur: 'Cette période n\'a pas encore commencé.',
    compareA: 'Tout est comparé à la période de même durée juste avant.', afficher: 'Afficher cette période',
    // le niveau
    monNiveau: 'Mon niveau', maRegle: 'Ma règle', bloc: 'Bloc', voie: 'Voie', falaise: 'Falaise', blocFalaise: 'Bloc dehors', depuis: (/** @type {string} */ d) => `depuis le ${d}`, 
    vers: (/** @type {string} */ c, /** @type {number} */ n, /** @type {number} */ s) => `vers ${c} : ${n} sur ${s}`, versTaux: (/** @type {number} */ p, /** @type {number} */ t) => ` · ${p} % sur ${t}`,
    auMoins: 'Réussite', tauxTitre: 'Réussite à cette cote', tauxSans: 'sans', tauxAide: 'Réussite : la part de tes essais réussis à cette cote. Exemple : 5 réussis sur 10 essais font 50 %. « sans » : seuls les blocs différents comptent.', ancien: 'dernier niveau connu, rien de nouveau depuis', pasEncore: (/** @type {number} */ n, /** @type {number} */ s, /** @type {boolean} */ voie) => `pas encore de niveau : ${n} ${voie ? 'voie' : 'bloc'}${n > 1 ? 's' : ''} réussi${voie ? 'e' : ''}${n > 1 ? 's' : ''} sur ${s}`,
    courbe: (/** @type {string} */ n) => `Courbe du niveau : ${n}`, mots: { hausse: 'en hausse', baisse: 'en baisse', retrouve: 'retrouvé', plateau: 'plateau', stable: 'stable', ancien: '', gris: '' },
    niveauAide: (/** @type {string} */ b, /** @type {string} */ v, /** @type {number} */ p) => ['Le plus dur réussi : la cote la plus dure, réussie une fois. Un bloc compté « En gros » et un top de compétition avec sa cote comptent aussi.', `Ton niveau tenu est la cote la plus dure où tu as réussi assez de blocs ou de voies différents, assez récemment. Ta règle : ${b} ; ${v}.`, `En hausse : un cran ou plus gagné pendant la période. Retrouvé : revenu là où tu étais. Plateau : le même niveau depuis ${p} semaines ou plus, et rien de réussi au-dessus en ce moment.`, 'Après une pause, le dernier niveau connu reste, en gris, avec la date de ta dernière réussite.', 'Un « sec » n\'est pas une réussite. En falaise, seules les voies réussies en tête comptent.'],
    regleTexte: (/** @type {number} */ n, /** @type {number} */ s, /** @type {boolean} */ voie) => `${n} ${voie ? 'voies différentes' : 'blocs différents'} en ${s} semaine${s > 1 ? 's' : ''}`,
    // Ma règle (St3)
    regleTitre: 'Ma règle du niveau', regleAide: 'Ton niveau tenu est la cote la plus dure où tu as réussi assez de blocs ou de voies différents, assez récemment. En falaise, on y va moins souvent : elle a sa propre règle.', differents: 'Réussis différents', surLes: 'Sur les dernières', semaines: (/** @type {number} */ n) => `${n} semaine${n > 1 ? 's' : ''}`,
    avecRegle: (/** @type {string} */ x) => `Avec cette règle : ${x}`, avantRegle: (/** @type {string} */ x) => `Avant : ${x}.`, niveauDe: (/** @type {string} */ a, /** @type {string} */ c) => `${a.toLowerCase()} ${c || 'pas encore de niveau'}`,
    regleRecalcul: 'La courbe est recalculée avec la nouvelle règle. Tes séances ne changent pas.', semCourt: (/** @type {number} */ n) => `${n} sem.`, plateauApres: 'Dire « plateau » après', plateauAide: 'Le même niveau pendant tout ce temps, et rien de réussi au-dessus en ce moment.', regleDefaut: 'Revenir aux réglages de départ', regleGardee: 'Règle enregistrée.',
    // les 4 chiffres
    seancesSem: (/** @type {string} */ v) => `séance${Number(v.replace(',', '.')) >= 2 ? 's' : ''} par semaine`, tempsSem: 'par semaine', reussite: { bloc: 'de réussite en bloc', voie: 'de réussite en voie', falaise: 'de réussite en falaise' }, chargeSem: 'de charge par semaine',
    points: (/** @type {number} */ n) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)} point${Math.abs(n) > 1 ? 's' : ''}`, compare: { '4s': 'Comparé aux 4 semaines d\'avant.', '3m': 'Comparé aux 3 mois d\'avant.', '1a': 'Comparé à l\'année d\'avant.', choisir: 'Comparé à la période de même durée juste avant.', tout: '' }, sansAvant: 'Rien à quoi comparer : ton carnet commence pendant cette période, ou juste avant.', peu: 'pas assez de données', estimee: 'effort souvent estimé',
    // Mes semaines
    mesSemaines: 'Mes semaines', mesMois: 'Mes mois', mesAnnees: 'Mes années', temps: 'Temps', charge: 'Charge', pointilles: 'Pointillés : ta moyenne. ', regulier: (/** @type {number} */ n, /** @type {number} */ t) => `${n} semaine${n > 1 ? 's' : ''} sur ${t}`, regulierFin: ' avec une séance', pause: (/** @type {number} */ n, /** @type {string} */ m) => ` ; plus longue pause : ${n} jour${n > 1 ? 's' : ''}, en ${m}.`, sansPause: '.',
    collees: (/** @type {number} */ n, /** @type {number} */ max = 1) => max > 1 ? `Plus de ${max} jours durs de suite : ${n} fois.` : `Deux séances dures deux jours de suite : ${n} fois.`, chargees: (/** @type {number} */ n, /** @type {number} */ max = 4) => `${max + 1} jours de grimpe ou plus : ${n} semaine${n > 1 ? 's' : ''}.`,
    repere: (/** @type {{jours: number, dures: number}|null} */ h) => h ? `Séance dure : un effort de 7 ou plus. L'app te signale ce qui dépasse nettement ton habitude : ${h.jours} jour${h.jours > 1 ? 's' : ''} de grimpe par semaine, ${h.dures || 'aucun'} jour${h.dures > 1 ? 's' : ''} dur${h.dures > 1 ? 's' : ''} de suite.` : 'Séance dure : un effort de 7 ou plus. Deux de suite, ou 5 jours de grimpe dans une semaine, sont signalés ici ; ce n\'est qu\'un repère. Quand ton habitude sera connue, l\'app s\'y comparera.', barreAria: 'Touche une barre pour voir son détail', toucheBarre: 'Touche une barre pour son détail.', detail: (/** @type {string} */ d, /** @type {number} */ n, /** @type {string} */ t, /** @type {string} */ c) => `${d} : ${n ? `${n} séance${n > 1 ? 's' : ''}, ${t}, charge ${c}` : 'aucune séance'}`,
    semainesAide: ['Temps : la durée de tes séances, sans les pauses. En compétition, seulement les tours.', 'Charge : les minutes × ton effort (1 à 10). En falaise, un temps par essai au lieu de la journée entière ; il se règle dans Réglages › Mes nombres.', 'Un effort pas noté est estimé d\'après ton effort habituel dans cette activité.'], estimees: (/** @type {number} */ n, /** @type {number} */ t) => `Sur cette période, l'effort est estimé pour ${n} séance${n > 1 ? 's' : ''} sur ${t}.`,
    // Mon plan
    monPlan: 'Mon plan', surPrevues: (/** @type {number} */ f, /** @type {number} */ t) => `${f} sur ${t}`, prevuesFaites: 'séances prévues faites', rienPrevu: 'Rien de prévu dans Plan sur cette période.', sautees: (/** @type {number} */ n, /** @type {string} */ r) => `${n} sautée${n > 1 ? 's' : ''} : ${r}`, sansRaison: 'sans raison', pasFaites: (/** @type {number} */ n) => `${n} pas faite${n > 1 ? 's' : ''}, sans rien noter`, enPlus: (/** @type {number} */ n) => `${n} séance${n > 1 ? 's' : ''} en plus, sans être prévue${n > 1 ? 's' : ''}`, etapes: (/** @type {number} */ n) => `Étapes cochées : ${n} %`,
    planAide: ['Les séances prévues dont le jour est passé (ou déjà faites), tous plans ensemble. Celle d\'aujourd\'hui compte une fois faite.', 'Bien suivi : au moins 2 séances sur 3. À surveiller : moins de 2 sur 3 pendant les 14 derniers jours. Moins de 3 séances prévues : trop peu pour le dire.', 'Une séance sautée n\'est pas une faute : sa raison aide à ajuster le plan.'],
    // la grimpe
    discipline: 'Ce que je regarde', rienIci: 'Aucun essai sur cette période.', dehorsVoies: (/** @type {number} */ j, /** @type {number} */ e) => `Voies de falaise : ${j} journée${j > 1 ? 's' : ''}, ${e} essai${e > 1 ? 's' : ''}.`, dehorsBlocs: (/** @type {number} */ j, /** @type {number} */ e) => `Blocs de falaise : ${j} journée${j > 1 ? 's' : ''}, ${e} essai${e > 1 ? 's' : ''}.`, blocsAussi: ' Tes blocs de falaise s\'affichent ici aussi dès que tu en notes.', voies: 'Voies', blocs: 'Blocs',
    pyramide: 'Pyramide', surX: (/** @type {number} */ r, /** @type {number} */ e) => `${r} sur ${e}`, reussis: { bloc: 'blocs différents réussis', voie: 'voies différentes réussies', falaise: 'voies différentes réussies en tête' }, essayes: { bloc: 'essayés', voie: 'essayées', falaise: 'essayées' }, sansBloc: (/** @type {number} */ n) => `${n} essai${n > 1 ? 's' : ''} sans bloc précis, pas compté${n > 1 ? 's' : ''} ici.`,
    pyramideAide: ['Chaque bloc ou voie compte une fois, à sa cote dans l\'échelle commune : combien d\'essayés, combien de réussis.', 'Une base large (beaucoup de réussites sous ton niveau) porte en général un sommet plus haut.', 'Les compétitions n\'y sont pas : elles comptent seulement dans ton niveau.'],
    comment: 'Comment je réussis', styles: { 'a-vue': 'À vue', flash: 'Flash', premier: 'Au 1er essai', travail: 'Après travail' }, moulinettes: (/** @type {number} */ n) => `${n > 1 ? `${n} voies` : 'Une voie'} en plus en moulinette : ${n > 1 ? 'elles ne comptent' : 'elle ne compte'} pas dans le niveau falaise.`, aucuneReussie: 'Rien de réussi sur cette période.', commentAide: ['Chaque voie compte une fois, le jour où tu l\'as réussie.', 'À vue : du premier coup, sans rien savoir. Flash : du premier coup, avec des informations. Après travail : après des essais, même un autre jour. « Au 1er essai » : tu n\'as pas dit si c\'était à vue ou flash.'],
    intensite: 'Intensité', parSeance: 'essais par séance', parJournee: 'essais par journée', plusDur: (/** @type {string} */ c) => c ? `à ${c} ou plus dur` : 'à ton niveau ou plus dur', entreDeux: 'entre deux essais', min: (/** @type {number} */ n) => `${n} min`, motsIntensite: { habitude: 'comme d\'habitude', intense: 'plus intense', calme: 'moins intense', plusEssais: 'plus d\'essais', moinsEssais: 'moins d\'essais' },
    recent: (/** @type {string} */ x) => `Ces 4 dernières semaines : ${x}.`, avant4: (/** @type {string} */ x) => `Les 4 semaines d'avant : ${x}.`, sansHabitude: 'Pas encore d\'habitude à laquelle comparer.', habitude: (/** @type {string} */ e, /** @type {string} */ d, /** @type {string} */ m) => [`${e} essais`, d, m].filter(Boolean).join(', '),
    intensiteAide: ['Le nombre d\'essais par séance, la part d\'essais à ton niveau ou plus dur, et le temps médian entre deux essais (sans les pauses, ni les écarts de plus de 20 min).', 'Le mot compare tes 4 dernières semaines à la période affichée ; si la période fait 4 semaines ou moins, il la compare aux 4 semaines d\'avant. Un écart de 25 % ou plus se dit.', 'Il faut au moins 3 séances et 20 essais de chaque côté ; le temps entre deux essais demande 10 intervalles.'],
    inclinaisons: 'Inclinaisons', autour: (/** @type {string} */ a, /** @type {string} */ b) => a === b ? `Réussite autour de ton niveau, en ${a}` : `Réussite autour de ton niveau, de ${a} à ${b}`, faible: (/** @type {string} */ k) => `point faible : ${k.toLowerCase()}`, equilibre: 'équilibré', nEssais: (/** @type {number} */ n) => `${n} essai${n > 1 ? 's' : ''}`, pasAssezIncl: (/** @type {string} */ l, /** @type {boolean} */ voie) => `${l} : pas assez de données (il faut 10 essais sur 3 ${voie ? 'voies différentes' : 'blocs différents'}).`, sansNiveau: 'Il faut d\'abord un niveau pour comparer les inclinaisons à cotes égales.', sansIncl: 'Aucun essai avec une inclinaison notée autour de ton niveau.', premierCoup: (/** @type {number} */ n, /** @type {number} */ t) => `Un cran sous ton niveau, réussis au premier essai : ${n} sur ${t}. Un indice de lecture.`,
    inclAide: ['On compare des essais de difficulté voisine : un cran sous ton niveau, ton niveau, un cran au-dessus.', 'On ne conclut qu\'avec 10 essais sur 3 blocs ou voies différents par inclinaison. Point faible : au moins 20 points de moins que ta meilleure inclinaison.'],
    causes: 'Causes d\'échec', causesNotees: (/** @type {number} */ n, /** @type {number} */ t) => `Notées pour ${n} échec${n > 1 ? 's' : ''} sur ${t}. C'est une piste, pas un diagnostic.`, causesPeu: (/** @type {number} */ n, /** @type {number} */ t) => t ? `${n} cause${n > 1 ? 's' : ''} notée${n > 1 ? 's' : ''} pour ${t} échec${t > 1 ? 's' : ''}.` : 'Aucun échec noté.', causesAide: ['Les causes que tu notes toi-même dans le bilan d\'une séance. Il en faut 5 pour les montrer.', 'Un « sec » compte avec les échecs : la voie n\'est pas encore réussie.'],
    // la carte de Data
    },
  // 1.4 (Q406 à Q409, toile page 27) : Data › Mes coachs
  coachs: {
    titre: 'Mes coachs', sentraineSeul: 's\'entraîne seul', sentraineAvec: (/** @type {string} */ n) => `s'entraîne avec ${n}`, avant: (/** @type {string} */ n) => `avant : ${n}`, avecQui: (/** @type {string} */ n) => `avec ${n}`, avecNom: (/** @type {string} */ n) => `Avec ${n}`, seul: 'Seul', coach: 'Coach', nouvelle: 'Nouvelle période', modifier: 'Modifier la période',
    vide: 'Aucune période pour l\'instant', videAide: 'Dis avec qui tu t\'es entraîné et quand : un club, un coach privé, un stage. Gᴿ met ensuite les faits côte à côte, jamais un verdict.', ajouterPeriode: 'Ajouter une période',
    mesPeriodes: 'Mes périodes', sansCoach: 'sans coach', quand: { maintenant: 'maintenant', avant: 'avant', sans: 'sans coach' }, voirAutres: (/** @type {number} */ n) => n > 1 ? `Voir les ${n} autres` : 'Voir l\'autre', SansCoach: 'Sans coach', aujourdhui: 'aujourd\'hui', cadres: { club: 'club', prive: 'privé', stage: 'stage', autre: 'autre' }, cadresBoutons: { club: 'Club', prive: 'Privé', stage: 'Stage', autre: 'Autre' },
    coteACote: 'Côte à côte', comparees: 'Périodes comparées', nSur: (/** @type {number} */ n, /** @type {number} */ t) => `${n} sur ${t}`, comparerAide: 'Trois au plus. Choisis celles que tu veux voir côte à côte.', troisAuPlus: 'Trois périodes au plus : retires-en une d\'abord.', appliquer: 'Comparer',
    lignes: { duree: 'Durée', bloc: 'Niveau en bloc', voie: 'Niveau en voie', test: (/** @type {string} */ t) => `Test : ${t}`, seances: 'Séances par semaine', temps: 'Heures par semaine', plan: 'Plan suivi', blessures: 'Blessures', ressenti: 'Mon ressenti' }, choisirTest: 'Test comparé',
    duree: (/** @type {number} */ j) => { const m = Math.round(j / 30.44); return m >= 2 ? `${m} mois` : j >= 14 ? `${Math.round(j / 7)} sem.` : `${j} jour${j > 1 ? 's' : ''}`; }, crans: (/** @type {number} */ n) => n ? `${n > 0 ? '+' : '−'}${Math.abs(n)} cran${Math.abs(n) > 1 ? 's' : ''}` : 'stable', parMois: (/** @type {string} */ v) => `${v} par mois`, surCinq: (/** @type {string} */ v) => `${v} sur 5`,
    aide: ['Un cran, c\'est une cote de plus ou de moins dans l\'échelle commune (6A puis 6A+). Le niveau est celui de la salle, avec ta règle.', 'Tout se compte par dates : une séance faite pendant deux périodes qui se chevauchent compte dans les deux. Un trou de 2 semaines ou plus devient « sans coach ».', 'Le test comparé est celui qui a le plus de valeurs ; touche sa ligne pour en choisir un autre.', 'Un tiret veut dire : pas assez noté pour le dire. « Par mois » est en gris sous 3 mois.'],
    fausseTitre: 'Ce qui fausse la comparaison', fausse: { debuts: 'tes débuts, où l\'on progresse vite', avant: 'commencée avant ton premier jour noté dans Gᴿ', blessure: (/** @type {number} */ n) => `${n} semaine${n > 1 ? 's' : ''} de blessure`, courte: 'période courte', encours: 'période en cours', chevauche: (/** @type {string} */ n, /** @type {string} */ d) => `en même temps que ${n}${d}` }, pasUnJugement: 'Ce sont des faits, pas un jugement sur un coach.',
    mesCoachs: 'Mes coachs', depuis: (/** @type {string} */ d) => `depuis ${d}`, nProgrammes: (/** @type {number} */ n) => `${n} programme${n > 1 ? 's' : ''}`, aPreciser: 'dates à préciser',
    // la fiche (Co2)
    enCours: 'en cours', periodes: 'Périodes', autrePeriode: '+ Une autre période', memeTemps: (/** @type {string} */ n) => `en même temps que ${n}`, preciserAide: (/** @type {string} */ d) => `Gᴿ ne connaît que le jour où tu l'as ajouté (${d}). Dis quand vous avez travaillé ensemble pour le comparer.`, preciser: 'Préciser ses dates',
    objectifs: 'Objectifs fixés ensemble', aucunObjectif: 'Aucun objectif relié. Il se coche dans une période.', programmes: 'Ses programmes', aucunProgramme: 'Aucun programme de ce coach dans Plan.', plusAnciens: (/** @type {number} */ n) => `${n} programme${n > 1 ? 's' : ''} plus ancien${n > 1 ? 's' : ''}`, seancesSur: (/** @type {number} */ f, /** @type {number} */ t) => `${f} séance${f > 1 ? 's' : ''} sur ${t}`,
    ressenti: 'Mon ressenti', ressentiVide: 'Il se note dans le bilan de fin d\'un de ses cycles.', ressentiMoyenne: (/** @type {number} */ n) => n > 1 ? `Moyenne de ${n} fins de cycle. Touche un programme pour revoir ses notes.` : 'Noté à la fin d\'un cycle. Touche ce programme pour revoir tes notes.', points: { clarte: ['Clarté', 'je comprenais quoi faire et pourquoi'], ecoute: ['Écoute', 'on tenait compte de moi'], confiance: ['Confiance', 'j\'ai envie de continuer'] },
    ressentiCycle: (/** @type {string} */ n) => `Avec ${n}, ce cycle (facultatif)`, ressentiAide: ['Trois points de 1 à 5, notés dans le bilan de fin d\'un cycle : clarté, écoute, confiance.', 'C\'est ton ressenti, pas une note donnée au coach : il t\'aide à voir ce qui te convient.', 'Il reste dans l\'app : jamais dans un partage ni dans le bilan PDF.'], note: 'Ma note', noteVide: 'Rien de noté.', noteAide: 'Ce qui te convient, ce dont tu veux lui parler…', prive: 'Ressenti et note restent dans l\'app : jamais dans un partage ni dans le bilan PDF.', resteIci: 'Reste dans l\'app : jamais dans un partage ni dans le bilan PDF.',
    comparer: 'Comparer mes périodes', options: 'Options', renommer: 'Changer son nom', retirer: 'Retirer ce coach', retirerAide: 'Ses programmes et tes séances restent. Ses périodes et ta note partent.', retire: (/** @type {string} */ n) => `${n} est retiré.`,
    // une période (Co3)
    nouveau: '+ Nouveau', sonNom: 'Son nom', cadre: 'Cadre', du: 'Du', au: 'Au (facultatif)', sansFin: 'Sans date de fin, la période est « en cours ».', chevauche: (/** @type {string} */ n) => `En même temps que ${n} : les séances de ces jours comptent dans les deux périodes.`, objectifsAide: 'Objectifs fixés ensemble (facultatif)', nomManque: 'Écris son nom, ou choisis un coach.', dateManque: 'Choisis la date de début.', datesFausses: 'La fin est avant le début.', supprimer: 'Supprimer cette période', supprimee: 'Période supprimée.',
    // la carte de Data
    },
  mots: { gris: 'pas assez de données', hausse: 'en hausse', stable: 'stable', surveiller: 'à surveiller', important: 'important', baisse: 'en baisse', retrouve: 'retrouvé', plateau: 'plateau', suivi: 'bien suivi', partiel: 'suivi en partie' },
  surveiller: {
    titre: 'À surveiller', fatigue: 'Fatigue', charge: 'Charge', rien: 'Rien à surveiller.', pourquoi: 'Pourquoi', conventions: 'Ce sont des repères de l\'app, pas un diagnostic. Rien ne change dans ton plan sans toi.',
    examiner: 'Fais-la examiner par un professionnel.', depuisJours: (/** @type {number} */ j) => j < 1 ? 'depuis aujourd\'hui' : `depuis ${j} jour${j > 1 ? 's' : ''}`,
    douleur: (/** @type {string} */ zone, /** @type {string} */ quoi) => `${zone} : ${quoi}.`,
    codesDouleur: { forte: 'douleur forte', dure: 'une douleur qui dure', repete: 'une douleur qui se répète', monte: 'une douleur qui monte', doigts: 'à ménager', revient: 'une douleur qui revient' },
    raisonsDouleur: { forte: 'Elle est notée 7 ou plus sur 10.', dure: 'Tu as répondu deux fois « encore mal », ou elle est encore notée 14 jours après la première fois.', repete: 'Elle est notée 4 ou plus au moins deux fois en 10 jours.', monte: 'Elle est plus forte que la fois d\'avant, et atteint 4 ou plus.', doigts: 'Aux doigts et au poignet, le repère commence à 5 sur 10.', revient: 'Tu avais dit qu\'elle était passée, et elle revient dans les 3 mois.' },
    codesEtat: { forme: 'forme « fatigué » 2 fois sur les 3 dernières', nuit: 'mauvaise nuit 2 fois sur les 3 dernières', habitude: 'plus souvent fatigué que d\'habitude', zones: 'mal à 3 endroits ou plus en 7 jours', sautees: '2 séances sautées pour fatigue', effort: 'deux séances très dures dans une phase calme', dure: 'cela dure depuis plus d\'une semaine' },
    raisonEtat: 'Deux signes en même temps, ou un signe qui dure plus d\'une semaine, deviennent « important ». La forme et la nuit viennent de Mon jour.', alleger: 'Allège la prochaine séance.',
    hausse: (/** @type {number} */ p) => `Charge +${p} % sur 7 jours`, reprise: (/** @type {number} */ j) => `Reprise après ${j} jours sans séance : premières séances plus courtes et plus faciles.`,
    raisonHausse: 'La charge est la durée (sans les pauses) × l\'effort de tes séances, toutes activités. On compare tes 7 derniers jours à la moyenne des 4 semaines d\'avant : +30 % à surveiller, +50 % important. Un effort non noté est estimé d\'après ton habitude ; s\'il en manque trop, rien n\'est dit. En falaise, on compte 15 min par essai en voie et 8 min en bloc (jamais plus que la durée réelle), car une journée dehors est faite surtout de repos. En compétition, on compte la durée des tours, pas l\'attente.',
    raisonReprise: 'Après 14 jours ou plus sans séance, comparer la charge n\'a pas de sens : on reprend en douceur.'
  },
  // 1.5 (Q425 à Q427, Q432, toile page 29) : recommandations, point du lundi, fin de cycle
  recos: {
    titre: 'Recommandations', proposition: 'proposition', appliquer: 'Appliquer…', pasMaintenant: 'Pas maintenant', pourquoi: 'Pourquoi ?', annuler: 'Annuler',
    autres: (/** @type {number} */ n) => n > 1 ? `${n} autres propositions attendent` : '1 autre proposition attend', autresAide: 'elles s\'affichent quand tu as répondu à celles d\'ici', autreAide: 'elle s\'affiche quand tu as répondu à celles d\'ici',
    journal: 'Journal des recommandations', compte: (/** @type {number} */ a, /** @type {number} */ r) => `${a} appliquée${a > 1 ? 's' : ''} · ${r} repoussée${r > 1 ? 's' : ''}`,
    toutes: (/** @type {number} */ n) => `Toutes · ${n}`, appliquees: (/** @type {number} */ n) => `Appliquées · ${n}`, repoussees: (/** @type {number} */ n) => `Repoussées · ${n}`, appliquee: 'appliquée', repoussee: 'repoussée', rouvrir: 'Rouvrir', rouverte: 'Proposition rouverte : elle est de nouveau dans Moi.',
    journalVide: 'Rien pour l\'instant : l\'app propose seulement quand ton carnet le montre.', journalAide: 'Une proposition repoussée revient seulement si la situation empire. Ce journal reste sur ton téléphone.', repousseeOk: 'Repoussée. Elle reste dans le journal.', appliqueeOk: 'Enregistré : ton plan est changé.',
    parlezEn: (/** @type {string} */ n) => `Séance prévue par ${n} : parlez-en ensemble.`, parlezEnLong: (/** @type {string} */ n) => `Séance prévue par ${n} : parlez-en ensemble. Tu peux aussi l'appliquer maintenant.`, parlezEnCycle: (/** @type {string} */ n) => `Cycle prévu par ${n} : parlez-en ensemble.`,
    incl: { dalle: 'Dalle', vertical: 'Vertical', devers: 'Dévers', toit: 'Toit' }, disciplines: { bloc: 'Bloc', voie: 'Voie' },
    // ce qui est constaté, ce qui est proposé
    et: (/** @type {string} */ a, /** @type {string} */ b) => `${a.replace(/\.$/, '')}, ${b}`, charge: (/** @type {number} */ p) => `charge +${p} % sur 7 jours`,
    alleger: (/** @type {string} */ j) => `Alléger la séance de ${j}`, allegerAujourdhui: 'Alléger la séance d\'aujourd\'hui', allegerSous: 'Plus courte et plus facile, sans la supprimer.',
    repriseFait: (/** @type {number} */ j) => `${j} jours sans séance.`, reprise: (/** @type {number} */ n) => n > 1 ? `Reprendre en douceur : ${n} séances courtes` : 'Reprendre en douceur : une séance courte', repriseSous: 'Le corps retrouve vite ses habitudes ; les tendons, moins vite.',
    colleesFait: 'Deux jours durs de suite.', collees: (/** @type {string} */ a, /** @type {string} */ b) => `Décaler la séance de ${a} à ${b}`, colleesSous: 'Pour laisser un jour de repos avant de regrimper.',
    tempsFait: (/** @type {number} */ f, /** @type {number} */ n) => `${f} séance${f > 1 ? 's' : ''} faite${f > 1 ? 's' : ''} sur ${n} en 2 semaines, surtout par manque de temps.`, temps: (/** @type {number} */ n, /** @type {number} */ de) => `Prévoir ${n} séance${n > 1 ? 's' : ''} par semaine au lieu de ${de}`, tempsSous: 'Un plan plus léger et suivi vaut mieux qu\'un plan complet à moitié fait.',
    retardFait: (/** @type {string} */ t, /** @type {number} */ j) => `« ${t} » : la date est passée depuis ${j} jour${j > 1 ? 's' : ''}.`, retard: 'Donner une nouvelle date à cet objectif', retardSous: 'Ou le changer, ou le laisser : à toi de voir.',
    faibleFait: (/** @type {string} */ d, /** @type {string} */ i) => `${d} : ton point faible est « ${i.toLowerCase()} » (à cote égale, tu y réussis moins).`, plateauFait: (/** @type {string} */ d, /** @type {string} */ c, /** @type {number} */ s, /** @type {string} */ v) => `${d} : ${c} depuis ${s} semaines, rien de réussi en ${v}.`,
    filRouge: (/** @type {string} */ f) => `Un fil rouge « ${f} » au prochain cycle`, filRougeQuand: (/** @type {string} */ d) => `Ton prochain cycle commence le ${d}.`, filRougeNouveau: 'Il sera prérempli dans ton prochain cycle, à construire.',
    negligeeFait: (/** @type {string} */ t, /** @type {string} */ d, /** @type {number} */ p) => `« ${t} » demande ${d === 'voie' ? 'de la voie' : 'du bloc'}, et ${d === 'voie' ? 'elle' : 'il'} n'a pris que ${p} % de ton temps en 4 semaines.`, negligee: (/** @type {string} */ d) => `Une séance de ${d} de plus par semaine au prochain cycle`,
    testFait: (/** @type {string} */ t) => `Le test ${t} n'a pas progressé 3 fois de suite.`, test: (/** @type {string} */ f) => `Ajouter la fiche « ${f} »`, testSous: (/** @type {string} */ j) => `À ta séance de ${j}.`, testNouvelle: 'Une courte séance de prépa à ajouter à ton plan.',
    regles: {
      alleger: 'Quand ta forme, tes nuits ou ta charge demandent de ralentir, l\'app propose une prochaine séance plus courte (environ −30 %), un effort visé de 5 au plus, et du facile à la place des étapes dures.',
      reprise: 'Après 14 jours ou plus sans séance, les deux premières séances sont proposées plus courtes (environ −40 %) et plus faciles.',
      collees: 'Deux jours de suite à 7 ou plus d\'effort, et de la grimpe prévue juste après : l\'app propose le premier jour libre qui laisse un repos.',
      temps: 'Moins de 2 séances prévues sur 3 faites en 2 semaines (3 prévues au moins), avec « Temps » comme raison la plus fréquente.',
      retard: 'La date de l\'objectif est passée depuis moins de deux mois et il n\'est pas atteint.',
      filrouge: 'Le point faible et le plateau viennent de Stats, avec ta règle. Le fil rouge est ce que tu gardes en tête pendant tout un cycle.',
      negligee: 'Un objectif de cote demande une discipline qui a pris moins de 20 % de ton temps d\'entraînement sur 4 semaines (4 séances au moins).',
      test: 'Trois valeurs de suite sans mieux que la première. L\'exercice est celui que la bibliothèque relie à ce test. Jamais pour un test de doigts.'
    },
    conventions: 'Ce sont des règles écrites dans l\'app, pas un avis médical ni celui d\'un coach. Rien ne change sans toi.',
    // l'écran « Appliquer… » (Rec2)
    modifier: 'Modifier la séance', modifierN: 'Modifier les séances', ajouterSeance: 'Ajouter une séance', change: 'Ce qui change', duree: 'Durée', effortVise: 'Effort visé', jour: 'Jour', etapes: 'Étapes', aucuneEtape: 'Pas d\'étape écrite.', changee: 'changé', ajoutee: 'ajouté', inchange: 'inchangé', remplace: (/** @type {string} */ t) => `remplace « ${t} »`, pasDit: 'pas dit', textEtape: 'Le texte de l\'étape', garderEtape: 'Remettre l\'étape d\'avant', rienAvant: 'Rien n\'est changé dans ton plan avant « Enregistrer ».', changerValeur: (/** @type {string} */ l, /** @type {string} */ v) => `${l} : ${v}, changer`,
    doux: { bloc: 'Blocs faciles, bien placés', voie: 'Voies faciles, sans forcer', maison: 'Mobilité et gainage léger', course: 'Footing facile', autre: 'La même chose, plus doucement' },
    // le point du lundi (Rec4)
    lundi: {
      seancesSur: (/** @type {number} */ f, /** @type {number} */ n) => `${f} séance${f > 1 ? 's' : ''} sur ${n}`, nSeances: (/** @type {number} */ n) => `${n} séance${n > 1 ? 's' : ''}`, effortDe: (/** @type {string} */ e) => `effort ${e}`, bienSuivi: 'bien suivi', enPartie: 'en partie',
      titre: 'Point de la semaine', badge: (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ n) => `S${a} → S${b} sur ${n}`, passee: (/** @type {string} */ p) => p ? `Semaine passée, ${p.toLowerCase()}` : 'Semaine passée', seances: 'Séances', sur: (/** @type {number} */ f, /** @type {number} */ n) => `${f} sur ${n}`, effort: 'Effort moyen', forme: 'Forme',
      douleurs: (/** @type {number} */ n) => n ? `${n} douleur${n > 1 ? 's' : ''} notée${n > 1 ? 's' : ''}.` : 'Aucune douleur notée.', enPlus: (/** @type {number} */ n) => `${n} séance${n > 1 ? 's' : ''} en plus.`, sautees: (/** @type {string[]} */ l) => l.length > 1 ? `${l.length} séances sautées${[...new Set(l.filter(Boolean))].length ? ` : ${[...new Set(l.filter(Boolean))].join(', ').toLowerCase()}` : ''}.` : `Une séance sautée${l[0] ? ` : ${l[0].toLowerCase()}` : ''}.`,
      alleger: (/** @type {number} */ n, /** @type {number} */ de) => `Alléger cette semaine : ${n} séance${n > 1 ? 's' : ''} au lieu de ${de}`, rattrape: 'Une séance manquée ne se rattrape pas.', garder: 'Garder tel quel', choisir: 'Alléger…', vu: 'C\'est vu', laquelle: 'Laquelle retirer ?', laquelleAide: 'Elle reste dans ton plan, marquée « semaine allégée », et ne compte pas comme une séance ratée.', retiree: 'Séance retirée de la semaine.'
    },
    // la fin d'un cycle (Rec5)
    fin: {
      titre: 'Fin du cycle', rappel: (/** @type {string} */ n) => `Fin du cycle : ${n}`, rappelAide: 'ce qui s\'est passé, et ce que tu choisis pour la suite', rappelVerts: 'tous les feux sont verts : à toi de choisir la suite', passe: 'Ce qui s\'est passé', faites: 'Séances faites', sur: (/** @type {number} */ a, /** @type {number} */ b) => `${a} sur ${b}`, feux: 'Feux verts', manque: (/** @type {number} */ n) => n ? `${n} manque${n > 1 ? 'nt' : ''}` : 'tous verts', niveau: { bloc: 'Niveau bloc', voie: 'Niveau voie' }, douleurs: 'Douleurs', aucune: 'aucune', douleursN: (/** @type {number} */ n, /** @type {number} */ c) => c ? `${n}, dont ${c} en cours` : `${n}, passée${n > 1 ? 's' : ''}`,
      propositions: { continuer: 'Continuer : passer au cycle suivant', prolonger: 'Prolonger d\'une semaine', pause: 'Une semaine de pause', terminer: 'Terminer' }, raisons: { fatigue: 'Ta forme dit une fatigue importante : une semaine de repos d\'abord.', verts: 'Tous les feux sont verts.', presque: 'Il ne manque qu\'un feu vert, et ta forme est bonne.', suivi: 'Tu as bien suivi ce cycle.' }, douleur: 'Une douleur importante est en cours : fais-la examiner avant de choisir la suite.',
      maintenant: 'Et maintenant ?', choix: { continuer: ['Continuer', 'passer au cycle suivant'], prolonger: ['Prolonger', 'garder ce cycle plus longtemps'], terminer: ['Terminer', 'sans cycle suivant pour l\'instant'], pause: ['Pause', 'repos, puis on verra'] }, semaines: (/** @type {number} */ n) => `${n} semaine${n > 1 ? 's' : ''}`, combien: 'Combien de temps',
      pourquoi: 'Pourquoi ce choix (facultatif)', avec: (/** @type {string} */ n) => `Avec ${n}, ce cycle`, avecAide: 'clarté, écoute, confiance · facultatif', bilan: 'Ce qui a marché, ce qui a manqué', bilanAide: 'quelques mots · facultatif', plusTard: 'Plus tard', choisir: 'Choisis d\'abord la suite.', arret: 'Les séances à venir de ce cycle sont retirées ; celles déjà faites restent dans le Carnet.',
      confirmer: 'Arrêter ce cycle ?', partent: (/** @type {number} */ n) => n > 1 ? `${n} séances prévues partent de ton plan :` : '1 séance prévue part de ton plan :', etAutres: (/** @type {string} */ l, /** @type {number} */ n) => `${l} et ${n} autres`, rouvrirAide: 'Tu pourras rouvrir le cycle depuis sa fiche.',
      chevauche: (/** @type {string} */ n) => `La semaine ajoutée se superpose à « ${n} » : les deux plans vivent ensemble.`, prolonge: (/** @type {string} */ d) => `Cycle prolongé jusqu'au ${d}.`, termine: 'Cycle terminé.', pauseOk: (/** @type {string} */ d) => `Pause jusqu'au ${d}.`, pause: (/** @type {string} */ d) => `Pause jusqu'au ${d}`, pauseAide: 'repos choisi à la fin de ton cycle', continuer: 'Au cycle suivant.', decision: 'Mon choix', enSemaines: (/** @type {string} */ c, /** @type {number} */ n) => n ? `${c}, ${n} semaine${n > 1 ? 's' : ''}` : c
    }
  },
  // 1.5 (Q428, toile page 29, Aff1)
  affiche: {
    titre: 'Ce que j\'affiche', outils: 'éteindre ce dont tu ne te sers pas', aide: 'Éteins ce dont tu ne te sers pas. Rien n\'est effacé : tu rallumes, et tout revient.',
    groupes: { pratique: 'Ce que je pratique', note: 'Ce que je note', explique: 'Ce que l\'app m\'explique' },
    parties: { falaise: ['Falaise', '▶, Plan, lieux, stats'], grandesVoies: ['Grandes voies', 'dans la falaise'], competition: ['Compétition', '▶, Plan, Carnet'], journal: ['Journal de vie', 'lectures, rencontres, stages, réflexions'], doigts: ['Suivi des doigts', 'un avertissement s\'affiche avant'], sante: ['Coller depuis Santé', 'un bouton dans Mon jour, pour le sommeil'],
      conseils: ['Conseils sur la semaine', 'dans Plan, quand tu en fais nettement plus que d\'habitude'], recos: ['Recommandations', 'éteintes, les constats restent, sans proposition'], lundi: ['Point du lundi', 'dans Plan, en début de semaine'], stats: ['Stats', 'dans Data › Évolution'], coachs: ['Coachs', 'dans Data › Évolution, le programme d\'un coach dans Plan'] },
    activites: (/** @type {number} */ a, /** @type {number} */ m) => `${a} affichée${a > 1 ? 's' : ''}${m ? `, ${m} masquée${m > 1 ? 's' : ''}` : ''}`, tests: (/** @type {number} */ a, /** @type {number} */ n) => `${a} coché${a > 1 ? 's' : ''} sur ${n}`, testsLigne: 'Tests', monJour: 'Options de Mon jour',
    toujours: 'Toujours là', toujoursAide: 'Plan, Carnet, ▶, Data, Outils, la sauvegarde, et une douleur importante. Tes séances restent toutes dans le Carnet.', toutRallumer: 'Tout rallumer', rallume: 'Tout est rallumé.'
  },
  // 1.9 (PR4) : les conseils sur la semaine
  conseils: {
    titre: 'Un conseil sur ta semaine', cetteSemaine: 'Cette semaine :', semaineDu: (/** @type {string} */ d) => `Semaine du ${d} :`,
    semaine: (/** @type {number} */ n, /** @type {number} */ h, /** @type {number} */ max) => h ? `${n} séances, ${h} d'habitude` : `${n} séances, plus de ${max}`,
    suite: (/** @type {number} */ n, /** @type {string} */ a, /** @type {string} */ b, /** @type {number} */ h) => `${n} jours de grimpe de suite, de ${a} à ${b}${h ? `, ${h} d'habitude` : ''}`,
    jour: (/** @type {number} */ n, /** @type {string} */ j) => `${n} séances le même jour, ${j}`,
    habitude: (/** @type {number} */ n, /** @type {{seances: number, jours: number, suite: number}} */ h) => `D'habitude, sur tes ${n} dernières semaines notées : ${h.seances} séance${h.seances > 1 ? 's' : ''} par semaine, ${h.jours} jour${h.jours > 1 ? 's' : ''} de grimpe, ${h.suite || 'aucun'} de suite.`,
    fixe: (/** @type {number} */ n) => `L'app se sert de ses limites de départ : ton habitude n'est pas encore connue (il faut ${n} semaines notées), ou une douleur ou une fatigue est en cours.`,
    aide: 'Tous tes plans sont regardés ensemble. Ce n\'est jamais un blocage : c\'est toi qui décides.', regler: 'Régler ces conseils', eteindre: 'Ne plus les montrer', eteint: 'Conseils éteints. Ils se rallument dans Réglages › Ce que j\'affiche.',
    reglerAide: 'L\'app te compare à ta semaine habituelle. Elle parle quand tu dépasses à la fois le pourcentage et le nombre de séances. Les limites de départ servent tant que ton habitude n\'est pas connue, ou si quelque chose fait mal ou fatigue.'
  },
  // 1.9 : régler un nombre là où il se lit (noyau/reglages.js)
  // 1.9 (PR12) : une réponse, des valeurs de départ
  entrainement: {
    titre: 'Comment tu t\'entraînes ?', depart: 'Ça règle seulement ce que l\'app te propose au début. Tout se change ensuite dans Réglages.',
    modes: { debute: ['Je débute', 'l\'app te propose tes séances et des exercices simples'], seul: ['Je m\'entraîne seul', 'l\'app te propose tes séances et des exercices à ton niveau'], coach: ['J\'ai un coach ou un programme', 'l\'app n\'invente rien : tu écris ton programme, elle le suit'] },
    pasDit: 'Pas encore dit', aideCourte: 'règle des valeurs de départ, n\'efface rien', aide: 'L\'app te montre d\'abord ce qui changerait.',
    departs: { seances: 'L\'app propose le contenu des séances', exercices: 'Exercices montrés d\'abord', kilos: 'Kilos sur les exercices de force' }, aides: { seances: 'Éteint, un nouveau cycle commence avec des séances vides, à écrire.', kilos: 'Allumé au départ ; se change aussi sur chaque exercice.' },
    ordres: { debutant: 'pour débuter', niveau: 'à mon niveau', tous: 'tous' }, oui: 'oui', non: 'non', ceQuiChange: 'Voilà ce qui changerait :', vers: (/** @type {string} */ a, /** @type {string} */ b) => `${a} → ${b}`, rienEfface: 'Rien n\'est effacé. Chaque réglage se change aussi tout seul.', garder: 'Garder mes réglages', appliquer: 'Appliquer',
    siTuVeux: 'À allumer si ça te sert', siTuVeuxAide: 'Éteint pour l\'instant. Tout se change dans Réglages.', poids: 'Force des doigts rapportée au poids', poidsAide: 'Ton poids est demandé seulement le jour du test.', doigts: 'Suivi des suspensions', doigtsAide: 'Tes secondes sur les doigts, semaine par semaine. Un avertissement d\'abord.', cotes: 'Gauche et droite s\'allument exercice par exercice et test par test.', allume: 'C\'est allumé.', plusTard: 'Plus tard'
  },
  // 1.9 (PR5, PB2) : la fiche d'un projet
  projet: {
    methode: 'Ma méthode', methodeAide: 'Mouvement par mouvement, comme tu te le dirais. Par exemple : pied gauche haut avant de lâcher la réglette.', plusMethode: '+ Ma méthode', changerMethode: 'Changer ma méthode', prive: 'Reste sur ton téléphone, jamais dans une salle ou un topo que tu partages.', facultatif: 'facultatif',
    phrase: 'Une phrase sur cet essai', phraseAide: 'Ce qui a coincé, ce qui a marché.', phraseDernier: 'Une phrase sur le dernier essai', courbe: 'Mon point haut', pointHaut: (/** @type {string} */ t) => `point haut : ${t}`, top: 'en haut, avec du repos',
    haut: (/** @type {number} */ n, /** @type {number} */ t, /** @type {boolean} */ voie) => `${n === 1 ? voie ? '1re' : '1er' : `${n}e`} ${voie ? 'dégaine' : 'mouvement'}${t ? ` sur ${t}` : ''}`, joursAnciens: (/** @type {number} */ n) => n > 1 ? `Voir les ${n} jours d'avant` : 'Voir le jour d\'avant', jusquOu: 'Jusqu\'où ?', dernierMouvement: 'le dernier mouvement réussi', mouvements: 'Nombre de mouvements', mouvementsAide: 'pour noter jusqu\'où tu vas',
    nEssais: (/** @type {number} */ n, /** @type {number} */ ok) => `${n} essai${n > 1 ? 's' : ''}${ok && n > 1 ? `, ${ok} réussi${ok > 1 ? 's' : ''}` : ''}`, enFaire: 'En faire un projet ?', enFaireAide: (/** @type {number} */ n) => `Au moins ${n} essais sans réussir. Un projet revient en tête, avec ta méthode. L'app ne le redemandera pas.`, oui: 'Projet', non: 'Non'
  },
  // 1.9 (PR13) : où ça fait mal, précisément
  zones: {
    details: { doigts: { pouce: 'Pouce', index: 'Index', majeur: 'Majeur', annulaire: 'Annulaire', auriculaire: 'Auriculaire' }, coude: { interieur: 'Intérieur', exterieur: 'Extérieur' } },
    quelDoigt: 'Quel doigt', ouCoude: 'De quel côté du coude', facultatif: 'facultatif', plus: '+ Une zone', ajouter: 'Ajouter une zone', nom: 'Son nom', exemple: 'par exemple : mollet', manque: 'Donne un nom à cette zone.', retirer: 'retirer de ma liste ; ce qui est noté reste',
    precis: (/** @type {string} */ nom, /** @type {string} */ zone, /** @type {string} */ d) => { const x = T.zones.details[/** @type {'doigts'} */ (zone)]?.[/** @type {'index'} */ (d)]; return !x ? nom : zone === 'doigts' ? x : `${nom} ${x.toLowerCase()}`; }
  },
  // 1.9 (PR11) : les jours durs pour les doigts
  doigtsDurs: {
    titre: 'Jours durs pour les doigts', cette: (/** @type {number} */ n) => n > 1 ? `${n} jours durs cette semaine` : n ? '1 jour dur cette semaine' : 'aucun cette semaine', habitude: (/** @type {number|null} */ h) => h === null ? 'ton habitude n\'est pas encore connue' : h ? `${h} d'habitude` : 'aucun d\'habitude',
    aide: (/** @type {number} */ n) => `Un jour compte s'il a des suspensions, ou au moins ${n} essais à ton niveau tenu ou plus dur. Rien à noter en plus. Sans niveau tenu, seules les suspensions comptent.`, repere: 'C\'est un repère, pas un avis médical : les tendons s\'adaptent bien plus lentement que les muscles.', regler: 'Régler', beaucoup: 'Nettement plus que d\'habitude. Un jour facile de plus aide les doigts à récupérer.',
    jour: (/** @type {number} */ e, /** @type {number} */ s) => [e ? `${e} essai${e > 1 ? 's' : ''} dur${e > 1 ? 's' : ''}` : '', s ? 'suspensions' : ''].filter(Boolean).join(' · '), aucun: 'Aucun jour dur ces 8 dernières semaines.', parSemaine: 'Semaine par semaine', aria: (/** @type {string} */ v) => `Jours durs par semaine : ${v}`, conseil: (/** @type {number} */ n, /** @type {number} */ h) => `${n} jours durs pour les doigts, ${h} d'habitude`
  },
  // 1.9 (PR9) : les dates qui comptent
  rendezvous: {
    titre: 'Cette date, c\'est', noms: { grand: 'Un grand rendez-vous', important: 'Important', plaisir: 'Pour le plaisir' }, court: { grand: 'grand rendez-vous', important: 'important', plaisir: 'plaisir' }, aides: { grand: 'ta saison se construit autour, une semaine allégée juste avant', important: 'les derniers jours plus légers', plaisir: 'ton plan ne change pas' },
    seule: 'Si c\'est ta seule date, elle est prise comme grand rendez-vous.', uneDate: 'Ta date', alleger: 'Alléger avant ta date', dans: (/** @type {string} */ t, /** @type {string} */ q) => `${t}, ${q} :`, ligne: (/** @type {number} */ n) => n > 1 ? `${n} séances à alléger avant` : 'une séance à alléger avant',
    pourquoiGrand: 'Avant un grand rendez-vous, on arrive reposé : des séances plus courtes, moins dures.', pourquoiImportant: 'Les derniers jours plus légers suffisent.', aide: 'Un repère de l\'app, pas une règle : ton corps et ton coach passent avant. Seules ces séances changent.', regler: 'Régler', effort: (/** @type {number} */ n) => `effort ${n} au plus`,
    allegerN: (/** @type {number} */ n) => n > 1 ? `Alléger ces ${n} séances` : 'Alléger cette séance', fait: (/** @type {number} */ n) => n > 1 ? `${n} séances allégées.` : 'Séance allégée.', plusGrand: '+ Un autre grand rendez-vous', autreGrand: 'Un autre grand rendez-vous', autreGrandAide: 'La saison se construit autour de chacun.', vers: (/** @type {string} */ t) => `vers ${t}`,
    saison: { recuperer: 'Récupérer', retravailler: 'Retravailler', entretenir: 'Entretenir' }, proches: (/** @type {string} */ a, /** @type {string} */ b, /** @type {number} */ n) => `« ${a} » et « ${b} » sont proches${n ? ` (${n} semaine${n > 1 ? 's' : ''})` : ''} : entre les deux, l'app propose seulement de récupérer et d'entretenir.`
  },
  // 1.9 (PR19) : la grille et la semaine qui voyage
  grille: {
    ecran: 'Grille du programme', ouvrir: 'Remplir la grille, semaine par jour', ouvrirAide: 'Le plus rapide pour recopier un programme déjà écrit.', aide: 'Touche une case pour voir ou écrire ses séances. Touche « S1 » pour recopier la semaine.', semaine: (/** @type {number} */ n) => `Semaine ${n}`, options: (/** @type {number} */ n) => `Semaine ${n} : recopier ou vider`, repos: 'repos',
    titre: 'Titre (facultatif)', etapes: 'Étapes (une par ligne)', etapesAide: 'par exemple :\nÉchauffement 20 min\n4 × 4 blocs, 3 min de repos', consigne: 'Consigne (facultatif)', plus: '+ Une séance', vide: 'Rien ce jour-là.', retirer: 'Retirer cette séance', pleine: 'Toutes tes activités sont déjà ce jour-là.', deja: (/** @type {string} */ a) => `${a} est déjà ce jour-là.`,
    recopier: 'Recopier sur toutes les semaines suivantes', recopierAide: 'elles sont remplacées ; tu peux ensuite en changer une', recopierUne: (/** @type {number} */ n) => `Recopier sur la semaine ${n} seulement`, vider: 'Vider cette semaine', recopiee: (/** @type {number} */ n) => `Semaine ${n} recopiée.`, total: (/** @type {number} */ n) => n > 1 ? `${n} séances en tout` : `${n} séance en tout`, etapesBtn: 'Revenir aux étapes', creer: 'Enregistrer le cycle'
  },
  semaineCoach: {
    titre: 'Échanger une semaine avec mon coach', titreAide: 'un tableau à changer dans Excel ou Numbers', envoyer: 'Envoyer mes semaines', envoyerSous: 'un tableau, une ligne par séance', recevoir: 'Relire le tableau du coach', recevoirSous: 'avant et après, séance par séance',
    envoyerAide: 'Ton coach change, ajoute ou enlève des lignes, puis te renvoie le tableau. Il n\'a pas besoin de l\'app.', enClair: 'Ce fichier n\'est pas chiffré.', enClairAide: 'Il contient seulement tes séances prévues : ni santé, ni résultats, ni ton nom.', aPartirDe: 'À partir de', combien: 'Combien', cette: 'cette semaine', prochaine: 'la prochaine', nSemaines: (/** @type {number} */ n) => `${n} semaine${n > 1 ? 's' : ''}`, envoyerBtn: 'Envoyer le tableau', fichier: 'semaine', pret: 'Tableau enregistré dans tes fichiers.', rienAEnvoyer: 'Aucune séance à faire sur cette période.',
    pasTableau: 'Ce fichier n\'est pas un tableau de séances. Demande un export en CSV (dans Excel : Enregistrer sous ; dans Numbers : Exporter vers CSV).', ecran: 'Ce que ton coach a changé', nChangements: (/** @type {number} */ n) => n > 1 ? `${n} changements` : `${n} changement`, qui: 'Changé par', unCoach: 'un coach', rien: 'Rien n\'a changé', rienAide: 'Le tableau dit la même chose que ton plan.', toutAccepter: 'Tout accepter', toutGarder: 'Tout garder comme avant',
    sortes: { change: 'changée', neuve: 'nouvelle', retirer: 'retirée' }, accepter: 'Accepter', garder: 'Ne rien changer', supprimer: 'Supprimer', retireeAide: 'Cette séance n\'est plus dans le tableau. La supprimer de ton plan ?', champs: { jour: 'Jour', moment: 'Moment', activite: 'Activité', titre: 'Titre', duree: 'Durée', effort: 'Effort visé', etapes: 'Étapes', consigne: 'Consigne', planB: 'Plan B' },
    incomprises: (/** @type {number} */ n) => n > 1 ? `${n} lignes pas comprises` : '1 ligne pas comprise', incomprisesAide: 'L\'app ne devine pas : corrige-les dans le tableau, ou change la séance à la main.', ligneN: (/** @type {number} */ n) => `Ligne ${n}`, raisons: { jour: 'le jour n\'est pas une date', activite: 'cette activité n\'est pas dans ton app', duree: 'la durée n\'est pas un nombre de minutes', effort: 'l\'effort va de 0 à 10', moment: 'matin, après-midi ou soir', repere: 'son repère ne correspond à aucune séance, ou sert deux fois' },
    pareilles: (/** @type {number} */ n) => n > 1 ? `${n} séances n'ont pas changé.` : 'Une séance n\'a pas changé.', faites: (/** @type {number} */ n) => n > 1 ? `${n} séances déjà faites restent telles quelles.` : 'Une séance déjà faite reste telle quelle.', appliquer: (/** @type {number} */ n) => n ? `Enregistrer (${n})` : 'Enregistrer', fait: (/** @type {number} */ n) => n > 1 ? `${n} séances mises à jour.` : 'Séance mise à jour.'
  },
  // 1.9 (PR21)
  importMesures: { titre: 'Relire des mesures', aide: 'le fichier « mesures.csv » d\'un export de l\'app, avec un aperçu', pas: 'Ce fichier n\'est pas « mesures.csv » : il faut au moins les colonnes date, test et valeur.', neuves: (/** @type {number} */ n) => n > 1 ? `${n} valeurs à ajouter.` : n ? '1 valeur à ajouter.' : 'Rien à ajouter.', deja: (/** @type {number} */ n) => n > 1 ? `${n} sont déjà dans ton carnet.` : '1 est déjà dans ton carnet.', incomprises: (/** @type {number[]} */ l) => `Pas comprise${l.length > 1 ? 's' : ''} : ligne${l.length > 1 ? 's' : ''} ${l.slice(0, 8).join(', ')}${l.length > 8 ? '…' : ''}.`, autres: (/** @type {number} */ n) => `et ${n} de plus`, ajouter: (/** @type {number} */ n) => n > 1 ? `Ajouter ces ${n} valeurs` : 'Ajouter cette valeur', fait: (/** @type {number} */ n) => n > 1 ? `${n} valeurs ajoutées.` : 'Valeur ajoutée.' },
  // 1.9 (PR14)
  pan: { titre: 'C\'est un pan à inclinaison réglable', titreAide: 'l\'inclinaison se choisit à la séance ; un bloc à deux inclinaisons compte comme deux blocs', angle: 'Inclinaison du pan', aide: 'gardée avec chaque essai', degres: (/** @type {number} */ a) => `${a}°` },
  // 1.9 (PR18)
  anPasse: { test: 'Il y a 1 an', ilYa: (/** @type {number} */ n) => `Il y a ${n} ans`, saison: 'À la même période l\'an dernier', saisonAvant: 'La saison d\'avant', avant: 'avant', cette: 'cette saison', seances: 'Séances', temps: 'Temps de pratique' },
  // 1.9 (PR2) : la force notée
  force: {
    titre: 'Ma force', series: 'Mes séries', pareilles: 'Toutes pareilles', separees: 'Séries différentes', nSeries: 'Séries', reps: 'Répétitions', secondes: 'Secondes', kilos: 'Kilos en plus',
    kilosAide: 'Kilos ajoutés à ton corps. Avec un moins : kilos en moins, par exemple avec un élastique ou une poulie.', plusSerie: '+ Une série', moinsSerie: '− Une série', rien: 'séries : rien de noté', prevu: 'prévu : touche pour confirmer',
    derniere: (/** @type {string} */ d) => `le ${d} : touche pour confirmer`, confirmer: (/** @type {string} */ x) => `Confirmer ${x}`, changer: (/** @type {string} */ n) => `Changer les séries : ${n}`,
    progression: 'Ma progression', nFois: (/** @type {number} */ n) => n > 1 ? `${n} fois notées` : '1 fois notée', le: (/** @type {string} */ d) => `le ${d}`, mieux: (/** @type {string} */ v, /** @type {string} */ d) => `ta meilleure fois : ${v}, le ${d}`,
    courbe: (/** @type {string} */ n, /** @type {string} */ v) => `${n}, au fil du temps : ${v}`, courbeKg: 'La courbe suit la charge la plus lourde de chaque fois.', courbeS: 'La courbe suit la plus longue série de chaque fois.', courbeReps: 'La courbe suit la plus longue série de chaque fois.',
    compter: 'Ce que je compte', comptes: { reps: 'Répétitions', duree: 'Secondes', rien: 'Rien' }, cotes: 'Gauche et droite à part', aides: { kilos: 'Éteint, tu notes seulement les séries.', cotes: 'Pour voir un côté plus fort que l\'autre.' }
  },
  reglerIci: {
    revenir: 'Revenir aux valeurs de l\'app', garde: 'Réglage enregistré.', depart: (/** @type {string} */ x) => `valeur de l'app : ${x}`,
    noms: /** @type {Record<import('./noyau/reglages.js').CleReglage, [string, (n: number) => string]>} */ ({
      habSemaines: ['Mon habitude se lit sur', n => `${n} semaines notées`], habPct: ['Parler à partir de', n => `${n} % de plus`], habPlus: ['et d\'au moins', n => `${n} séance${n > 1 ? 's' : ''} de plus`], habSuite: ['Jours de grimpe de suite', n => `${n} de plus que d'habitude`],
      fixeSuite: ['Limite de départ, jours de suite', n => `${n} jour${n > 1 ? 's' : ''}`], fixeSemaine: ['Limite de départ, par semaine', n => `${n} séance${n > 1 ? 's' : ''}`],
      essaisProjet: ['Proposer un projet après', n => `${n} essai${n > 1 ? 's' : ''} raté${n > 1 ? 's' : ''}`], essaisDoigts: ['Un jour dur pour les doigts', n => `${n} essai${n > 1 ? 's' : ''} ou plus`],
      chargeVoie: ['Un essai en voie, dehors', n => `${n} min`], chargeBloc: ['Un essai en bloc, dehors', n => `${n} min`], reposComp: ['Repos automatique en compétition', n => n ? 'oui' : 'non'],
      joursImportant: ['Avant une date importante', n => `${n} jour${n > 1 ? 's' : ''} plus léger${n > 1 ? 's' : ''}`], semainesGrand: ['Avant un grand rendez-vous', n => `${n} semaine${n > 1 ? 's' : ''} allégée${n > 1 ? 's' : ''}`], ecartGrands: ['Deux grands rendez-vous sont trop proches à moins de', n => `${n} semaines`]
    })
  },
  // 1.5 (Q430, toile page 29, Doi1 et Doi2)
  doigts: {
    titre: 'Doigts', avertTitre: 'Avant d\'allumer le suivi des doigts', avert: ['Les tendons et les poulies s\'adaptent bien plus lentement que les muscles : des mois, pas des semaines.', 'Ce suivi compte tes suspensions. Il ne te donne pas de programme, et ne dit jamais que c\'est sans risque.', 'Si tu débutes, ou si tu as mal aux doigts, laisse les suspensions de côté et parles-en à un professionnel.'], allumer: 'J\'ai compris, allumer', laisser: 'Laisser éteint',
    conseil: 'Arrête dès que ça fait mal, et laisse des jours de repos entre deux séances de doigts.', douleurEnCours: 'Tu as noté une douleur aux doigts qui dure : ce n\'est pas le moment de te suspendre. Fais-la examiner.',
    seance: (/** @type {string} */ d) => `séance de prépa en cours · ${d}`, suspensions: 'Suspensions', commeAvant: 'comme la dernière fois', regler: 'à régler', prise: ['Prise', 'épaisseur de la réglette'], duree: ['Durée', 'par suspension'], series: ['Séries', ''], poids: ['Poids', 'moins = allégé, plus = lesté'], mm: (/** @type {number} */ n) => `${n} mm`, s: (/** @type {number} */ n) => `${n} s`, kg: (/** @type {number} */ n) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)} kg`, moins: (/** @type {string} */ l) => `${l} : moins`, plus: (/** @type {string} */ l) => `${l} : plus`, changer: (/** @type {string} */ l, /** @type {string} */ v) => `${l} : ${v}, choisir`,
    minuteur: (/** @type {number} */ n, /** @type {number} */ s) => `Minuteur : ${n} × ${s} s, repos 2:00`, mal: 'Mal aux doigts ?', non: 'Non', oui: 'Oui…', malAide: '« Oui » ouvre l\'écran Douleur habituel : doigt, côté, intensité.', annuler: 'Annuler', note: 'Suspensions notées.', noter: 'Noter des suspensions', noterAide: 'suivi des doigts',
    cetteSemaine: 'Cette semaine', enSeances: (/** @type {number} */ n) => `de suspension en ${n} jour${n > 1 ? 's' : ''}`, rien: 'pas de suspension cette semaine', compare: (/** @type {number} */ p) => ` · ${p >= 0 ? '+' : '−'}${Math.abs(p)} % par rapport à tes 4 dernières semaines`, tropTot: 'La comparaison commence après 2 semaines notées.', seuil: 'Pas encore de seuil relu par un professionnel : ce mot est un repère de l\'app, pas un avis médical.',
    parSemaine: 'Secondes par semaine', legende: 'À droite : cette semaine.', enCours: 'La semaine n\'est pas finie : la comparaison se fait dimanche.', aria: (/** @type {string} */ t) => `Secondes de suspension par semaine : ${t}`, semaineN: (/** @type {number} */ n) => `S${n}`, ligne: (/** @type {string} */ p, /** @type {number} */ n, /** @type {number} */ s, /** @type {string} */ k) => `${p} · ${n} × ${s} s${k ? ` · ${k}` : ''}`, puis: ', puis ', douleurs: 'Douleurs aux doigts', aucuneDouleur: 'aucune depuis 8 semaines', nDouleurs: (/** @type {number} */ n) => `notée${n > 1 ? 's' : ''} ${n} fois en 8 semaines`,
    aPart: 'Ces secondes ne s\'ajoutent pas à ta charge : une séance de doigts courte peut fatiguer plus qu\'elle n\'en a l\'air.', eteindre: 'Éteindre le suivi des doigts', eteint: 'Suivi éteint. Tes suspensions sont gardées.', supprimee: 'Suspension supprimée.', supprimer: 'Supprimer', vide: 'Aucune suspension notée pour l\'instant.', carte: (/** @type {number} */ s, /** @type {number} */ j) => s ? `${s} s cette semaine, en ${j} jour${j > 1 ? 's' : ''}` : 'rien cette semaine', total: (/** @type {number} */ s) => `${s} s en tout`
  },
  // 1.5 (Q429, toile page 29, Gv1)
  grandeVoie: {
    interrupteur: 'Grande voie', interrupteurAide: 'plusieurs longueurs, notées une par une', longueurs: 'Longueurs', L: (/** @type {number} */ n) => `L${n}`, longueurN: (/** @type {number} */ n) => `Longueur ${n}`, resume: (/** @type {number} */ n, /** @type {number} */ m) => `${n} longueur${n > 1 ? 's' : ''}${m ? ` · ${m} m` : ''}`, plus: '+ Longueur', retirer: (/** @type {number} */ n) => `Retirer la longueur ${n}`, retirerDerniere: 'Retirer la dernière', gardee: 'Cette longueur a déjà été notée : elle reste.', metres: 'mètres', coteDe: (/** @type {number} */ n) => `Cote de la longueur ${n}`, longueurDe: (/** @type {number} */ n) => `Mètres de la longueur ${n}`, sansCote: '?', max: (/** @type {string} */ c) => `la plus dure : ${c}`,
    tete: 'En tête', second: 'En second', enTete: 'en tête', enSecond: 'en second', reussie: 'Réussie', pasReussie: 'Pas réussie', reussieMot: '✓ réussie', pasReussieMot: '✗ pas réussie', maintenant: 'maintenant', touche: 'touche la cote pour la changer', compte: 'Seules les longueurs réussies en tête comptent dans ton niveau falaise.', arreter: 'Je m\'arrête ici', fini: 'Toutes les longueurs sont notées.', corriger: 'Touche une longueur pour la corriger.', avec: (/** @type {string} */ n) => `avec ${n}`, seance: 'Séance',
    grimper: 'Grimper cette grande voie', bilan: (/** @type {number} */ a, /** @type {number} */ n) => `${a} / ${n} longueurs`, faite: '✓ en entier', effacer: 'Effacer la note de cette longueur', effacee: 'Note effacée.', mot: 'grande voie', changee: 'La cote est changée dans le topo.'
  },
  // 1.5 (Q431, Q442)
  coller: {
    bouton: 'Coller depuis Santé', lu: (/** @type {string} */ v) => `Sommeil : ${v}. Vérifie, puis enregistre.`, pasSommeil: 'Le texte copié n\'est pas un sommeil de Santé. Lance d\'abord ton raccourci « Sommeil ».', autreJour: (/** @type {string} */ d) => `Attention : cette nuit est celle du ${d}, pas celle de ce jour.`, refuse: 'Ton téléphone n\'a pas donné le texte copié. Colle-le ici :', champ: 'Texte copié par le raccourci', rien: 'Rien n\'est gardé avant « Enregistrer ».'
  },
  etat: {
    titre: 'État', semaines: ['4 sem.', '3 mois', '1 an'], forme: 'Forme', nuit: 'Nuit', moyenne: (/** @type {string} */ m) => `moyenne ${m}`, notes: (/** @type {number} */ n) => `${n} jour${n > 1 ? 's' : ''} noté${n > 1 ? 's' : ''}`,
    pasAssez: 'pas assez de données', heures: 'Heures de sommeil', options: 'Ce que je suis dans Mon jour', optionsAide: 'nuit, forme et douleur, toujours · le reste au choix', derniere: (/** @type {string} */ v) => `dernière ${v}`,
    cycle: 'Cycle menstruel', jourDuCycle: (/** @type {number} */ n) => `jour ${n} du cycle`
  },
  capacites: {
    titre: 'Capacités', vues: { profil: 'Profil', qualite: 'Par qualité', historique: 'Historique' },
    qualites: { doigts: 'Doigts', tirage: 'Tirage', gainage: 'Gainage', souplesse: 'Souplesse', endurance: 'Endurance', puissance: 'Puissance', condition: 'Condition', technique: 'Technique', mental: 'Mental' },
    profilAria: 'Profil des capacités', legende: 'Plein = tes derniers tests · pointillés = il y a un an, ou ton premier test. Le bord est ton meilleur à toi. En gris : pas encore testé.',
    profilVide: 'Ton profil apparaît dès 3 qualités testées.', calcul: 'Chaque valeur est comparée à ton propre record, jamais à quelqu\'un d\'autre. Technique et mental viennent de ton auto-évaluation de 1 à 5. Tendance : tes 4 dernières valeurs ; +3 % ou plus = en hausse, −10 % ou plus = à surveiller ; moins de 3 valeurs = pas assez de données.',
    auto: 'auto-évaluation', ilYaTests: (/** @type {string} */ v, /** @type {number} */ n) => `${v} il y a ${n} tests`, avant: (/** @type {string} */ v) => `avant ${v}`, aucuneValeur: 'pas encore de valeur', travail: (/** @type {number} */ n) => `${n} exercice${n > 1 ? 's' : ''} fait${n > 1 ? 's' : ''} ces 3 derniers mois`,
    journee: 'Faire une journée tests', journeeAide: 'guidée, avec le minuteur', prevoir: 'Prévoir une journée tests', prochaine: 'Prochaine journée tests', batterie: 'Ma batterie de tests', nTests: (/** @type {number} */ n) => `${n} test${n > 1 ? 's' : ''}`,
    noter: '+ Noter une valeur', record: 'Ton meilleur', valeursTitre: 'Valeurs', supprimer: 'Supprimer cette valeur', supprimee: 'Valeur supprimée.', deMonJour: 'Notée dans Mon jour (médiane de la semaine).', exercices: 'Exercices qui la travaillent', protocole: 'Protocole',
    gauche: (/** @type {string} */ v) => `gauche ${v}`, droite: (/** @type {string} */ v) => `droite ${v}`, ecart: (/** @type {number} */ p, /** @type {boolean} */ g) => `${p} % d'écart : côté ${g ? 'gauche' : 'droit'} plus faible. C'est lui qui compte dans ton profil et dans Cap.`, sansEcart: 'Tes deux côtés sont pareils.',
    relatifAide: 'En % de ton poids : (poids + charge) ÷ poids.', sansCote: 'sans côté', sansPoids: 'Notées sans ton poids', sansPoidsAide: 'Elles restent ici, hors de la courbe. Touche une valeur pour ajouter ton poids de ce jour-là.', poidsCeJour: 'Ton poids ce jour-là (kg)',
    vide: 'Aucun test noté', videAide: 'Une journée tests au début et à la fin d\'un cycle suffit pour voir ce qui change.'
  },
  batterie: {
    titre: 'Batterie de tests', amoi: 'à moi', change: 'modifié', plus: 'plus = mieux', moins: 'moins = mieux', technique: 'Technique et mental',
    auto: 'Auto-évaluation', autoAide: '1 à 5 · lecture, pieds, chute, gestion de l\'échec', aide: 'Décocher un test le retire des journées tests, sans effacer ses valeurs. Protocoles à relire avec un professionnel.',
    cocher: (/** @type {string} */ n) => `${n}, dans les journées tests`, nouveau: 'Nouveau test', modifier: 'Modifier le test', nom: 'Nom', qualite: 'Qualité', unite: 'Unité', uniteAide: 's, min, kg, cm, m, bpm, ou rien', sens: 'Le mieux, c\'est', haut: 'Plus haut', bas: 'Plus bas',
    protocole: 'Protocole', protocoleAide: 'toujours le même, pour pouvoir comparer', essais: 'Essais', repos: 'Repos entre deux essais', nomPris: 'Ce nom est déjà pris.', nomManque: 'Donne un nom au test.', renommer: 'Et les anciennes valeurs ?', renommerAide: (/** @type {string} */ a, /** @type {string} */ b, /** @type {number} */ n, /** @type {number} */ c) => `« ${a} » devient « ${b} ». ${[n ? `${n} valeur${n > 1 ? 's' : ''} notée${n > 1 ? 's' : ''}` : '', c ? `${c} critère${c > 1 ? 's' : ''} de Cap` : ''].filter(Boolean).join(' et ')} porte${n + c > 1 ? 'nt' : ''} encore l'ancien nom.`,
    memeTest: 'C\'est le même test', memeTestAide: 'elles suivent le nouveau nom', autreTest: 'Le test a changé', autreTestAide: (/** @type {string} */ a) => `elles restent sous « ${a} », dans Capacités › Historique`, ancienTest: 'ancien test', supprimer: 'Supprimer ce test', supprimerAide: 'Ses valeurs déjà notées restent dans ton carnet.', supprime: 'Test supprimé.', original: 'Revenir à l\'original',
    cotes: 'Un côté après l\'autre', relatif: 'Rapporté au poids', aides: { cotes: 'Gauche et droite notées à part, avec l\'écart.', relatif: 'Ton poids est demandé seulement le jour du test. Tu lis un % : tes kilos restent tels que tu les notes.' }, laPrise: 'Prise', laTenue: 'Durée tenue', prise: (/** @type {number} */ n) => `Prise de ${n} mm`,
    avantLe: (/** @type {string} */ d) => `avant le ${d}`, conditionsAide: (/** @type {number} */ n) => `La prise ou la durée a changé, et ${n > 1 ? `${n} valeurs sont déjà notées` : '1 valeur est déjà notée'}.`, memeConditions: 'tout reste sur la même courbe', autreConditions: 'C\'est un nouveau test',
    doigtsTitre: 'Tests de doigts', doigtsAide: 'Les doigts s\'adaptent lentement : des années, pas des semaines. Ces tests chargent fort les tendons et les poulies. À garder pour plus tard si tu débutes, et jamais avec une douleur aux doigts.', doigtsOui: 'Je l\'ajoute quand même'
  },
  tests: {
    titre: 'Journée tests', nTests: (/** @type {number} */ n) => `${n} test${n > 1 ? 's' : ''}`, testN: (/** @type {number} */ i, /** @type {number} */ n, /** @type {string} */ q) => `Test ${i} / ${n} · ${q}`, demarrer: 'Démarrer', stop: 'Stop', saisir: 'Saisir à la main',
    essai: (/** @type {number} */ i, /** @type {number} */ n) => i > n ? `essai ${i}` : `essai ${i} / ${n}`, meilleur: (/** @type {string} */ v) => `meilleur : ${v}`, avant: (/** @type {string} */ v, /** @type {string} */ d) => `avant : ${v} (${d})`, premiere: 'première fois',
    batterie: 'La batterie du jour', fait: 'fait', enCours: 'en cours', suivant: 'Test suivant', auto: 'Auto-évaluation technique et mental', autoAide: 'Où tu en es aujourd\'hui, de 1 (à travailler) à 5 (solide).',
    autoLignes: { 'Lecture · auto-évaluation': ['Lecture', 'prévoir les mouvements'], 'Pieds · auto-évaluation': ['Pieds', 'précision, confiance'], 'Chute · auto-évaluation': ['Chute', 'grimper sans la craindre'], 'Échec · auto-évaluation': ['Gestion de l\'échec', 'rester lucide après un raté'] },
    aide: 'Chaque valeur rejoint ton profil (Data › Corps › Mes capacités). Un test sauté reste vide, sans pénalité.', fin: 'Fin des tests', valeur: (/** @type {string} */ u) => `Valeur${u ? ` (${u})` : ''}`, valeurFausse: 'Un nombre, par exemple 12,5.', retirer: (/** @type {string} */ v) => `Retirer l'essai ${v}`, retire: 'Essai retiré.',
    choisir: 'Choisir les tests du jour', choisirAide: 'pour cette journée seulement', aucun: 'Aucun test coché dans ta batterie.', ouvrirBatterie: 'Ouvrir la batterie', resultats: 'Résultats', sansResultat: 'Aucune valeur notée.', prevue: 'Journée tests ajoutée au plan.', quand: 'Quel jour ?', prevueAide: 'Au début ou à la fin d\'un cycle, reposé, à la même heure si tu peux.', ajouter: 'Ajouter au plan', 
    sensKilos: 'Kilos en plus ou en moins', enPlus: 'Kilos en plus', enMoins: 'Kilos en moins', poids: 'Ton poids aujourd\'hui (kg)', poidsAide: 'Facultatif. Sans lui, tes kilos sont gardés, mais pas le %. L\'app n\'en fait ni courbe ni but.', poidsFaux: 'Un poids en kg, par exemple 62,5.', poidsNote: (/** @type {number} */ k) => `Ton poids aujourd'hui : ${String(k).replace('.', ',')} kg`, poidsANoter: 'Ton poids aujourd\'hui : à noter', quelCote: 'Quel côté',
    echauffement: 'Échauffe-toi 15 minutes avant de commencer.'
  },
  sante: {
    titre: 'Santé', enCours: 'En cours', aucune: 'Aucune douleur en cours.', notee: (/** @type {number} */ i, /** @type {number} */ n, /** @type {string} */ d) => `${i} / 10 · notée ${n} fois depuis le ${d}`, encore: (/** @type {number} */ n) => `« encore mal ? » oui × ${n}`,
    diagnostic: 'L\'app ne pose aucun diagnostic.', ouvrirEpisode: 'Ouvrir un épisode de blessure', depuisDouleur: 'à partir de cette douleur', episodes: 'Épisodes de blessure', aucunEpisode: 'Un épisode suit une blessure du début au retour : avis, rééducation, reprise.', episode: 'Épisode', enCoursMot: 'en cours', termine: 'terminé',
    parZone: 'Par zone · depuis le début', nFois: (/** @type {number} */ n, /** @type {number} */ e) => [n ? `${n} fois` : '', e ? `${e} ép.` : ''].filter(Boolean).join(' · '), ajouter: 'Ajouter', noterDouleur: 'Noter une douleur', nouvelEpisode: 'Nouvel épisode', modifierEpisode: 'Modifier l\'épisode',
    titreEpisode: 'Titre (en quelques mots)', titreAide: 'par exemple : doigt gauche', zone: 'Où ?', cote: 'Côté', debut: 'Début', creer: 'Ouvrir l\'épisode', sortes: { avis: 'Avis d\'un professionnel', reeducation: 'Rééducation', retour: 'Retour progressif', rechute: 'Rechute', note: 'Note' },
    sortesAide: { avis: 'ses mots, recopiés tels quels', reeducation: 'ce que tu fais pour te soigner', retour: 'ce que tu reprends, et comment', rechute: 'ce qui s\'est passé', note: 'ce que tu veux garder' }, plusEtape: '+ Étape', texte: 'Ton texte', date: 'Date', fin: 'Fin', finir: 'C\'est fini', finirAide: 'Plus de douleur, retour à la normale.', rouvrir: 'Rouvrir l\'épisode',
    supprimer: 'Supprimer l\'épisode', supprime: 'Épisode supprimé.', supprimerEtape: 'Supprimer cette étape', etapeSupprimee: 'Étape supprimée.', exercices: 'Exercices de rééducation', exercicesAide: 'choisis avec ton professionnel', fois: (/** @type {number} */ n) => n ? `${n} fois depuis le début` : 'pas encore fait', plusExercice: '+ Exercice', retirerExercice: (/** @type {string} */ n) => `Retirer ${n}`,
    prive: 'Donnée de santé : chiffrée, jamais partagée sans ton accord.', dureeJours: (/** @type {number} */ j) => j < 14 ? `${j} jour${j > 1 ? 's' : ''}` : `${Math.round(j / 7)} semaines`, chercher: 'Ailleurs : précise dans le titre.'
  },
  biblio: {
    titre: 'Exercices', chercher: 'Chercher un exercice', disciplines: { bloc: 'Bloc', voie: 'Voie', maison: 'Prépa' }, niveaux: ['Débutant', 'Intermédiaire', 'Avancé'], monSuivi: 'Mon suivi', etats: { decouvrir: 'À découvrir', essaye: 'Essayé', reussi: 'Réussi', maitrise: 'Maîtrisé' },
    familles: { technique: 'Technique', force: 'Force et gainage', methode: 'Méthode et endurance', prevention: 'Prévention et récupération', tests: 'Tests', amoi: 'Mes exercices' }, routines: 'Routines', genres: { echauffement: 'Échauffements', controle: 'Contrôles', retour: 'Retour au calme et soin', renfo: 'Renforcement' },
    lesFamilles: 'Familles', maitrises: 'maîtrisés', essayes: 'essayés', aDecouvrir: 'à découvrir', uneQualite: 'Une qualité…', nRoutines: (/** @type {number} */ n) => `${n} routines`, favoris: 'Favoris', aucun: 'Aucun exercice avec ces filtres.', toutEffacer: 'Effacer les filtres', nFiches: (/** @type {number} */ n) => `${n} fiche${n > 1 ? 's' : ''}`, amoi: 'à moi', changee: 'ta version', plus: 'Nouvel exercice', modifier: 'Modifier la fiche', originale: 'Revenir à l\'originale', supprimer: 'Supprimer cet exercice', supprime: 'Exercice supprimé.',
    faitAujourdhui: '+ Fait aujourd\'hui', dejaAujourdhui: '✓ Fait aujourd\'hui', nFois: (/** @type {number} */ n, /** @type {string} */ d) => n ? `fait ${n} fois · dernière le ${d}` : 'pas encore fait', depuis: 'À partir de', depuisAide: 'depuis tes débuts en escalade : un repère de prudence', dose: 'Dose', reussi: 'Réussi quand', but: 'But', comment: 'Comment faire', erreurs: 'Erreurs fréquentes', facile: 'Plus facile', difficile: 'Plus difficile', securite: 'Sécurité', ensuite: 'Ensuite', qualites: 'Qualités travaillées', tests: 'Tests liés',
    ajouterFavori: 'Ajouter aux favoris', retirerFavori: 'Retirer des favoris', nom: 'Nom', nomManque: 'Donne un nom à l\'exercice.', nomPris: 'Un exercice a déjà ce nom.', discipline: 'Discipline', niveau: 'Niveau', minutes: 'Durée', min: (/** @type {number} */ n) => `${n} min`, uneParLigne: 'une étape par ligne', choisir: 'Choisir un exercice', voir: (/** @type {string} */ n) => `Voir la fiche ${n}`, depuisBiblio: 'Depuis la bibliothèque', texteLibre: 'Ou un texte libre', dansPlan: '+ Exercice de la bibliothèque', filtrer: 'Filtrer'
  },
  // 1.2 : la falaise (D15 précisée, Q239, Q352 à Q360)
  falaise: {
    falaise: 'Falaise', falaises: 'Falaises', site: 'Site de falaise', sites: 'Mes falaises', 
    plusSite: '+ Site de falaise', nouveauSite: 'Nouveau site', nomSite: 'Nom du site', nomManque: 'Donne un nom au site.', creer: 'Créer', 
    topoAide: 'Le topo s\'encode soi-même (nom, cote, longueur, dégaines). Il se partage par fichier, en clair, sans tes essais. Tout marche sans réseau.',
    lieu: 'Lieu', changer: 'Changer ›', ajouterIci: 'Le nom suffit : le reste s\'ajoute quand tu veux.',
    // le site
    infos: 'Infos du site', roche: 'Roche', roches: { calcaire: 'Calcaire', gres: 'Grès', granite: 'Granite', conglomerat: 'Conglomérat', schiste: 'Schiste', autre: 'Autre' },
    orientation: 'Orientation', orientationAide: 'le côté que regarde la paroi : Sud, souvent au soleil ; Nord, à l\'ombre', orientations: { N: 'Nord', NE: 'Nord-est', E: 'Est', SE: 'Sud-est', S: 'Sud', SO: 'Sud-ouest', O: 'Ouest', NO: 'Nord-ouest' },
    approche: 'Marche d\'approche', approcheN: (/** @type {number} */ n) => `${n} min de marche`, corde: 'Corde à prendre', cordeN: (/** @type {number} */ n) => `corde ${n} m`, acces: 'Accès et interdictions', accesAide: 'parking, sentier, périodes interdites (oiseaux…), règles du lieu', nonDit: '—', minutes: (/** @type {number} */ n) => `${n} min`, metres: (/** @type {number} */ n) => `${n} m`,
    sorties: (/** @type {number} */ n) => `${n} sortie${n > 1 ? 's' : ''}`, nSecteurs: (/** @type {number} */ n) => `${n} secteur${n > 1 ? 's' : ''}`,
    nLignes: (/** @type {number} */ v, /** @type {number} */ b) => [v || !b ? `${v} voie${v > 1 ? 's' : ''}` : '', b ? `${b} bloc${b > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · '),
    nFaites: (/** @type {number} */ n) => `${n} faite${n > 1 ? 's' : ''}`, nProjets: (/** @type {number} */ n) => `${n} projet${n > 1 ? 's' : ''}`,
    ranger: 'Ranger le topo', vues: { secteur: 'Secteur', cote: 'Cotation', miennes: 'Mes voies' }, sansCote: 'Sans cote', sansSecteur: 'Sans secteur', aucuneLigne: 'Aucune voie encodée pour l\'instant.', aucuneMienne: 'Tes voies essayées, tes projets et tes ★ apparaîtront ici.',
    retirees: 'Retirées du topo', modifierSite: 'Modifier le site', secteurs: 'Secteurs', plusSecteur: '+ Secteur', secteur: 'Secteur', nomSecteur: 'Nom du secteur', secteurManque: 'Donne un nom au secteur.', retirerSecteur: 'Retirer ce secteur', retirerSecteurAide: 'Ses voies restent, sans secteur.', aucunSecteur: 'aucun',
    partageArchives: 'Partage et archives', partager: 'Partager le topo', partagerAide: 'Un fichier en clair : le site, ses secteurs et ses voies. Jamais tes essais, tes partenaires ni ta santé.', fichierPret: 'Topo enregistré.', recu: (/** @type {string} */ n) => `Topo reçu : ${n}`, refuse: 'Ce fichier n\'est pas un topo Gᴿ.',
    archiver: 'Archiver le site', desarchiver: 'Ressortir le site', archive: 'Site archivé.', ressorti: 'Site ressorti.', retirer: 'Retirer le site', retirerAide: 'Le site, ses secteurs et ses voies disparaissent. Tes séances restent dans le Carnet, avec les voies que tu as grimpées.', retirerOui: 'Oui, retirer', retire: 'Site retiré.', retireGardes: (/** @type {number} */ n) => `Site retiré (${n} voie${n > 1 ? 's' : ''} grimpée${n > 1 ? 's' : ''} gardée${n > 1 ? 's' : ''} pour l'historique).`,
    // une ligne (voie ou bloc)
    plusLigne: { voie: '+ Voie', bloc: '+ Bloc' }, nouvelle: { voie: 'Nouvelle voie', bloc: 'Nouveau bloc' }, modifier: { voie: 'Modifier la voie', bloc: 'Modifier le bloc' }, titreLigne: { voie: 'Voie', bloc: 'Bloc' }, surPlace: { voie: 'Voie sur place', bloc: 'Bloc sur place' }, surPlaceAide: 'nom et cote, c\'est tout',
    nom: 'Nom', cote: 'Cote du topo', coteAide: 'telle qu\'elle est écrite dans le topo', compteComme: (/** @type {string} */ c) => `compte comme ${c}`, sansNom: 'sans nom', details: 'Détails (facultatif)', longueur: 'Longueur', degaines: 'Dégaines', nDegaines: (/** @type {number} */ n) => `${n} dégaine${n > 1 ? 's' : ''}`, inclinaison: 'Inclinaison', ligneManque: 'Donne au moins un nom ou une cote.',
    creerEtAutre: 'Créer et en ajouter une autre', creee: 'Créée : la suivante reprend le secteur.', retirerLigne: 'Retirer du topo', retirerLigneAide: 'l\'historique de tes essais est gardé', remettre: 'Remettre dans le topo', ligneRetiree: 'Retirée du topo.', ligneRemise: 'Remise dans le topo.', estRetiree: 'Retirée du topo : elle n\'apparaît plus dans les listes.',
    projet: 'Projet', projetAide: 'en tête de liste à chaque visite', etoile: '★ À essayer', etoileAide: 'marquée dans le topo',
    mesEssais: 'Mes essais', aucunEssai: 'Pas encore d\'essai.', nEssais: (/** @type {number} */ n, /** @type {number} */ j) => `${n} essai${n > 1 ? 's' : ''}${j > 1 ? ` · ${j} jours` : ''}`, plusEssai: '+ Essai',
    // états
    etats: { 'a-vue': '✓ à vue', flash: '✓ flash', premier: '✓ 1er essai', travail: '✓ après travail', moulinette: 'moulinette ✓' }, projetJour: (/** @type {number} */ j) => j > 1 ? `projet · ${j}e jour` : 'projet', jamais: { voie: 'jamais essayée', bloc: 'jamais essayé' },
    essaisAvant: (/** @type {number} */ n) => n ? `${n} essai${n > 1 ? 's' : ''} avant` : 'premier essai', reussieEn: (/** @type {number} */ n, /** @type {string} */ d) => n > 1 ? `réussie le ${d}, au ${n}e essai` : `réussie le ${d}`,
    temperature: 'Température', humidite: 'Humidité de l\'air', degres: (/** @type {number} */ n) => `${n} °C`.replace('-', '−'), pourcent: (/** @type {number} */ n) => `${n} %`, humide: (/** @type {number} */ n) => `${n} % d'humidité`,
    pointHaut: 'Point haut', pointHautAide: 'Point haut (si ✗ ou sec)', pointHautN: (/** @type {number} */ n, /** @type {number} */ t) => `point haut : ${n === 1 ? '1re' : `${n}e`} dégaine${t ? ` sur ${t}` : ''}`, pointTop: 'déjà en haut, avec du repos', top: 'top', jusquOu: 'Jusqu\'où ?', jusquOuAide: 'la dernière dégaine atteinte', degaineN: (/** @type {number} */ n) => `Dégaine ${n}`, enHaut: 'En haut',
    assurage: 'Assurage', assurages: { tete: 'Tête', moulinette: 'Moulinette' }, horsNiveau: 'moulinette : notée à part, hors du niveau',
    // à vue ou flash (Q353)
    vueOuFlash: 'À vue ou flash ?', vueOuFlashAide: 'À vue : sans rien savoir. Flash : tu l\'avais vu faire, ou on t\'avait donné des conseils.', aVue: 'À vue', flash: 'Flash', plusTard: 'Plus tard', stylesAPreciser: 'Réussi au premier essai',
    // séance
    projetsIci: 'Mes projets ici', lignesDuSecteur: { voie: 'Voies du secteur', bloc: 'Blocs du secteur' }, lignesDuSite: { voie: 'Voies du site', bloc: 'Blocs du site' }, ficheSite: 'Fiche du site', secteurVide: 'Rien d\'encodé ici : ajoute la première, nom et cote suffisent.', changerSite: 'Changer de site', essaiNote: 'Essai noté.', quand: 'Quand', essai: 'Essai',
    // bilan de la journée (Q358)
    journee: 'La journée', meteo: 'Météo', meteos: { soleil: 'Soleil', nuages: 'Nuages', vent: 'Vent', froid: 'Froid', chaud: 'Chaud', pluie: 'Pluie' }, rocher: 'Rocher', rochers: { sec: 'Sec', humide: 'Humide', patine: 'Patiné' },
    avec: 'Avec qui', avecAide: 'un prénom', ajouterPrenom: 'Ajouter ce prénom', confiance: 'Confiance en tête', confianceN: (/** @type {number} */ n) => `Confiance ${n} sur 5`, peu: 'aucune', beaucoup: 'totale', peau: 'Peau des doigts', peaux: { bonne: 'Bonne', usee: 'Usée', abimee: 'Abîmée' }, prive: 'partenaires, confiance et peau restent sur ton téléphone',
    enSalle: 'En salle', enFalaise: 'En falaise', ou: 'Où', finAuto: 'Séance arrêtée d\'office à l\'heure du dernier passage (6 h sans rien noter). Corrige les heures si besoin.', meilleure: 'meilleure en tête'
  },
  outils: {
    titre: 'Outils', mesDonnees: 'Mes données', sauver: 'Sauvegarder', ouvrirPoints: 'Ouvrir…', nj: (/** @type {number} */ j) => `${j} j`,
    jamaisTitre: 'pas encore de sauvegarde', cleAFaire: 'clé de secours à créer', sauveIlYa: (/** @type {number} */ j) => j <= 0 ? 'sauvegardées aujourd\'hui' : `sauvegardées il y a ${j} jour${j > 1 ? 's' : ''}`,
    mEntrainer: 'M\'entraîner', exercices: 'Exercices', essayes: (/** @type {number} */ n, /** @type {number} */ t) => `${n} essayé${n > 1 ? 's' : ''} sur ${t}`, minuteurs: 'Minuteurs', aMoi: (/** @type {number} */ n) => n ? `${n} à moi` : 'chrono, intervalles',
    modeles: 'Modèles', modelesSous: (/** @type {number} */ n, /** @type {number} */ app) => n ? `${n} à moi, ${app} de l'app` : `${app} de l'app`, tests: 'Tests', choisis: (/** @type {number} */ n) => `${n} choisi${n > 1 ? 's' : ''}`,
    lieux: 'Mes lieux', plusLieu: '+ Ajouter un lieu', ajouterLieu: 'Ajouter un lieu', aucunLieu: 'Ajoute ta salle : ses cotes, ses secteurs, ses blocs.', uneSalle: 'Une salle', uneSalleAide: 'blocs, voies, cotes de la salle', uneFalaise: 'Une falaise', uneFalaiseAide: 'secteurs, voies et blocs',
    monJourSous: 'nuit, forme, douleur, et ce que tu ajoutes',
    reglages: 'Réglages', reglagesApp: 'Apparence, séance, code', mesDonneesEnClair: 'Mes données en clair', toutEffacerSous: 'CSV et JSON, ou tout effacer',
    aide: 'Aide et lexique', version: (/** @type {string} */ v) => `Gᴿ ${v}`, uneErreur: 'une erreur notée (Apparence, séance, code)', aucuneErreur: 'aucune erreur notée',
    fichierInconnu: 'Ce fichier n\'est ni une sauvegarde, ni une salle, ni un topo, ni un programme Gᴿ, ni un export de Grimpe.'
  },
  // 0.3 : reprendre Grimpe 9.01 (D6)
  reprise: {
    titre: 'Reprendre Grimpe', exporteLe: (/** @type {string} */ d) => `exporté le ${d}`, de: (/** @type {string} */ p) => p ? `le carnet de ${p}` : 'ton carnet',
    contenu: 'Ce qui sera repris', periode: (/** @type {string} */ a, /** @type {string} */ b) => `du ${a} au ${b}`,
    lignes: (/** @type {import('./noyau/importGrimpe.js').ResumeGrimpe} */ r) => [
      `${r.seances} séance${r.seances > 1 ? 's' : ''} · ${r.passages} passage${r.passages > 1 ? 's' : ''}`,
      `${r.salles} salle${r.salles > 1 ? 's' : ''} · ${r.blocs} bloc${r.blocs > 1 ? 's' : ''} et voies`,
      `${r.douleurs} douleur${r.douleurs > 1 ? 's' : ''} · ${r.mesures} mesure${r.mesures > 1 ? 's' : ''}`,
      `${r.objectifs} objectif${r.objectifs > 1 ? 's' : ''} (grand objectif et jalons)`,
      `${r.cycles} cycle${r.cycles > 1 ? 's' : ''} · ${r.prevues} séance${r.prevues > 1 ? 's' : ''} prévue${r.prevues > 1 ? 's' : ''}${r.sautees ? `, dont ${r.sautees} sautée${r.sautees > 1 ? 's' : ''}` : ''}`,
      ...(r.exercices ? [`${r.exercices} exercice${r.exercices > 1 ? 's' : ''} (suivi, favoris, fiches à toi)`] : []),
      ...(r.formes ? [`${r.formes} jour${r.formes > 1 ? 's' : ''} de forme (l'énergie notée dans Grimpe)`] : [])],
    pasRepris: 'Pas repris', sansDate: (/** @type {number} */ n) => n > 1 ? `${n} passages sans date : rattachés à leur bloc, hors des calculs` : '1 passage sans date : rattaché à son bloc, hors des calculs',
    autres: (/** @type {number} */ n) => `${n} carnet${n > 1 ? 's' : ''} d'autre${n > 1 ? 's' : ''} grimpeur${n > 1 ? 's' : ''} : Gᴿ est le carnet d'un seul athlète`,
    passees: 'la récupération notée par séance (doigts, coudes, épaules, motivation) : seule l\'énergie devient ta forme du jour',
    sansDoublon: 'Reprendre deux fois le même fichier ne crée aucun doublon : ce que tu as changé dans Gᴿ depuis reste.',
    attention: 'Ce fichier de Grimpe n\'est pas chiffré et contient ta santé. Une fois repris, efface-le de Fichiers (et de partout où il est passé).',
    reprendre: 'Reprendre', annuler: 'Annuler', attente: 'Reprise en cours…', fait: 'Grimpe repris', ajoutes: (/** @type {number} */ n) => `${n} élément${n > 1 ? 's' : ''} ajouté${n > 1 ? 's' : ''} ou mis à jour, sans rien effacer.`,
    suite: 'Ton grand objectif et ses jalons sont dans Cap ; tes cycles et séances à venir dans Plan ; ton historique dans le Carnet.', terminer: 'Terminer'
  },
  // 0.7.2 : Évolution repensée (D12 modifiée, Q178 à Q183)
  // ---- 1.6 : les séances en parties (Q467, toile page 32) ----
  parties: {
    sortes: { echauffement: 'Échauffement', grimpe: 'Grimpe', renfo: 'Renforcement', souplesse: 'Souplesse' },
    plusPartie: '+ Une partie', quellePartie: 'Quelle partie ?', nParties: (/** @type {number} */ n) => `${n} partie${n > 1 ? 's' : ''}`,
    optionsPartie: (/** @type {string} */ p) => `Options de ${p}`, minutes: 'Durée de la partie', sansDuree: 'pas dite', monter: 'Monter d\'une place', descendre: 'Descendre d\'une place', retirerPartie: 'Retirer cette partie',
    plusGrimpe: '+ Grimper, un exercice, un texte', plusAutre: '+ Un exercice, une routine, un texte', ajouterDans: (/** @type {string} */ p) => `Ajouter dans « ${p} »`,
    ajouts: { grimper: ['Grimper', 'des blocs ou des voies à une cote : l\'app compte seule'], exercice: ['Un exercice', 'de la bibliothèque, avec sa dose déjà remplie'], routine: ['Une routine', 'plusieurs exercices d\'un coup'], test: ['Un test', 'de ta batterie ; note sa valeur dans Capacités'], texte: ['Un texte libre', 'ce que tu veux ; tu coches à la main'] },
    choisirRoutine: 'Quelle routine ?', choisirTest: 'Quel test ?', vide: 'Rien encore dans cette séance.', aRetenir: 'À retenir', titre: 'Titre', duree: 'Durée', dureeAuto: 'somme des parties',
    // une ligne
    modes: { reussir: 'À réussir', essais: 'Des essais', duree: 'Une durée' }, mode: 'Compter', cote: 'Cote', de: 'DE', a: 'À', seulement: 'seulement', plusDur: 'ou plus dur', inclinaison: 'Inclinaison', toutes: 'toutes', comment: 'Comment', enTete: 'En tête', peuImporte: 'Peu importe',
    note: 'Précision (facultatif)', noteAide: 'ex. 3 au plus par bloc, 3 min de repos', dose: 'Dose', doseAide: 'ex. 30 s, 30 s de repos', texte: 'Texte', unite: 'Unité du nombre (facultatif)', uniteAide: 'ex. min', nom: 'Exercice',
    combien: 'Combien, semaine par semaine', combienSeul: 'Combien', quand: 'Quelles semaines', series: 'séries', essais: 'essais', min: 'min', fois: 'fois', semaineN: (/** @type {number} */ n, /** @type {string} */ v) => `Semaine ${n} : ${v}`, pasLa: 'pas cette semaine-là',
    pareil: 'Pareil partout', alleger: (/** @type {string} */ s) => `Alléger ${s}`, zero: '0 = pas cette semaine-là. Touche une semaine, puis tourne la roue.', compterSeries: 'Compter les séries', retirer: 'Retirer cette ligne', nMax: 60,
    // la séance entière
    options: 'Options de la séance', seulementAide: 'les autres semaines ne changent pas', partirDe: 'Partir d\'une autre séance', partirAide: 'de ce cycle, d\'un cycle passé, d\'un modèle', enTexte: 'L\'écrire en texte', enTexteAide: 'une étape par ligne, comme avant', enParties: 'La faire en parties', enPartiesAide: 'exercices, cotes, un nombre par semaine ; ton texte reste dans une partie',
    pourTout: 'pour tout le cycle', planB: 'Plan B', ecrite: 'en texte', proposee: 'proposée par l\'app, à relire', seuleSemaine: (/** @type {number} */ n) => `S${n} seulement`,
    sources: { cycle: ['Une séance de ce cycle', ''], passe: ['Une séance d\'un cycle passé', ''], modele: ['Un de mes modèles', ''], app: ['La proposition de l\'app', ''], vide: ['Une séance vide', ''] }, partirTitre: 'Partir de…', partirCopie: 'C\'est une copie : la changer ne touche pas à l\'originale. Le dosage est repris aussi, à relire.', 
    // le dosage du cycle
    dosage: 'Dosage du cycle', voirDosage: (/** @type {number} */ n) => `Voir le dosage des ${n} semaines`, hausse: (/** @type {number} */ s, /** @type {number} */ pct, /** @type {string} */ quoi) => [`S${s + 1} monte de ${pct} %`, ` par rapport à S${s} : ${quoi}. C'est un repère, rien n'est bloqué.`], dosageAide: 'Une case touchée s\'ouvre sur la roue. Les lignes sans nombre restent dans la séance.', dosageVide: 'Aucune ligne n\'a de nombre pour l\'instant.', revenir: 'Revenir aux séances', surTexte: (/** @type {number} */ n) => `${n} séance${n > 1 ? 's' : ''} en texte : pas de dosage ici.`,
    // en séance
    corriger: 'Corriger le compte', corrigerAide: 'L\'app compte tes passages. Ajoute ou retire ce qu\'elle a mal compté ; elle continue ensuite.', compte: (/** @type {number} */ f, /** @type {number} */ n) => `${f} / ${n}`, dansLaSalle: (/** @type {string} */ n) => `ici : ${n}`,
    aide: 'Tu notes tes passages comme d\'habitude ; la ligne avance seule.',
    prevuFait: 'Prévu et fait', surN: (/** @type {number} */ f, /** @type {number} */ n) => `${f} sur ${n}`, prevu: 'prévu', fait: 'fait'
  },
  // ---- 1.6 : construire son programme (N31, W8 à W12) ----
  programme: {
    titre: 'Construire mon programme', court: 'Mon programme', intro: 'Du plus loin au plus près. Passe, reviens, change : rien n\'est obligatoire.', plusTard: 'Plus tard', continuer: 'Continuer ›', suivant: 'Suivant ›', passer: 'Passer', etapeSur: (/** @type {number} */ k) => `${k} sur 7`,
    etapes: [['Ma vision', 'où tu veux aller, un jour'], ['Dans quelques années', 'le grand objectif'], ['Où j\'en suis', 'lu dans ton carnet'], ['Ce qui me freine', 'choisis une ou deux choses'], ['Ma saison', 'un objectif, puis les cycles jusqu\'à lui'], ['Mon cycle', 'la semaine, les séances, les feux verts'], ['Relire et créer', 'rien dans ton plan avant ça']],
    direct: 'Tu n\'as pas besoin de tout faire', directAide: 'Pour un cycle seul, passe directement au 6 : c\'est l\'assistant que tu connais, avec ses 7 étapes.',
    aide: 'Comment faire, avec un exemple',
    // où j'en suis
    carnet: 'Ce que dit ton carnet', nSemaines: (/** @type {number} */ n) => `${n} semaines`, bloc: 'Bloc', voie: 'Voie', tenue: (/** @type {string} */ c) => `cote tenue : ${c}`, pasNiveau: 'pas encore de cote tenue', suivante: (/** @type {string} */ c, /** @type {number} */ n, /** @type {number} */ sur) => `${n} sur ${sur} en ${c} pour le cran suivant`,
    incl: (/** @type {string} */ n, /** @type {number} */ p) => `${n} : ${p} % de réussite`, inclContre: (/** @type {number} */ p, /** @type {string} */ n) => `${p} % en ${n}, à des cotes proches`, causes: 'Causes notées', causeN: (/** @type {string} */ c, /** @type {number} */ n) => `${c} ${n} fois`, seances: 'Séances par semaine', peu: 'Ton carnet est encore court : réponds avec ce que tu sais de toi.', 
    // les freins
    bloque: 'Qu\'est-ce qui te bloque ?', bloqueAide: 'Une ou deux réponses.', bloqueVu: 'L\'app a pré-choisi ce que ton carnet montre.', aucun: 'Rien de choisi', autre: 'Autre…', autreAide: 'avec tes mots',
    freins: { devers: 'Le dévers', bras: 'Mes bras fatiguent vite', doigts: 'Mes doigts lâchent', repos: 'Je ne sais pas me reposer', lecture: 'Lire les mouvements', peur: 'La peur de tomber', souplesse: 'La souplesse', temps: 'Je manque de temps' },
    themes: { devers: 'Dévers et gainage', bras: 'Grimper en économie', doigts: 'Préserver ses doigts', repos: 'Se reposer dans la voie', lecture: 'Lire avant de grimper', peur: 'Prendre confiance', souplesse: 'Hanches et mobilité', temps: 'Séances courtes et denses' },
    theme: 'Thème proposé pour ce cycle', fil: (/** @type {string} */ f, /** @type {number} */ n) => `Fil rouge : « ${f} ». ${n} exercice${n > 1 ? 's' : ''} de la bibliothèque ${n > 1 ? 'vont' : 'va'} avec.`, changerTheme: 'Changer le thème', quelTheme: 'Quel thème ?', sansTheme: 'Sans thème', doigtsAide: 'Si tes doigts font mal, ce n\'est pas un manque de force : arrête et demande l\'avis d\'un professionnel.', peurAide: 'La chute en tête s\'apprend avec un moniteur.',
    // la saison
    jusquOu: (/** @type {string} */ d) => `Jusqu'où, d'ici le ${d} ?`, reste: (/** @type {string} */ c, /** @type {number} */ n) => `${c ? `Tu tiens ${c}. ` : ''}Il reste ${n} semaine${n > 1 ? 's' : ''}.`, quand: 'D\'ici quand', discipline: 'En',
    niveaux: { prudent: 'Prudent', ambitieux: 'Ambitieux', tres: 'Très ambitieux', moi: 'Je l\'écris moi-même' }, moiAide: 'la fiche d\'objectif habituelle', but: (/** @type {number} */ n, /** @type {string} */ c, /** @type {string} */ d, /** @type {boolean} */ dv) => `${n} ${d === 'voie' ? 'voie' : 'bloc'}${n > 1 ? 's' : ''} en ${c}${dv ? ', dont 1 en dévers' : ''}`, dejaObjectif: 'Tu as déjà un objectif pour cette saison', garder: 'Le garder', reperes: 'Ce sont des repères, calculés avec ton niveau et le temps qui reste. L\'app ne sait pas ce que tu peux faire.',
    cycles: 'Les cycles jusque-là', cyclesAide: 'Base, construction, réalisation : posés à rebours depuis ta date.', poser: 'Poser les cycles de la saison', aucunCycle: 'Pas encore de cycle posé : facultatif.', objectifCree: 'Objectif ajouté dans Cap.', dAbordObjectif: 'D\'abord un objectif : les cycles se posent jusqu\'à sa date.',
    // la semaine
    maSemaine: 'Ma semaine', jePeux: 'Je peux m\'entraîner', longueur: 'Séance la plus longue', maison: 'À la maison', pratique: 'Je grimpe', pratiques: { bloc: 'en bloc', voie: 'en voie', mixte: 'les deux' }, materiel: { rien: 'rien', elastique: 'un élastique', barre: 'une barre' }, course: 'Avec de la course', oui: 'oui', non: 'non', 
    proposition: 'Proposition', repos: 'repos', compte: 'la séance qui compte', pourquoi: 'Pourquoi comme ça ?', raisons: { avant: 'Un jour de repos avant la séance dure, pour y arriver frais.', apres: 'Un jour de repos juste après, pour récupérer.', colles: 'Tes jours se touchent : la séance dure passe avant les autres quand c\'est possible.', jours: 'Tous tes jours ne servent pas : le repos fait partie de l\'entraînement.' }, raisonTheme: (/** @type {string} */ t) => `Ton thème (${t}) revient dans chaque séance de grimpe.`, raisonSouple: 'La souplesse vient après la grimpe, muscles chauds.', autreProposition: 'Autre proposition', prendre: 'Prendre celle-ci', changerJour: 'Tu peux aussi toucher les jours ci-dessous.', proposer: 'Me proposer une semaine', prise: 'Semaine posée : change ce que tu veux dessous.',
    roles: { bloc: { dur: 'Bloc dur', volume: 'Bloc volume', facile: 'Bloc facile et gainage' }, voie: { dur: 'Voies à ton niveau', volume: 'Endurance', facile: 'Voies faciles et gainage' }, maison: { prepa: 'Condition physique' }, course: { course: 'Course facile' } },
    // les feux
    mesFeux: 'Mes feux', plusFeu: '+ Ajouter un feu', quelFeu: 'Quel feu ?', feux: { cote: ['Une cote', 'comptée par l\'app'], seances: ['Des séances faites', 'comptées par l\'app'], douleur: ['Pas de douleur forte', 'lue dans ton carnet'], test: ['Un test', 'une valeur à atteindre'], objectif: ['Un objectif de Cap', 'quand tu le confirmes atteint'], texte: ['Un texte', 'à cocher toi-même'] }, obligatoire: 'obligatoire', facultatif: 'facultatif', maRegle: 'Ma règle', regleAvant: 'Les obligatoires, plus', regleAvantSans: 'Il en faut', regleApres: (/** @type {number} */ n) => `sur ${n === 1 ? 'l\'autre' : `les ${n} autres`}`, regleApresSans: (/** @type {number} */ n) => `sur ${n}`, regleAide: 'Si la règle est tenue, l\'app propose le cycle suivant. Sinon, une ou deux semaines de plus. Tu décides toujours.', combienFac: 'Combien de facultatifs',
    vers: (/** @type {string} */ d) => `Vers le ${d}, ils disent si tu passes au cycle suivant.`, proposerFeux: 'Me proposer des feux', regleTenue: 'règle tenue', reglePas: 'règle pas encore tenue', compteDepuis: 'On compte depuis', debutCycle: 'Le début du cycle', debutCycleAide: 'conseillé', quatre: 'Les 4 dernières semaines', enTeteAide: 'selon l\'assurage de chaque passage',
    seancesFaites: 'Séances faites, au moins', zone: 'Zone', max: 'Pas plus de', pendant: 'Pendant', dernieres: (/** @type {number} */ n) => n > 1 ? `les ${n} dernières semaines` : 'la dernière semaine', quelTest: 'Quel test', viser: 'Atteindre',
    // les tests
    tester: 'Tester au début et à la fin\u00a0?', auDebut: 'Au début', aLaFin: 'À la fin', mesTests: 'Mes tests', testsAide: 'Mêmes tests, même ordre : tu vois ce que le cycle a changé.', batterie: 'ma batterie'
  },
  // ---- 1.6 : reprendre après une pause (N30, W13) ----
  apresPause: {
    jours: (/** @type {number} */ n) => `${n} jours sans grimper`, pourquoi: 'Pourquoi ? Une ou plusieurs réponses : la plus prudente décide du conseil.', aucune: 'Je n\'ai pas encore dit', raisons: { vacances: 'Vacances', temps: 'Pas le temps', malade: 'Malade', blesse: 'Blessé', autre: 'Autre…' },
    titre: 'Reprendre après une pause', en: (/** @type {number} */ n) => `Reprendre en ${n} semaine${n > 1 ? 's' : ''}`, seances: 'Séances', plusCourtes: (/** @type {number} */ p) => `${p} % plus courtes`, difficulte: 'Difficulté', crans: (/** @type {number} */ n) => `${n} cran${n > 1 ? 's' : ''} plus facile${n > 1 ? 's' : ''}`, cycle: 'Ton cycle', cycleAide: 'reprendre où tu en étais, avec « Décaler la suite »', ordre: 'D\'abord le volume, ensuite la difficulté. Les doigts reviennent plus lentement que les muscles.',
    pasMaintenant: 'Pas maintenant', voir: 'Voir et choisir ›', selon: 'Selon la durée', soignant: 'Après une blessure ou une maladie, l\'avis de ton médecin ou de ton kiné passe avant.', reperes: 'Ce sont des repères, pas un avis médical.',
    paliers: { courte: ['10 j ou moins', '1 séance sans rien de maximal'], trois: ['11 j à 3 sem.', '1 semaine douce, −30 %'], six: ['3 à 6 sem.', '2 semaines, −40 %'], mois3: ['6 sem. à 3 mois', '4 semaines, −50 %'], mois9: ['3 à 9 mois', '8 semaines, nouveau cycle'], longue: ['plus de 9 mois', '12 semaines, on repart du niveau du jour'] },
    choisir: 'Tes séances à venir', choisirAide: 'Coche celles à alléger. Rien ne change avant « Enregistrer ».', autreAide: 'avec tes mots', unique: 'Une séance douce', courteAide: 'une première séance sans rien de maximal, puis comme prévu', repoussee: 'D\'accord. Tu retrouves les conseils dans l\'Aide.', aucuneSeance: 'Aucune séance prévue pendant ces semaines. Prévois-en, ou construis un cycle de reprise.', deA: (/** @type {string} */ a, /** @type {string} */ b) => a === b ? a : `${a} → ${b}`, decaler: 'Décaler d\'abord mon cycle', decalerAide: 'pour reprendre où tu en étais', fait: (/** @type {number} */ n) => `${n} séance${n > 1 ? 's' : ''} allégée${n > 1 ? 's' : ''}.`, consigne: (/** @type {number} */ n) => `Reprise : ${n} cran${n > 1 ? 's' : ''} sous ton niveau, rien de maximal.`, construire: 'Construire un cycle de reprise'
  },
  aide: {
    titre: 'Aide', sous: 'touche un sujet pour l\'ouvrir', chercher: 'Chercher dans l\'aide', rienTrouve: (/** @type {string} */ q) => `Rien sur « ${q} ». Essaie un autre mot.`, nSujets: (/** @type {number} */ n) => `${n} sujet${n > 1 ? 's' : ''}`,
    groupes: /** @type {Array<[string, string[]]>} */ ([
      ['Pour commencer', ['L\'app en bref', 'Noter une séance', 'Mon jour', 'Chrono et minuteur', 'Les exercices']],
      ['Préparer', ['Le cap', 'Construire mon programme', 'Le plan', 'Une séance en parties', 'Reprendre après une pause', 'En compétition']],
      ['Dehors', ['En falaise', 'Une grande voie']],
      ['Comprendre', ['Data', 'Les recommandations', 'Les stats', 'Tes coachs', 'Le suivi des doigts']],
      ['Garder et régler', ['Le Carnet', 'Montrer un bilan', 'Tes activités', 'Ce que j\'affiche', 'Sauvegarde et sécurité']]
    ]),
    exemple: { voir: 'Voir l\'exemple de Sam', titre: 'L\'exemple de Sam', chemin: 'Mon programme', avis: 'Une personne inventée. Ton programme sera différent.', construire: 'Construire le mien ›',
      ou: ['Où Sam veut aller', [['Un jour', 'grimper en falaise avec ses enfants.'], ['Cette saison', 'cinq blocs en 6B+.']]], est: ['Où Sam en est', '6A+ réguliers. En dévers, 31 % de réussite, contre 58 % en vertical.', [['Son frein', 'le dévers.'], ['Son thème', 'dévers et gainage.']]],
      semaine: ['Sa semaine', [['maison', 'mardi', 'condition physique et gainage', '1 h'], ['voie', 'mercredi', 'endurance', '2 h'], ['bloc', 'vendredi', 'bloc dur : la séance qui compte', '2 h'], ['bloc', 'dimanche', 'bloc facile en dévers', '1 h 30']]],
      dosage: ['Son dosage', 'Essais en 6B', [6, 6, 8, 8, 10, 0], 'Il monte doucement, puis il laisse son corps récupérer.'], feux: ['Ses feux verts', 'Obligatoire : douleur aux doigts de 2 au plus.', 'Et 2 sur 3 : trois blocs en 6B, un 6B en dévers, 18 séances sur 23.'] },
    tuile: 'Aide', lexique: 'Lexique de la grimpe', lexiqueAide: 'les mots expliqués simplement',
    commentCalcule: 'Comment c\'est calculé', derniereErreur: 'Dernière erreur', derniereErreurAide: 'à m\'envoyer quand tu testes', aucuneErreur: 'Aucune erreur notée. Tant mieux !',
    copier: 'Copier', copiee: 'Copiée : colle-la dans ton message.', pasCopiee: 'Impossible de copier ici.', effacer: 'Effacer',
    calculs: {
      niveau: { titre: 'Ton niveau', texte: ['Deux chiffres. Le plus dur réussi : ta cote la plus dure, réussie une fois. Ton niveau tenu : la cote la plus dure où tu as réussi assez de blocs (ou de voies) différents, assez récemment. Au départ, 3 en 4 semaines en salle, 3 en 52 semaines en falaise ; « Ma règle », dans Data › Mon niveau, change ces nombres, et peut demander un taux de réussite.', 'Les cotes des salles sont traduites dans l\'échelle commune (Fontainebleau pour le bloc, française pour la voie), grâce à l\'échelle de chaque salle.', 'La salle et la falaise ont chacune leur niveau, leur règle et leurs propres voies : une même cote est souvent plus dure dehors. En falaise, c\'est la cote du topo qui compte (5b+ compte comme 5b), et seulement les voies réussies en tête.', 'Un « sec » ne compte pas comme une réussite.'] },
    },
    sujets: /** @type {Array<[string, string[]]>} */ ([
      ['L\'app en bref', ['Gᴿ est ton carnet d\'athlète. En bas : Plan (ce qui vient, et Mon jour), Carnet (ce qui est fait), ▶ (commencer), Data (toi : ton évolution, ton cap, ton corps), Outils (exercices, minuteurs, lieux, sauvegarde, réglages).', 'La barre du bandeau, en haut, change de page (Calendrier, Cycles) ; celle où tu es est en vert. L\'entonnoir, dans la page, filtre : il cache des éléments, et le dit. « Tout voir » les ramène.', 'Dans une fiche, le chemin au-dessus du titre dit où tu es (« Data › Évolution ») ; ‹ ramène à la page d\'avant.', 'Chaque onglet a son rôle, et ce qui s\'explique dans l\'app a un ⓘ. Le numéro de version est en bas d\'Outils. Texte trop petit ? Outils › Apparence, séance, code › Taille du texte.', 'Les couleurs ont chacune un sens. Violet : ce qui compte pour toi (la séance du jour, tes objectifs, tes projets). Orange : agir. Nuit (crème en sombre) : ce que tu as choisi. Dans une carte, un fond beige se touche.']],
      ['Le cap', ['Une seule page, du plus loin au plus près : un jour, dans quelques années, cette saison, ce cycle. Un objectif se range tout seul d\'après sa date ; tu peux aussi choisir son groupe. Les objectifs passés sont repliés en bas.', 'Les durées se règlent : touche celle d\'un groupe, à droite de son titre. Exemple : « Dans 3 à 5 ans » peut devenir « Dans 2 à 4 ans ».', 'Un appui long relie un objectif à un autre. Quand tous ses critères sont remplis, Gᴿ te demande de confirmer : rien n\'est marqué atteint sans toi.', 'Un objectif a deux dates : « Du » (rien ne compte avant ce jour) et « Au » (l\'échéance, facultative). Avec une échéance, un critère de cote compte depuis le début de l\'objectif ; sans, sur les 4 dernières semaines. Tu peux changer. Exemple : 3 blocs 6A entre le 12 janvier et le 21 février. Une date se corrige dans la fiche, avec « Corriger ».', 'Pour les voies, un critère peut demander « En tête seulement » : il lit l\'assurage noté à chaque passage.', 'Le critère « un classement » se remplit quand tu notes ta place. Exemple : dans les 10 premiers ; tu notes 8e, il est rempli. Il vise une compétition précise, ou n\'importe laquelle depuis le début de l\'objectif.', '« Construire mon programme » t\'aide à passer d\'un objectif lointain à ton prochain cycle, en sept points.']],
      ['Le plan', ['Plan a deux pages. Calendrier : ta semaine, et le jour choisi dessous. Cycles : ta saison, et où en est chaque cycle.', 'Point plein : fait. Cercle : prévu. Losange : une compétition, dans un rond plein quand elle est faite. Cadre vert : le jour choisi. Un toucher sur S1, S2… montre le cycle et toute la semaine.', '« Voir 5 semaines » déplie le calendrier. ‹ et › avancent. Touche un jour pour voir ce qu\'il contient, ou pour prévoir quelque chose. La séance du jour dit sa durée, ses parties et l\'heure de fin si tu commences maintenant ; touche-la pour le lieu et le détail. À gauche, S1, S2… sont les semaines du cycle, dans la couleur de leur phase : plus elle est foncée, plus la semaine est dure (en sombre, plus elle est claire). Les toucher ouvre le cycle.', 'Un appui long sur un jour prévu prend sa séance ; touche ensuite le nouveau jour. En pointillés : les jours conseillés, avec un jour de repos à côté. Tous les autres restent permis.', 'Dans Cycles, la saison est en haut, une case par cycle : fini, en cours, à venir ou à créer. Touche son titre pour voir ton but, tes objectifs datés, tes bilans, et « Construire la saison ». Sous le cycle choisi, touche une semaine pour voir ses séances.', '« Fiche et réglages », dans la carte du cycle, montre tout ce que tu as réglé ; ✎ change une étape.', 'L\'assistant garde ce que tu fais : si tu t\'arrêtes ou si l\'app se verrouille, « Reprendre » t\'attend en haut de Plan.', 'Un cycle arrêté trop tôt ? L\'app te dit quelles séances partent avant de les retirer. « Rouvrir le cycle », dans sa fiche, les ramène.', 'Touche + en haut pour ajouter : construire un cycle (7 étapes, toutes facultatives, dans l\'ordre que tu veux), le programme d\'un coach (son texte gardé tel quel), un modèle, un fichier reçu, une journée tests ou une séance seule.', 'Plusieurs plans vivent ensemble (le coach pour la grimpe, toi pour la prépa) : chaque séance montre sa source, M pour toi, l\'initiale du coach sinon. Les conseils regardent l\'ensemble et ne bloquent jamais.', 'Une séance prévue peut dire l\'effort visé, de 1 à 10 : tu le compares ensuite à celui que tu as senti.', 'Malade, en voyage ? Dans la fiche du cycle, « Décaler la suite » recule toutes les séances à venir. Exemple : 2 semaines à partir de lundi ; le cycle finit 2 semaines plus tard, et le suivant recule s\'il le faut. Les dates de tes objectifs ne changent pas toutes seules.', 'Au bout de quelques jours, le « Point de la semaine » tient en une ligne ; il s\'ouvre tout seul quand il a quelque chose à te proposer.', 'Un conseil apparaît quand une semaine dépasse nettement ton habitude, ou qu\'une date importante approche. Exemple : 9 séances, 6 d\'habitude. Touche-le pour savoir pourquoi, le régler ou l\'éteindre. Tant que l\'app ne connaît pas ton habitude, elle se sert de limites simples.', 'Plusieurs séances le même jour ? Une séance prévue peut dire matin, après-midi ou soir ; elles se rangent dans cet ordre.']],
      ['Construire mon programme', ['Du plus loin au plus près, en sept points (Plan › Cycles, ou Data › Cap, « Mon programme »). Passe, reviens, change : rien n\'est obligatoire.', '1. Où je veux aller : un jour, dans quelques années, puis cette saison. Une phrase suffit.', '2. Où j\'en suis : ta cote régulière, pas ton meilleur jour. L\'app la lit dans ton carnet.', '3. Ce qui me freine : une ou deux choses. C\'est ton thème ; le reste s\'entretient.', '4. Ma semaine : un jour de repos à côté de la séance dure. Compte aussi ton travail et ton sommeil. « Me proposer une semaine » en montre une, avec ses raisons.', '5. Le dosage : monte un peu chaque semaine, puis allège la dernière.', '6. Les feux verts : écris avant de commencer ce qui te fera passer à la suite. Ajoute toujours la douleur.', 'Avant de créer, vérifie : un seul thème, deux au plus ; un jour de repos à côté de la séance dure ; une semaine légère à la fin ; au moins un feu vert compté par l\'app ; des jours que tu peux tenir, même une semaine chargée.', 'L\'app propose avec des règles simples et ce que tu as noté. Elle ne sait pas ce que tu peux faire : tout se change, et une douleur se montre à un professionnel.', 'Plusieurs grands rendez-vous dans l\'année ? Donne à chaque date son importance : grand rendez-vous, important ou pour le plaisir. « Construire la saison » se construit autour de chaque grand rendez-vous, avec une semaine allégée juste avant.']],
      ['Une séance en parties', ['Une séance se construit en parties : échauffement, grimpe, renforcement, souplesse. Dans chaque partie, des lignes : grimper à une cote, un exercice, une routine, un test ou un texte libre.', 'Une ligne se règle semaine par semaine. Exemple : des essais en 6B, 6 · 6 · 8 · 8 · 10 · 0. Zéro veut dire : pas cette semaine-là. « Voir le dosage » montre tout le cycle d\'un coup.', 'Pendant la séance, tu notes tes passages comme d\'habitude : la ligne avance seule, par exemple 5 / 8. Un compte se corrige en le touchant. Au bilan, « Prévu et fait » met les deux côte à côte.', 'Les séances déjà écrites restent en texte. Tu peux en passer une en parties quand tu la modifies ; ⋯ permet aussi d\'écrire en texte, ou de partir d\'une autre séance.']],
      ['Reprendre après une pause', ['Après 11 jours sans grimper, Plan te demande pourquoi et propose une reprise en douceur : des séances plus courtes, des cotes plus faciles, pendant quelques semaines. Tu coches les séances à alléger ; rien ne change avant « Enregistrer ».', 'Selon la durée : de 11 jours à 3 semaines, 1 semaine douce (−30 %). De 3 à 6 semaines, 2 semaines (−40 %). De 6 semaines à 3 mois, 4 semaines (−50 %). De 3 à 9 mois, 8 semaines et un nouveau cycle. Au-delà, 12 semaines, en repartant du niveau du jour.', 'D\'abord le volume, ensuite la difficulté. Les doigts reviennent plus lentement que les muscles.', 'Après une blessure ou une maladie, l\'avis de ton médecin ou de ton kiné passe avant. Ce sont des repères, pas un avis médical. L\'app ne garde pas la raison que tu donnes.']],
      ['Chrono et minuteur', ['⏲, en haut de la séance, ouvre le chrono, le minuteur (heures, minutes, secondes) et les intervalles (travail, pause, séries, par exemple 3 min de pan, 3 min de pause, × 3).', 'En marche, il prend tout l\'écran. Les lumières s\'éteignent une à une, les rouges d\'abord : quand il ne reste que du vert, c\'est bientôt fini. Au chrono, une lumière par seconde, un tour par minute.', 'Téléphone couché, il ne reste que le chiffre, géant : pose-le à l\'autre bout de la salle.', 'Enregistre un réglage sous un nom pour le relancer d\'un toucher. Le minuteur continue quand tu reviens à la séance : ⏲ montre le temps qui reste.', 'Le repos entre les passages se règle, et se lance, aussi là.', 'Pas de son ? « Essayer le son » (ici ou dans Réglages) joue deux bips. En silencieux, l\'iPhone se tait, sauf si tu allumes « Sonner même en silencieux ». iPhone verrouillé, rien ne sonne.']],
      ['Mon jour', ['En tête de Plan, sur une ligne : ta nuit (1 à 5, heures si tu veux) et ta forme (5 niveaux). Touche ⋯ au bout pour une douleur et ce que tu suis en plus. Une fois par jour, tout est facultatif.', 'Une douleur reste « en cours » jusqu\'à ce que tu dises qu\'elle est passée (la question revient le lendemain), ou 14 jours.', 'Data › Corps › Mon état › « Ce que je suis dans Mon jour » ajoute au choix : fréquence cardiaque au repos, poids, motivation, stress, cycle menstruel.', '« Coller depuis Santé » : une web app ne peut pas lire l\'app Santé de l\'iPhone. Un raccourci peut copier ta nuit, puis tu la colles ici. Dans l\'app Raccourcis : cherche les échantillons « Analyse du sommeil » de la nuit, calcule leur durée, puis copie un texte de cette forme : Sommeil 7:30:00. Le jour peut suivre : Sommeil 7:30:00 2027-01-11.', 'Gᴿ montre ce qu\'elle a lu ; rien n\'est gardé avant « Enregistrer ». Tout autre texte copié est refusé.']],
      ['Data', ['Data a trois pages. Évolution : qui tu es, ton niveau, ce qui a changé, ta régularité, ce qui est à travailler, tes tests. Cap : tes objectifs. Corps : ce qui est à surveiller, ton état, tes capacités, ta santé.', '« Ce qui a changé » compare deux périodes de même durée. Vert : mieux. Bordeaux : une vraie baisse. Gris : une quantité qui a baissé, ni bien ni mal.', '« À surveiller » dit en une phrase ce qui mérite ton attention, avec son pourquoi (ⓘ) : des repères, jamais un diagnostic. Évolution dit seulement combien de choses sont à surveiller, pas lesquelles : tu peux montrer l\'écran.', 'Mes capacités : une journée tests (▶ › Tests, ou Plan › +) te guide test par test. Ton profil te compare à toi-même. Les tests se choisissent dans Outils › Tests.', 'Ma santé : une douleur notée se suit ici ; un épisode garde l\'histoire d\'une blessure, du début au retour.', 'Touche le rond pour mettre une photo, facultative : elle reste chiffrée sur ce téléphone, jamais dans un partage.', 'Un test peut se faire un côté après l\'autre, et se lire en % de ton poids. Ton poids est demandé seulement ce jour-là ; l\'app n\'en fait ni courbe ni but. Si tu changes la prise ou la durée, l\'app propose un nouveau test, pour ne pas mélanger.', 'Une douleur peut dire quel doigt, ou quel côté du coude. Il manque une zone ? « + Une zone » l\'ajoute.']],
      ['Les exercices', ['Outils › Exercices : la bibliothèque par familles, tes favoris et ton suivi (maîtrisés, essayés, à découvrir). Une case du suivi filtre la liste.', 'Dans une étape de séance, un nom entre « » ouvre sa fiche, et cocher l\'étape compte l\'exercice comme fait.', 'En séance, sous un exercice, tu notes ce que tu as fait : séries, répétitions ou secondes, kilos en plus ou en moins, gauche et droite. La dernière fois est déjà écrite : touche pour confirmer. Exemple : 5 × 7 s, +30 kg. Dans la fiche, « Ma progression » montre la courbe, et « Ce que je compte » change ce que tu notes.']],
      ['Les recommandations', ['Quand ton carnet montre quelque chose, Gᴿ le dit et propose un changement dans Data › Corps : alléger la prochaine séance, reprendre en douceur, décaler une séance, prévoir moins de séances, changer une date, choisir un fil rouge, équilibrer, ou ajouter un exercice. Deux propositions au plus à la fois.', '« Appliquer… » ouvre la séance déjà remplie : ce qui était prévu est barré, ce qui change est à côté, et tu corriges. Rien ne change avant « Enregistrer ». « Pas maintenant » la range dans le journal ; elle ne revient que si la situation empire, ou si tu la rouvres.', 'Exemple : charge +34 % et forme « fatigué » deux fois ; Gᴿ propose de passer ta séance de jeudi de 1 h 45 à 1 h 15, avec des blocs faciles à la place des blocs à la limite.', 'Une douleur ne reçoit jamais de proposition, seulement un message : c\'est à un professionnel de dire quoi faire. Et pendant une douleur ou une fatigue importante, l\'app ne propose rien qui ajoute du travail.', 'Le point de la semaine s\'affiche dans Plan du lundi au mercredi : ce qui s\'est passé, et s\'il faut alléger. Une séance retirée ainsi ne compte pas comme une séance ratée.', 'À la fin d\'un cycle (ou quand tous ses feux sont verts), Gᴿ montre les faits et tu choisis : continuer, prolonger, terminer ou faire une pause. Ton choix et sa raison sont gardés dans la fiche du cycle.', 'Si un coach a prévu la séance, l\'app le rappelle : parlez-en ensemble.']],
      ['Les stats', ['Data › Évolution › « Toutes mes stats » explique ta grimpe sur une période : 4 semaines, 3 mois, 1 an, toute ta carrière, ou « Choisir les dates… » (un cycle, une saison, deux dates). Tout est comparé à la période de même durée juste avant.', 'D\'abord tes séances, ton temps et ta charge, ton plan ; ensuite, au choix, le bloc, la voie ou la falaise : pyramide, intensité, inclinaisons, causes d\'échec.', '« Mon niveau », dans Data, montre ta courbe, tes étapes et ce qu\'il manque pour la suite. « Ma règle » y dit ce qu\'il faut pour un niveau. Exemple : 3 blocs différents en 4 semaines. Avec 2 en 4 semaines, le niveau monte plus vite, mais il tient à moins de preuves. Tu peux aussi demander un taux de réussite : avec 50 %, une cote où tu réussis 3 essais sur 10 ne compte pas encore. Au départ, il est sur « sans ». La règle change aussi la courbe passée, jamais tes séances. Tu y règles aussi au bout de combien de semaines l\'app dit « plateau ».', 'Le chiffre « réussite » parle de ce que tu choisis plus bas : bloc, voie ou falaise.', 'Un chiffre en gris dit « pas assez de données » : mieux vaut attendre que conclure trop vite.', 'Un an plus tard, compare : la fiche d\'un test montre ta valeur à la même période l\'an dernier, et Carnet › Bilans met ta saison à côté de la précédente, jusqu\'au même jour.']],
      ['Tes coachs', ['Data › Évolution › « Mes coachs » garde tes périodes : un coach, un cadre (club, privé, stage, autre), des dates. Un coach peut avoir plusieurs périodes, et deux périodes peuvent se chevaucher. Sur la frise, la couleur dit « maintenant » ou « avant », jamais qui ; un trait fin, une période sans coach.', 'Trois périodes se lisent côte à côte, avec ce qui fausse la comparaison (tes débuts, une blessure, une période courte). Ce sont des faits, jamais un verdict.', 'À la fin d\'un cycle venu d\'un coach, le bilan te propose de noter ton ressenti : clarté, écoute, confiance. Il reste dans l\'app, comme ta note sur le coach : jamais dans un partage ni dans le bilan PDF.', 'Il t\'envoie son programme sur papier ou en PDF ? Plan › + › « Programme d\'un coach », puis « Remplir la grille » : une ligne par semaine, une colonne par jour. Remplis la semaine 1, recopie-la, puis change ce qui est différent.', 'Il veut corriger ta semaine ? Plan › + › « Échanger une semaine avec mon coach ». Tu lui envoies un tableau (jour, activité, étapes…), sans rien sur ta santé ni tes résultats. Il le change dans Excel ou Numbers et te le renvoie en CSV. L\'app montre avant et après, séance par séance ; rien ne change sans ton accord, et une séance faite reste comme elle est.']],
      ['Noter une séance', ['Touche ▶ : choisis l\'activité et la salle (la dernière utilisée est proposée).', 'Touche une tuile puis ✓ (réussi) ou ✗ ; en voie, aussi « sec » (arrivé en haut avec du repos sur la corde). Après un ✓, une rangée de 5 s propose « Facile · Correct · Arraché » (et « À vue » au premier essai) : c\'est facultatif.', 'En haut : la durée de ta séance, ⏸ pour la mettre en pause, ⏲ pour le minuteur. Le repos part seul après chaque passage noté : une ligne en bas, qui dit « À toi » à la fin. ✕ l\'arrête.', 'Une ligne de filtres : Tout, Ma cote, et derrière « Plus » : Projets, Jamais essayés, À retenter. Le bouton à droite range les blocs par secteur, ligne, couleur ou niveau ; chaque groupe se replie.', '« En gros » : tu grimpes à deux et tu n\'as pas noté bloc par bloc ? Compte par cote. Exemple : en 5, 6 réussis sur 7 essayés. Ça compte dans la pyramide, l\'intensité et le taux de réussite, pas dans les blocs différents de ton niveau.', 'Une séance oubliée ? Avec des passages notés, elle s\'arrête seule après 3 h, à l\'heure du dernier. Sans passage (vélo, prépa), l\'app te demande à quelle heure elle a fini.', 'Le bilan se complète quand tu veux : « Plus tard » le garde dans Plan.', 'Un pan à inclinaison réglable ? Dis-le dans « Modifier la salle ». L\'inclinaison se choisit alors en haut de la séance, et le même bloc à deux inclinaisons compte comme deux blocs.']],
      ['Le suivi des doigts', ['Éteint au départ : il s\'allume dans « Ce que j\'affiche ». Il compte tes suspensions (prise, durée, séries, poids), depuis une séance de prépa ou Data › Corps › Ma santé.', 'Le total est en secondes par semaine. Exemple : 5 suspensions de 10 s font 50 s. À partir de +30 % par rapport à tes 4 dernières semaines, l\'app dit « à surveiller » : un repère, pas un avis médical.', 'Ces secondes ne s\'ajoutent pas à ta charge. Arrête dès que ça fait mal.', '« Jours durs pour les doigts », dans Data › Corps, marche même sans ce suivi : un jour compte s\'il a des suspensions, ou assez d\'essais à ton niveau tenu ou plus dur.']],
      ['Tes activités', ['Outils › Mes activités : aux quatre de base (bloc, voie, prépa, course) s\'ajoutent les tiennes, par exemple vélo ou yoga. Chacune a son nom, sa couleur, et ce que tu veux noter en plus de la durée et de l\'effort : distance, dénivelé, étapes à cocher, un nombre à toi.', 'Elles vivent partout comme les autres : ▶, Plan, cycles, Carnet, Stats, régularité dans Cap. Leur ordre dans ▶ est celui de Mes activités.', '« Compte dans la charge » : éteins-le pour une activité douce. Exemple : 1 h de yoga à effort 3 ajouterait 180 à ta charge ; éteint, elle n\'ajoute rien, mais son temps reste compté.', 'Une activité que tu ne fais plus se masque : elle n\'est plus proposée, ses séances restent. Une séance notée dans la mauvaise activité se change dans son bilan, tant qu\'elle n\'a ni bloc ni voie notés.', '« Ranger » change leur ordre avec des flèches. L\'initiale se choisit (une ou deux lettres) ; si une autre activité l\'a déjà, l\'app te le dit, sans bloquer.']],
      ['En falaise', ['Un site contient des secteurs, avec des voies et des blocs : c\'est ton topo. Il s\'encode dans Outils › Mes lieux, ou sur place (« Voie sur place » : un nom, une cote). Un topo se partage par fichier, sans tes essais ni ta méthode.', 'Pour commencer : ▶ › Falaise : le dernier site est proposé, « Changer › » en choisit un autre. Choisis le secteur, touche une voie, puis ✓, sec ou ✗.', 'Tête ou moulinette ? En tête, tu montes la corde avec toi et tu la passes dans les dégaines : si tu tombes, tu tombes jusque sous la dernière. En moulinette, la corde passe déjà par le haut. Une moulinette réussie est notée, mais ton niveau falaise ne compte que la tête.', 'Le point haut dit jusqu\'où tu es allé. Exemple : tu tombes juste après la 7e dégaine sur 12, tu notes 7. La fois suivante, tu vois si tu montes plus haut.', 'Réussi au premier essai ? Gᴿ demande « à vue ou flash ? ». À vue : tu ne savais rien de la voie. Flash : tu l\'avais vu grimper, ou un ami t\'avait dit où sont les prises.', 'Un projet est une voie que tu veux réussir, même sur plusieurs jours : elle reste en tête de liste, avec le nombre de jours et ton point haut.', 'Une journée de falaise oubliée s\'arrête seule après 6 h sans rien noter (3 h en salle), à l\'heure du dernier essai.', 'Sa fiche garde ta méthode, mouvement par mouvement, ton point haut au fil des jours et une phrase par essai. Tout ça reste sur ton téléphone.', 'La température et l\'humidité se notent dans la fiche de la journée. La charge compte un temps par essai ; il se règle dans Réglages › Mes nombres.']],
      ['Une grande voie', ['Une grande voie a plusieurs longueurs. Dans le topo d\'un site, + Voie, puis allume « Grande voie » et donne la cote et les mètres de chaque longueur.', 'En séance, touche-la : chaque longueur se note réussie ou pas, en tête ou en second. En second, tu grimpes après le premier, la corde vient du haut.', 'Exemple : L1 en tête, réussie en 5b ; L2 en second, réussie en 5c. Seule la L1 compte dans ton niveau falaise, comme une voie de 5b.', 'Pas de repos lancé tout seul. « Je m\'arrête ici » garde ce qui est noté ; une longueur se corrige en la touchant. Chaque longueur compte 15 min dans ta charge, comme un essai en voie.']],
      ['En compétition', ['Prévois-la dans Plan › + (une date, un lieu, l\'objectif de Cap qu\'elle sert), lance-la avec ▶ › Compétition, ou note-la après coup dans Carnet › +.', 'Une compétition a des tours : les qualifications, parfois une demi-finale, puis la finale. Le temps ne court que pendant un tour : « Fin du tour » l\'arrête, l\'attente ne compte pas.', 'Tu notes après le tour, bloc par bloc : à quel essai la zone, à quel essai le top. « Noter en direct » compte essai par essai. Top : tu tiens la dernière prise. Zone : tu tiens la prise à mi-parcours, qui rapporte des points même sans le top. Exemple : zone au 1er essai, top au 3e.', 'En voie, note ta hauteur : le numéro de la dernière prise tenue, avec un + si tu es parti vers la suivante. Exemple : tu tiens la 32 et tu tombes en visant la 33, tu notes 32+.', 'Autre format (vitesse, contest…) : un texte libre par tour.', 'Si tu notes la cote d\'un bloc ou d\'une voie, un top compte dans ton niveau en salle. Une compétition oubliée s\'arrête seule après 8 h sans rien noter.', '« Comment ça se compte » : simple (tops et zones), Coupe du monde (top 25, zone 10, moins 0,1 par essai raté avant), ou à toi. Le repos ne part pas tout seul en compétition ; ça se change dans Réglages › Mes nombres.']],
      ['Le Carnet', ['Le fil de tes jours : Mon jour en petits signes, puis tes séances, compétitions, tests, douleurs et ton journal. Touche une ligne pour la relire ou la modifier, un jour pour noter sa nuit ou sa forme après coup.', 'Deux pages. Journal : ta semaine, la plus récente en haut ; « Voir 5 semaines » remonte dans le passé, et un jour touché se lit seul. Bilans : par saison, mois par mois, ou toute ta carrière. Touche un mois pour voir ses semaines.', '+ ajoute une séance passée, une compétition, une lecture, une rencontre, un stage, une réflexion ou un épisode de blessure. ⌕ cherche un mot dans tout le Carnet, toutes années comprises.', '« Ce que j\'en garde » : une phrase par entrée, si tu veux. Elle ressort dans tes résumés, jamais en notification.', 'Moments forts ★ : l\'app repère une nouvelle meilleure cote, ta première voie de falaise en tête, un objectif confirmé, un record à un test, une compétition. Toucher ★ le retire. Tu marques les tiens dans le ⋯ d\'une séance ou d\'une entrée.', 'Un jour sans séance ni entrée n\'apparaît pas. Sa nuit, sa forme ou une douleur se lisent avec le filtre « Corps » (derrière « Plus »), et se notent après coup avec +.']],
      ['Montrer un bilan', ['Carnet › Bilans, ou Data › Évolution, « Montrer un bilan » : choisis une période et ce que le bilan contient, puis envoie le PDF à un coach, un kiné ou un médecin.', 'Attention : ce fichier n\'est pas chiffré, il est lisible par qui le reçoit. La santé (douleurs, forme, nuit, notes) est éteinte à chaque fois ; les noms de tes partenaires et de tes rencontres n\'y sont jamais.']],
      ['Ce que j\'affiche', ['Outils › « Ce que j\'affiche » éteint ce dont tu ne te sers pas : falaise, compétition, journal de vie, recommandations, stats, coachs…', 'Rien n\'est jamais effacé : tout reste dans la sauvegarde et dans tes exports, et revient quand tu rallumes. Une séance déjà faite reste toujours dans le Carnet.', 'Une douleur importante s\'affiche toujours.', '« Comment tu t\'entraînes ? », dans Réglages, change les valeurs de départ : l\'app montre d\'abord ce qui changerait, et n\'efface rien. « Mes nombres » règle les limites et les conseils ; chacun revient à la valeur de l\'app d\'un toucher.']],
      ['Sauvegarde et sécurité', ['Tout reste sur ce téléphone, chiffré, rangé par année. Pas de serveur, pas de compte.', 'Sauvegarde chaque semaine (Outils › Mes données) et garde ta clé de secours (12 mots) : sans elles, rien ne peut être récupéré.', 'Outils › Mes données en clair donne tes tableaux pour Excel et tout ton carnet en JSON, lisibles sans l\'app (non chiffrés).', '« Relire des mesures », au même endroit, reprend un fichier « mesures.csv » : l\'app montre ce qui est nouveau, sans doublon, et n\'ajoute rien sans ton accord.']]
    ]),
    mots: /** @type {Array<[string, string]>} */ ([
      ['À vue', 'Réussir une voie ou un bloc du premier coup, sans l\'avoir vu grimper ni avoir eu d\'informations.'],
      ['Flash', 'Réussir du premier coup, mais avec des informations (on l\'a vu faire, on a eu des conseils).'],
      ['Après travail', 'Réussir après plusieurs essais.'],
      ['Sec', 'Arriver en haut d\'une voie en se reposant sur la corde : ce n\'est pas une réussite.'],
      ['Cote', 'La difficulté d\'un bloc ou d\'une voie (ex. 6A en bloc, 6a en voie).'],
      ['Cote consolidée', 'La cote où tu réussis régulièrement : plusieurs blocs différents en quelques semaines.'],
      ['Dalle', 'Mur moins raide que la verticale : l\'équilibre et les pieds comptent plus que les bras.'],
      ['Dévers', 'Mur plus raide que la verticale : il faut du gainage et garder les pieds.'],
      ['Toit', 'Partie presque horizontale, au-dessus de soi.'],
      ['Réglette', 'Petite prise plate et étroite où l\'on tient du bout des doigts.'],
      ['Plat', 'Prise arrondie, sans bord net : on la tient à main ouverte, en frottement.'],
      ['Pince', 'Prise qu\'on serre entre le pouce et les doigts.'],
      ['Bac', 'Grosse prise facile à tenir.'],
      ['Talon-pointe', 'Crocheter une prise avec le talon ou la pointe du pied pour rester collé au mur.'],
      ['Carre', 'Bord du chausson posé sur la prise (carre intérieure ou extérieure).'],
      ['Lolotte', 'Genou tourné vers l\'intérieur et vers le bas, pour rapprocher la hanche du mur.'],
      ['Jeté', 'Mouvement dynamique où l\'on quitte toutes les prises un instant.'],
      ['Gainage', 'Tenir le corps solide entre les mains et les pieds, surtout en dévers.'],
      ['Moulinette', 'La corde passe déjà en haut de la voie : une chute est très courte.'],
      ['Topo', 'Le guide d\'une falaise : ses secteurs, ses voies, leur cote, leur longueur.'],
      ['Secteur', 'Une partie d\'une falaise ou d\'une salle, avec ses voies.'],
      ['Point haut', 'La dernière dégaine atteinte dans une voie pas encore réussie.'],
      ['Projet', 'Une voie ou un bloc que tu veux réussir, souvent sur plusieurs jours.'],
      ['Grande voie', 'Une voie de plusieurs longueurs de corde, avec des relais en chemin. Chaque longueur se note à part.'],
      ['Longueur', 'Le tronçon d\'une grande voie entre deux relais. L1 est la première.'],
      ['En second', 'Grimper après le premier de cordée, la corde venant du haut.'],
      ['Recommandation', 'Un changement proposé par l\'app à partir de ton carnet, avec sa raison. Tu l\'appliques, ou pas.'],
      ['Suspension', 'Se tenir par les doigts à une prise, sans les pieds, quelques secondes.'],
      ['Effort visé', 'L\'effort de 1 à 10 que tu veux mettre dans une séance prévue.'],
      ['Relais', 'Le point solide en haut d\'une longueur, où l\'on s\'attache.'],
      ['En tête', 'On monte la corde avec soi et on la clippe dans les dégaines au fur et à mesure.'],
      ['Dégaine', 'Deux mousquetons reliés, pour passer la corde dans les points d\'assurage.'],
      ['Décharge', 'Semaine légère pour récupérer et assimiler le travail.'],
      ['Feu vert', 'Critère qui dit qu\'on peut passer à l\'étape suivante.'],
      ['Partie', 'Un morceau de séance : échauffement, grimpe, renforcement ou souplesse.'],
      ['Dosage', 'Combien on en fait, semaine par semaine.'],
      ['Fil rouge', 'Un thème travaillé tout au long d\'un bloc d\'entraînement.'],
      ['Jalon', 'Une étape vers le grand objectif.'],
      ['Tour', 'Une partie d\'une compétition : qualifications, demi-finale, finale. Les mieux classés passent au tour suivant.'],
      ['Top', 'En compétition de bloc : le bloc réussi jusqu\'en haut, la dernière prise tenue.'],
      ['Zone', 'En compétition de bloc : la prise à mi-parcours. La tenir rapporte des points, même sans le top.'],
      ['Hauteur', 'En compétition de voie : jusqu\'où tu es monté, comptée en prises (32+ : la 32 tenue, parti vers la 33).'],
      ['Échéance', 'La date où tu veux avoir atteint un objectif.'],
      ['Phase', 'Une partie d\'un cycle, d\'une ou plusieurs semaines, avec son but : base, construction, réalisation, respiration ou décharge.'],
      ['Cran', 'Une cote de plus ou de moins dans l\'échelle commune : de 6A à 6A+, un cran.'],
      ['Pyramide', 'Tes blocs ou voies rangés par cote : beaucoup de faciles en bas, quelques-uns de durs en haut.'],
      ['Intensité', 'À quel point tu grimpes près de ta limite : le nombre d\'essais, leur difficulté et le temps entre deux.'],
      ['Charge', 'La durée d\'une séance × ton effort de 1 à 10. Elle sert à voir si tu en fais plus ou moins que d\'habitude.'],
      ['Plateau', 'Le même niveau depuis un moment, sans réussite au-dessus : 8 semaines au départ, réglable dans « Ma règle ».'],
      ['Dénivelé', 'Les mètres montés pendant une sortie. Exemple : du parking à 200 m au sommet à 620 m, 420 m de dénivelé.'],
      ['Classement', 'Ta place dans une compétition : la 1re est la meilleure.'],
      ['Période', 'Des dates : celles que tu regardes dans Stats, ou celles où tu as travaillé avec un coach.'],
      ['Moment fort', 'Un fait marquant de ton carnet, repéré par l\'app ou marqué ★ par toi.']
    ])
  },
  passage: {
    titre: '+ Passage', plus: '+ Passage', quand: 'Quand', sansBloc: 'Sans bloc précis', sansSalle: 'Sans salle (extérieur…)', 
    cote: 'Cote', suivant: 'Suivant', ajouteSeance: 'Passage ajouté à la séance de ce jour-là.', ajouteSeul: 'Passage noté.',
    aide: "Il rejoint la séance de ce jour-là s'il y en a une, sinon il reste seul."
  },
  competition: {
    titre: 'Compétition', nouvelle: 'Nouvelle compétition', prevoirTitre: 'Prévoir une compétition', modifierPrevue: 'Modifier la compétition prévue', sansNom: 'Compétition', apresCoup: 'Compétition passée',
    prevoirAide: 'une date, un lieu, un objectif de Cap', apresCoupAide: 'après coup : tours, résultats, classement',
    nom: 'Nom', nomAide: 'ex. Open de Namur', lieu: 'Lieu (facultatif)', categorie: 'Catégorie (facultatif)', categorieAide: 'ex. senior, vétéran', date: 'Date', dateManque: 'Choisis la date.',
    format: 'Format', formats: { bloc: 'Bloc', voie: 'Voie', autre: 'Autre' }, formatsAide: { bloc: 'tops, zones et essais', voie: 'une hauteur, ou le top', autre: 'un texte libre par tour (vitesse, contest, combiné…)' },
    sert: 'Sert un objectif', sertAucun: 'Aucun objectif en cours dans Cap.', consigne: 'À retenir ce jour-là (facultatif)', consigneAide: 'horaires, matériel, ce que tu veux essayer', prevoir: 'Prévoir', prevue: 'Compétition prévue.', commencer: '▶ Commencer', creer: 'Noter les résultats',
    tours: { qualif: 'Qualifications', demi: 'Demi-finale', finale: 'Finale' }, toursCourt: { qualif: 'Qualif.', demi: 'Demi', finale: 'Finale' }, choisirTour: 'Tour',
    bandeLib: 'Tours', entreTours: 'Entre deux tours : le temps ne compte pas.', debutTour: (/** @type {string} */ t) => `Commencer : ${t.toLowerCase()}`, finTour: 'Fin du tour', fin: 'Fin de la compétition', reprendreTour: 'Reprendre ce tour',
    tourDe: (/** @type {string} */ a, /** @type {string} */ b) => `${a} – ${b}`, heures: 'Heures du tour', heuresAide: 'Leur durée sert à ta charge ; l\'attente entre deux tours ne compte pas.', heuresVides: 'à préciser', debutH: 'Début', finH: 'Fin', effacerHeures: 'Effacer les heures', heuresManquent: 'Choisis le début et la fin.',
    mes: { bloc: 'Mes blocs', voie: 'Mes voies', autre: 'Ce tour' }, unBloc: (/** @type {number} */ i) => `Bloc ${i}`, uneVoie: (/** @type {number} */ i) => `Voie ${i}`,
    compte: (/** @type {number} */ t, /** @type {number} */ z, /** @type {number} */ n) => `${t} top${t > 1 ? 's' : ''} · ${z} zone${z > 1 ? 's' : ''} sur ${n} bloc${n > 1 ? 's' : ''}`, compteCourt: (/** @type {number} */ t, /** @type {number} */ z) => `${t} top${t > 1 ? 's' : ''} · ${z} zone${z > 1 ? 's' : ''}`,
    voieTop: (/** @type {number} */ i) => `voie ${i} : top`, voieHauteur: (/** @type {number} */ i, /** @type {string} */ h) => `voie ${i} : ${h}`, ligneBloc: (/** @type {number} */ i, /** @type {number} */ e, /** @type {number} */ z, /** @type {number} */ t) => `bloc ${i} : ${t ? `top au ${t === 1 ? '1er' : `${t}e`} essai` : z ? `zone, ${e} essai${e > 1 ? 's' : ''}` : `${e} essai${e > 1 ? 's' : ''}`}`,
    essais: (/** @type {number} */ n) => n ? `${n} essai${n > 1 ? 's' : ''}` : 'pas encore essayé', zoneAu: (/** @type {number} */ n) => `zone au ${n === 1 ? '1er' : `${n}e`}`, topAu: (/** @type {number} */ n) => `top au ${n === 1 ? '1er' : `${n}e`}`,
    noterEssai: (/** @type {string} */ b) => `${b} · noter un essai`, noterVoie: (/** @type {string} */ b) => `${b} · jusqu'où ?`, top: 'Top', zone: 'Zone', rate: 'Raté', chaqueAppui: 'Chaque appui compte un essai. Top : en haut. Zone : la prise à mi-parcours. Raté : ni l\'un ni l\'autre.', dejaTop: 'Top : ce bloc est fini.',
    retirerEssai: 'Annuler le dernier essai', hauteur: 'Hauteur', hauteurAide: 'le numéro de la dernière prise tenue, avec un + si tu es parti vers la suivante (ex. 32+)', hauteurFausse: 'Un nombre, avec un + si tu veux (ex. 32+).', effacer: 'Effacer', coteFacultative: 'Cote (facultatif)', coteAide: 'avec sa cote, un top compte dans ton niveau en salle', sansCote: 'sans cote',
    plusBloc: '+ Bloc', plusVoie: '+ Voie', retirerDernier: 'Retirer le dernier (vide)', texteTour: 'Comment ça s\'est passé, ton résultat',
    classement: 'Classement', classementAide: 'à saisir après', rang: (/** @type {number} */ r, /** @type {number} */ s) => `${r === 1 ? '1er' : `${r}e`}${s ? ` sur ${s}` : ''}`, maPlace: 'Ma place', surCombien: 'Sur combien (facultatif)', placeFausse: 'Ta place est un nombre, au plus celui des participants.',
    ressenti: 'Ressenti, ce que j\'ai appris', bilan: 'Bilan', infos: 'Modifier nom, lieu, catégorie', laCompetition: 'La compétition', modifierTours: 'Modifier les tours', abandonner: 'Abandonner', abandonnerAide: 'La compétition et ses résultats seront supprimés.', supprimer: 'Supprimer la compétition', supprimee: 'Compétition supprimée.', aucunResultat: 'Aucun résultat noté.',
    points: (/** @type {number} */ n) => `${String(n).replace('.', ',')} point${n >= 2 ? 's' : ''}`, bareme: 'Comment ça se compte', baremes: { simple: 'Simple', monde: 'Coupe du monde', moi: 'À moi' }, baremesAide: { simple: 'tops et zones, sans points', monde: 'top 25, zone 10, moins 0,1 par essai raté avant', moi: '' }, baremeAMoi: 'Les points d\'un top, d\'une zone, et ce que retire chaque essai raté avant. Gardé avec cette compétition.', parEssai: 'Par essai raté',
    auEssai: (/** @type {number} */ n) => `${n === 1 ? '1er' : `${n}e`} essai`, pasEu: 'pas eu', nEssaisTete: 'Essais', apresAide: 'Zone et top : à quel essai tu les as eus. Avec un top, les essais se comptent tout seuls.', noterDirect: 'Noter en direct, essai par essai', noterApres: 'Noter après le tour, bloc par bloc',
    changerFormat: 'Le format change les tours : ce qui est déjà noté serait perdu. Efface d\'abord les résultats.', resultats: 'Résultats', competitions: 'Compétitions', finAuto: 'Arrêtée d\'office (8 h sans rien noter) : corrige les heures d\'un tour si besoin.', deLobjectif: 'compétition'
  },
  memoire: {
    sortes: { lecture: 'Lecture', rencontre: 'Rencontre', stage: 'Stage', reflexion: 'Réflexion' }, sortesLettre: { lecture: 'L', rencontre: 'R', stage: 'S', reflexion: '✎' },
    sortesAide: { lecture: 'titre, auteur, ce que tu en gardes', rencontre: 'avec qui, ce que tu as appris', stage: 'dates, lieu, contenu', reflexion: 'un texte libre, daté' },
    moments: {
      cote: (/** @type {string} */ d, /** @type {string} */ c, /** @type {boolean} */ f) => `${d === 'voie' ? 'Première voie' : 'Premier bloc'} en ${c}${f ? ' en falaise' : ''}`, croix: (/** @type {string} */ d, /** @type {string} */ c) => `${d === 'voie' ? 'Première voie de falaise en tête' : 'Premier bloc de falaise'} (${c})`,
      objectif: (/** @type {string} */ t) => `Objectif atteint : ${t}`, test: (/** @type {string} */ t, /** @type {string} */ v) => `Record : ${t} ${v}`, competition: (/** @type {string} */ t, /** @type {number} */ r) => `Compétition : ${t}${r ? `, ${r === 1 ? '1er' : `${r}e`}` : ''}`
    },
    parApp: 'moment fort repéré par l\'app', retirer: (/** @type {string} */ t) => `Retirer des moments forts : ${t}`, retire: 'Retiré des moments forts.', retires: (/** @type {number} */ n) => `Moments retirés (${n})`, retiresAide: 'Touche un moment pour le remettre.', remettre: 'Remettre', remis: 'Moment fort remis.',
    // une entrée
    nouvelle: { lecture: 'Nouvelle lecture', rencontre: 'Nouvelle rencontre', stage: 'Nouveau stage', reflexion: 'Nouvelle réflexion' }, titreChamp: { lecture: 'Titre du livre ou de l\'article', rencontre: 'En quelques mots', stage: 'Nom du stage ou de la formation', reflexion: 'Titre (facultatif)' },
    date: 'Date', dateDebut: 'Du', dateFin: 'Au (facultatif)', dateFausse: 'La fin est avant le début.', auteur: 'Auteur (facultatif)', avec: 'Avec qui (facultatif)', lieu: 'Lieu (facultatif)', texte: { lecture: 'Tes notes (facultatif)', rencontre: 'Ce que tu as appris (facultatif)', stage: 'Le contenu (facultatif)', reflexion: 'Ton texte' },
    garde: 'Ce que j\'en garde', gardeAide: 'une phrase (facultatif) : elle ressort dans tes résumés', photo: 'Photo ou vidéo (facultatif)', photoAide: 'son nom ou sa date dans Photos ; le fichier n\'est jamais copié ici', manque: 'Écris au moins un titre ou un texte.',
    liens: 'Relié à', relier: '+ Relier', relierA: 'Relier à', unObjectif: 'Un objectif', uneQualite: 'Une qualité', unExercice: 'Un exercice', delier: (/** @type {string} */ t) => `Ne plus relier à ${t}`, aucunObjectif: 'Aucun objectif dans Cap.', momentFort: 'Moment fort ★', momentFortAide: 'ressort dans tes résumés',
    modifier: 'Modifier', supprimer: 'Supprimer', supprimee: 'Entrée supprimée.', enregistree: 'Noté dans ton Carnet.', prive: 'Tes textes restent sur ce téléphone, chiffrés.', options: 'Options de l\'entrée', relieDansJournal: 'Dans ton journal',
    // résumés
    voir: { saison: 'Par saison', carriere: 'Toute ma carrière' }, moisParMois: 'Mois par mois', saisonParSaison: 'Saison par saison', grandesEtapes: 'Mes grandes étapes', voirSaison: 'Voir cette saison mois par mois', plusDur: (/** @type {number} */ n) => n > 1 ? 'Les plus durs réussis' : 'Le plus dur réussi', ou: (/** @type {string} */ d, /** @type {boolean} */ f) => f ? `${d}, en falaise` : d, depuisDate: (/** @type {string} */ d) => `Depuis ${d}`,  heures: (/** @type {number} */ ms) => { const m = Math.round(ms / 60_000), h = Math.floor(m / 60); return h >= 20 ? `${Math.round(m / 60)} h` : m % 60 ? `${h} h ${String(m % 60).padStart(2, '0')}` : `${h} h`; },
    chSeances: (/** @type {number} */ n) => `séance${n > 1 ? 's' : ''}`, chTemps: 'de pratique', chMoments: (/** @type {number} */ n) => `moment${n > 1 ? 's' : ''} fort${n > 1 ? 's' : ''}`, meilleure: 'Meilleure cote', cote: (/** @type {string} */ d, /** @type {boolean} */ f, /** @type {string} */ c) => `${d}${f ? ' en falaise' : ''} ${c}`,
    aussi: (/** @type {number} */ c, /** @type {number} */ e) => [c ? `${c} compétition${c > 1 ? 's' : ''}` : '', e ? `${e} entrée${e > 1 ? 's' : ''} de journal` : ''].filter(Boolean).join(' · '),
    ligne: (/** @type {number} */ n, /** @type {string} */ d) => n ? `${n} séance${n > 1 ? 's' : ''} · ${d}` : 'pas de séance', semaine: (/** @type {string} */ a, /** @type {string} */ b) => `${a} – ${b}`, 
    ceQueJeGarde: 'Ce que j\'en garde', videPeriode: 'Rien de noté sur cette période.', videCarriere: 'Ta carrière s\'écrira ici, année par année.', precedente: 'Période précédente', suivante: 'Période suivante', enCours: 'Mise à jour des années…', 
    // chercher
    chercher: 'Chercher', chercherTitre: 'Chercher dans le Carnet', chercherAide: 'un titre, un lieu, un mot de tes notes', trouves: (/** @type {number} */ n) => n ? `${n} trouvé${n > 1 ? 's' : ''}` : 'Rien trouvé.', sansTexte: 'Ton journal, année par année. Écris un mot pour chercher aussi dans tes séances, compétitions et épisodes.', toutes: 'Tout'
  },
  bilanPdf: {
    titre: 'Bilan', titreDe: (/** @type {string} */ p) => `Bilan ${/^[aeiouyhàâéèêëîïôöùûü]/i.test(p) ? 'd\'' : 'de '}${p}`, pour: (/** @type {string} */ p) => `pour ${p}`, prepare: (/** @type {string} */ d) => `préparé le ${d}`, pied: (/** @type {string} */ p) => `Gᴿ · bilan${p ? ` · ${p}` : ''}`,
    rien: 'Rien de noté sur la période.', atteint: 'atteint', pasEncore: 'pas encore', echeance: (/** @type {string} */ d) => `échéance ${d}`, cycle: (/** @type {string} */ n) => `Cycle · ${n}`, bilanCycle: (/** @type {string} */ n) => `Bilan du cycle ${n}`.trim(), parCote: 'Réussites par cote', passee: (/** @type {number} */ n) => n ? `passée (${n} / 10)` : 'passée', debut: (/** @type {string} */ d) => `début ${d}`, fin: (/** @type {string} */ d) => `fin ${d}`, prochaine: (/** @type {string} */ t) => `Pour la prochaine fois : ${t}`, garde: (/** @type {string} */ t) => `Ce que j'en garde : ${t}`,
    chSeances: (/** @type {number} */ n) => `séance${n > 1 ? 's' : ''}`, chTemps: 'temps de pratique', chMeilleure: (/** @type {string} */ d) => `meilleure cote, ${d.toLowerCase()}`,
    colSeances: ['Date', 'Séance', 'Durée', 'Réussis', 'Meilleure', 'Effort'], colTests: ['Test', 'Qualité', 'Valeurs'], colDouleurs: ['Date', 'Où', 'Intensité'], colForme: ['Semaine du', 'Forme (1-5)', 'Nuit (1-5)', 'Sommeil (h)', 'Jours notés'],
    parties: { seances: 'Séances et compétitions', objectifs: 'Objectifs et feux verts', tests: 'Tests et capacités', moments: 'Moments forts', douleurs: 'Douleurs et blessures', forme: 'Forme et nuit', notes: 'Notes et réflexions' }, sante: 'santé',
    // l'écran
    montrer: 'Montrer un bilan', montrerAide: 'un PDF, pour qui tu veux', periode: 'Période', periodes: { cycle: 'Cycle', saison: 'Saison', annee: 'Année', choisir: 'Choisir…' }, contenu: 'Ce qu\'il contient', du: 'Du', au: 'Au', aucunCycle: 'Aucun cycle pour l\'instant : choisis une autre période.', datesFausses: 'La fin est avant le début.',
    pourTitre: 'Pour', pourAide: 'Son nom sera écrit en tête du bilan (facultatif).', personne: 'Ne pas l\'écrire', autre: 'Quelqu\'un d\'autre', autreAide: 'coach, kiné, médecin', nom: 'Nom',
    attention1: 'Le fichier est lisible par qui le reçoit', attention2: ', et il peut circuler : ce n\'est pas chiffré. La santé n\'y est que si tu l\'allumes. Les noms de tes partenaires et de tes rencontres n\'y sont jamais.', relis: 'Tes notes sont écrites telles quelles : relis-les, elles peuvent citer quelqu\'un.',
    preparer: 'Préparer le fichier', preparation: 'Préparation…', rienChoisi: 'Allume au moins une partie.', pret: 'Bilan prêt.', fichier: (/** @type {string} */ d) => `gr-bilan-${d}.pdf`
  },
  journal: {
    seance: 'Séance', enBref: 'En bref', coteMax: 'cote max réussie', aucunPassage: 'Aucun passage noté.', aucuneDouleur: 'Aucune douleur',
    modifierSeance: 'Modifier heures, salle, effort', modifierSeanceAide: 'dans le bilan',
    titre: 'Journal', vide: 'Aucune séance pour l\'instant.', aide: 'Tes séances apparaîtront ici, semaine par semaine.',
    vue: 'Affichage', semaines: 'Semaines', mois: 'Mois', cetteSemaine: 'Cette semaine', 
    nbPassages: (/** @type {number} */ n, /** @type {number} */ ok) => `${n} passage${n > 1 ? 's' : ''} · ${ok} ✓`,
    effortSur10: (/** @type {number} */ e) => `effort ${e}/10`, aCompleter: 'à compléter',
    seancePassee: 'Séance passée',
    seancePasseeAide: 'Une séance que tu n\'as pas lancée dans l\'app. Seule la date compte ; le reste peut attendre.',
    date: 'Date', dateManque: 'Choisis la date.', heureDebut: 'Début (facultatif)', dureeMin: 'Durée en min (facultatif)', dureeExemple: 'ex. 90', sansDuree: 'Sans durée, la séance compte pour 0 minute dans ton temps et ta charge. Tu peux la corriger plus tard, dans son bilan.',
    ensuite: 'Ensuite, tu touches les tuiles pour noter tes passages, puis le bilan si tu veux.', creerEtNoter: 'Créer et noter les passages',
    bilan: 'Bilan', appris: 'Appris : ', prochaine: 'Pour la prochaine fois : ',
    passages: 'Passages', passage: 'Passage', supprimerPassage: 'Supprimer ce passage',
    passageOublie: 'Passage oublié', plusPassage: '+ Passage oublié', plusDouleur: '+ Douleur',
    momentFort: 'Moment fort ★', momentFortAide: 'la séance ressort dans le Carnet (filtre ★)',
    passageSupprime: 'Passage supprimé.', options: 'Séance', supprimerSeance: 'Supprimer la séance', supprimerSeanceAide: 'La séance, ses passages et ses douleurs disparaissent du Carnet.', supprimerOui: 'Oui, supprimer', seanceSupprimee: 'Séance supprimée.'
  },
  salles: {
    enPlace: 'en place', reussisMot: 'réussis', projetsMot: 'projets', ajouterBloc: '+ Ajouter un bloc', ajouterVoie: '+ Ajouter une voie', regler: 'Régler la salle', cotesSalle: 'Cotes de la salle', nSecteurs: (/** @type {number} */ n) => n ? String(n) : 'aucun', sansResultats: 'un fichier, sans tes résultats', nomCouleur: 'Nom, couleur, archives', salle: 'Salle', cotCourt: 'cot.', pleinReussis: 'plein = réussis', essayesCourt: 'Essayés', mouvements: 'Nombre de mouvements (facultatif)', degaines: 'Nombre de dégaines (facultatif)', 
    cotation: 'Cotation', toutes: 'toutes', tous: 'tous', nCotes: (/** @type {number} */ n) => `${n} cotes`,
    modifierTitre: 'Modifier la salle', echelles: 'Échelles', secteursDe: (/** @type {string} */ d) => d === 'bloc' ? 'Secteurs des blocs' : 'Secteurs des voies', aucunSecteur: 'aucun',
    plusSecteur: '+ Secteur', repere: 'Repère (sur la tuile)', repereAide: 'Le repère court va sur les tuiles (S1, D…) ; le nom, facultatif, dans les listes.', nomSecteurExemple: 'ex. Le grand dévers',
    retirerSecteur: 'Retirer ce secteur', partageArchives: 'Partage et archives',
    aEssayer: '★ À essayer', aEssayerAide: 'en tête de la grille à ta prochaine séance', creerEtAutre: 'Créer et en ajouter un autre', blocCree: 'Bloc créé : le suivant reprend ses réglages.',
    salleRetiree: 'Salle retirée.', historiqueGardeCourt: 'l\'historique des essais est gardé', couleurCarte: 'Couleur de la carte', couleurN: (/** @type {number} */ n) => `Couleur ${n}`, archiver: 'Archiver la salle', desarchiver: 'Ressortir la salle', archivee: 'Salle archivée.', desarchivee: 'Salle ressortie.',
    demonterSecteur: 'Démonter tous les blocs de ce secteur', demonterSecteurAide: 'Ils passent dans « Blocs démontés » ; l\'historique de tes essais est gardé.', demonterSecteurOui: 'Oui, démonter le secteur',
    secteurDemonte: 'Secteur démonté.', optionsSecteur: 'Options du secteur', reussisCourt: 'Réussis', jamaisTres: 'Jamais',
    nuance: 'Nuance', nuanceAide: 'appui long : nuances', modifierSalle: (/** @type {string} */ n) => `Modifier ${n}`,
    lesDeux: 'Les deux', enBref: 'En bref', reussis: (/** @type {number} */ n) => `✓ ${n} réussi${n > 1 ? 's' : ''}`, projets: (/** @type {number} */ n) => `✗ ${n} projet${n > 1 ? 's' : ''}`, 
    titre: 'Salles', vide: 'Aucune salle pour l\'instant.', aide: 'Ajoute ta salle pour noter tes blocs et tes voies.',
    ajouter: '+ Ajouter une salle', recevoir: 'Recevoir une salle',
    partageAide: 'Une salle se partage en fichier non chiffré : elle ne contient que les blocs et l\'échelle, jamais tes passages. Pour en recevoir une : Outils › « Ouvrir… ».',
    nbBlocs: (/** @type {number} */ n, /** @type {boolean} */ voies = false) => n === 0 ? (voies ? 'aucune voie' : 'aucun bloc') : `${n} ${voies ? 'voie' : 'bloc'}${n > 1 ? 's' : ''}`,
    recue: (/** @type {string} */ n) => `Salle reçue : ${n}`,
    fichierRefuse: 'Ce fichier n\'est pas une salle Gᴿ.',
    fichierPret: 'Fichier de la salle enregistré.',
    nouvelle: 'Nouvelle salle', nom: 'Nom de la salle', nomManquant: 'Donne un nom à la salle.',
    disciplines: 'Disciplines', modele: 'Modèle d\'échelle', modeleDe: (/** @type {string} */ d) => `Échelle ${d === 'bloc' ? 'des blocs' : 'des voies'}`,
    modeleAide: 'Tu ajusteras les niveaux et leurs équivalences ensuite.', creer: 'Créer',
    echelle: (/** @type {string} */ e) => `Échelle : ${e}`,
    echelleTitre: (/** @type {string} */ d) => d === 'bloc' ? 'Échelle · blocs' : 'Échelle · voies',
    echelleAide: (/** @type {string} */ c) => `Les niveaux de la salle, et pour chacun sa cote ${c}. On le fait une fois ; toutes les comparaisons s'en servent.`,
    partirModele: 'Repartir d\'un modèle…', plusNiveau: '+ Niveau',
    niveauN: (/** @type {number} */ i) => `Niveau ${i}`, equivalenceDe: (/** @type {string} */ n) => `Équivalence de ${n}`, retirerNiveau: (/** @type {string} */ n) => `Retirer ${n}`,
    secteurs: 'Secteurs', tout: 'Tout', secteur: 'Secteur', sansSecteur: 'Sans secteur', ajouterSecteur: '+ Secteur', nomSecteur: 'Nom du secteur',
    renommer: 'Renommer', retirer: 'Retirer la salle', retirerAide: 'La salle, ses secteurs et ses blocs disparaissent. Tes séances et tes passages restent dans le Carnet, avec la cote et la couleur des blocs que tu as grimpés.', salleRetireeGardes: (/** @type {number} */ n) => `Salle retirée (${n} bloc${n > 1 ? 's' : ''} grimpé${n > 1 ? 's' : ''} gardé${n > 1 ? 's' : ''} pour l'historique).`, retirerOui: 'Oui, retirer',
    plusBloc: '+ bloc', plusVoie: '+ voie', 
    aucunBloc: 'Aucun bloc ici pour l\'instant.', aucuneVoie: 'Aucune voie ici pour l\'instant.',
    demontes: 'Démontés', historiqueGarde: (/** @type {number} */ n) => `${n} · historique gardé`,
    partager: 'Partager',
    nouveauBloc: (/** @type {string} */ d) => d === 'bloc' ? 'Nouveau bloc' : 'Nouvelle voie',
    modifierBloc: (/** @type {string} */ d) => d === 'bloc' ? 'Modifier le bloc' : 'Modifier la voie',
    creerBloc: (/** @type {string} */ d) => d === 'bloc' ? 'Créer le bloc' : 'Créer la voie',
    couleur: 'Couleur des prises', niveau: 'Niveau', inclinaison: 'Inclinaison', couloir: 'N° de couloir', nomFacultatif: 'Nom (facultatif)',
    monteLe: (/** @type {string} */ d) => `monté le ${d}`, modifier: 'Modifier',
    mesEssais: 'Mes essais', aucunEssai: 'Pas encore d\'essai sur ce bloc.',
    resumeEssais: (/** @type {number} */ n, /** @type {string} */ ok) => `${n} essai${n > 1 ? 's' : ''}${ok ? ` · réussi le ${ok}` : ''}`,
    projet: 'Projet à retenter', projetAide: 'revient en tête de la grille dans cette salle',
    demonter: 'Démonté (archiver)', remettre: 'Remettre au mur', estDemonte: 'Démonté : il n\'apparaît plus dans la grille. Son historique est gardé.',
    archive: 'Archivé : historique gardé.', remis: 'Remis au mur.'
  },
  seance: {
    nouvelle: 'Nouvelle séance', activite: 'Activité', salle: 'Salle', commencer: 'Commencer', changerSalle: 'Changer ›',
    activites: { bloc: 'Bloc', voie: 'Voie', maison: 'Prépa', course: 'Course', tests: 'Tests', competition: 'Compétition' },
    assurage: 'Assurage', assurageSeance: 'Assurage pour la séance', assurages: { moulinette: 'Moulinette', tete: 'Tête', auto: 'Auto' },
    assurageDuJour: (/** @type {string} */ a) => `Assurage du jour : ${a}`,
    sansSalle: 'Ajoute d\'abord un lieu : une salle (Outils › Mes lieux) ou un site de falaise, pour noter tes blocs et tes voies.',
    deMonJour: 'de Mon jour', reposParDefaut: 'Repos par défaut', 
    seanceLib: 'séance', enPauseLib: 'en pause', reposAutoAide: 'il part seul après chaque passage noté ; ✕ l\'arrête',
    minuteur: 'Minuteur',
    auProgramme: 'Au programme', nSurN: (/** @type {number} */ f, /** @type {number} */ n) => `${f} sur ${n}`, plusEtape: '+ Étape', nouvelleEtape: 'Nouvelle étape', 
    cocher: (/** @type {string} */ e) => `Fait : ${e}`, ceQueJeFais: 'Ce que je fais', ceQueJeFaisAide: 'Ajoute tes exercices pour les cocher au fil de la séance (facultatif).',
    prevueAujourdhui: 'prévue aujourd\'hui', prevueLe: (/** @type {string} */ d) => `prévue ${d}`, testsCourt: 'Tests', competCourt: 'Compét.', autre: 'Autre', maForme: 'Ma forme', dejaDouleur: 'Déjà une douleur ?', sinonAuBilan: 'sinon, au bilan', aucune: 'Aucune',
    rangements: { secteur: 'Secteur', ligne: 'Ligne', couleur: 'Couleur', niveau: 'Niveau' },
    sansSecteur: 'Sans secteur', ligneN: (/** @type {string} */ l) => `Ligne ${l}`, sansLigne: 'Sans ligne', coteN: (/** @type {string} */ n, /** @type {string} */ eq) => eq && eq !== n ? `${n} · ≈ ${eq}` : n, sansCote: 'Sans cote',
    blocsTentes: (/** @type {number} */ n, /** @type {number} */ t, /** @type {string} */ a) => `${n} ${a === 'voie' ? 'voie' : 'bloc'}${n > 1 ? 's' : ''} · ${t} tenté${a === 'voie' ? 'e' : ''}${t > 1 ? 's' : ''}`,
    passageRetire: 'Passage retiré.',
    pourAujourdhui: 'Pour aujourd\'hui',
    quitter: 'Revenir (la séance continue)',
    pause: 'Pause', reprendre: 'Reprendre', enPause: 'en pause',
    nbPassages: (/** @type {number} */ n, /** @type {number} */ ok) => n === 0 ? '0 passage' : `${n} passage${n > 1 ? 's' : ''}${ok ? ` · ${ok} ✓` : ''}`,
    reposMot: 'repos', reposFini: 'fini', aToi: 'À toi', surDuree: (/** @type {string} */ d) => `sur ${d}`, sortieLibre: 'sortie libre', dureeDite: (/** @type {number} */ h, /** @type {number} */ m) => `Séance : ${h ? `${h} h ` : ''}${m} min`,
    ranger: 'Ranger les blocs par', rangementsAide: { secteur: 'les zones de la salle', ligne: 'le numéro de couloir', couleur: 'la couleur des prises', niveau: 'du plus facile au plus dur' }, rangerAide: 'Ton choix est retenu pour les prochaines séances.',
    reposBtn: 'Repos', repos: 'Durée du repos', reposArreter: 'Arrêter le repos', minutes: (/** @type {number} */ m) => Number.isInteger(m) ? `${m} min` : `${Math.floor(m)} min ${String(Math.round(m % 1 * 60)).padStart(2, '0')}`, 
    fil: 'Derniers passages', annulerDernier: 'Annuler le dernier passage',
    noter: 'Noter', reussi: 'Réussi', sec: 'Sec', echoue: 'Échoué', plusTitre: 'Plus', nbRepos: 'Nombre de repos (sec)',
    jamaisTente: (/** @type {string} */ a) => a === 'voie' ? 'jamais tentée' : 'jamais tenté', dejaEchecs: (/** @type {number} */ n) => `déjà ${n} ✗`,
    sansBloc: (/** @type {string} */ c) => `Cote ${c} · sans bloc`, coteSeule: 'passage sans bloc précis', coteSansBloc: 'Cote sans bloc précis', plusCote: '+ cote sans bloc',
    filtres: 'Filtrer les blocs', filtreMaCote: 'Ma cote', filtreProjets: 'Projets', filtreJamais: 'Jamais essayés', filtreRetenter: 'À retenter', filtreVide: 'Aucun bloc pour ce filtre.',
    donne: (/** @type {string} */ p) => `Passage donné à ${p}.`,
    aVue: 'À vue', styles: { 'a-vue': 'à vue', flash: 'flash', travail: 'après travail' }, styleReussite: (/** @type {string} */ st, /** @type {number} */ n, /** @type {string} */ d) => st === 'travail' ? `réussi le ${d}, au ${n}e essai` : `réussi le ${d}, ${st === 'a-vue' ? 'à vue' : 'flash'}`,
    commentCetait: 'Comment c\'était ?', facultatif: 'facultatif', ressenti: 'Ressenti', ressentis: { facile: 'Facile', correct: 'Correct', arrache: 'Arraché' },
    douleur: 'Douleur', fin: 'Terminer',
    passageTitre: 'Ce passage', assuragePassage: 'Assurage de ce passage', rienAPreciser: 'Note d\'abord un passage.',
    laSeance: 'La séance', changerAssurage: 'Changer l\'assurage', changerDeSalle: 'Changer de salle',
    abandonner: 'Abandonner la séance', abandonnerAide: 'La séance et ses passages seront supprimés.', abandonnerOui: 'Oui, abandonner',
    pour: (/** @type {string} */ p, /** @type {string} */ s) => `Pour ${p} · ${s}`, 
    aideMaison: 'Le chrono tourne. Tu noteras l\'effort et ce que tu as fait dans le bilan.',
    aideCourse: 'Le chrono tourne. Tu noteras la distance et l\'effort dans le bilan.',
    ou: 'Où ?', cote: 'Côté', combien: 'Combien ? (0 à 10)', rien: 'rien', insupportable: 'insupportable',
    zones: { doigts: 'Doigts', poignet: 'Poignet', avantbras: 'Avant-bras', coude: 'Coude', epaule: 'Épaule', dos: 'Dos', hanche: 'Hanche', genou: 'Genou', cheville: 'Cheville', autre: 'Autre' },
    cotes: { gauche: 'Gauche', droite: 'Droite', deux: 'Les deux' },
    douleurForte: 'Douleur forte.', douleurConseil: 'Mieux vaut arrêter, ou passer à du facile. C\'est toi qui décides.',
    douleurManque: 'Choisis où et combien.', noterDouleur: 'Noter la douleur', douleurPrive: 'reste sur ton téléphone · une note se complète après'
  },
  // 1.4.1 · Mes activités (Ac1 à Ac4)
  activites: {
    titre: 'Mes activités', outils: (/** @type {number} */ n) => n ? `4 de base, ${n} à toi` : 'les 4 de base ; ajoute les tiennes', 
    nouvelle: 'Nouvelle activité', modifier: 'Modifier l\'activité', sansNom: 'Activité', inconnue: 'Activité retirée',
    base: { bloc: 'salle ou falaise · blocs notés', voie: 'salle ou falaise · voies notées', maison: 'étapes à cocher', course: 'distance, étapes à cocher' }, dureeSeule: 'durée seulement', aMoi: 'à moi',
    note: { distance: 'distance', denivele: 'dénivelé', etapes: 'étapes' }, charge: 'charge', horsCharge: 'hors charge',
    masquees: 'Masquées', masqueesAide: 'Une activité masquée n\'est plus proposée. Ses séances et ses chiffres restent.', remettre: 'Remettre', masquer: 'Masquer', masquerAide: 'elle n\'est plus proposée ; ses séances et ses chiffres restent', masquee: (/** @type {string} */ n) => `${n} : masquée.`, remise: (/** @type {string} */ n) => `${n} : de nouveau proposée.`,
    gardees: (/** @type {number} */ n) => n ? `${n} séance${n > 1 ? 's' : ''} gardée${n > 1 ? 's' : ''} dans le Carnet` : 'aucune séance', derniere: 'Garde au moins une activité : sinon, rien à proposer dans ▶.',
    nom: 'Nom', nomManque: 'Donne-lui un nom.', nomPris: 'Une activité porte déjà ce nom.', couleur: 'Couleur', couleurs: { ciel: 'Ciel', indigo: 'Indigo', menthe: 'Menthe', rose: 'Rose', citron: 'Citron', peche: 'Pêche' }, initialeAide: 'Son initiale la distingue aussi, sans la couleur.',
    ceQuOnNote: 'Ce qu\'on note', ceQuOnNoteAide: 'La durée et l\'effort y sont toujours. Tout le reste est facultatif à chaque séance.', distance: 'Distance', distanceAide: 'en km', denivele: 'Dénivelé', deniveleAide: 'en mètres', etapes: 'Étapes à cocher', etapesAide: 'comme en prépa, avec le minuteur', nombre: 'Un nombre à moi', nombreAide: 'longueurs, kilos, tours…',
    sonNom: 'Son nom', sonNomExemple: 'ex. Longueurs', nombreManque: 'Donne un nom à ce nombre, ou éteins-le.', unite: 'Unité (facultatif)',
    compteCharge: 'Compte dans la charge', compteChargeAide: 'durée × effort, comme les autres', chargePasse: 'Éteins-le pour une activité douce. Le changer plus tard recalcule aussi le passé.',
    creer: 'Créer l\'activité', creee: (/** @type {string} */ n) => `${n} : ajoutée.`, enregistree: 'Activité enregistrée.', supprimer: 'Supprimer l\'activité', supprimee: 'Activité supprimée.', pasSupprimer: (/** @type {number} */ s) => s ? 'Elle a des séances : tu peux la masquer, pas la supprimer.' : 'Ton plan, un modèle ou un objectif la nomme : tu peux la masquer, pas la supprimer.',
    champs: { distance: 'Distance (km)', denivele: 'Dénivelé (m)' }, km: (/** @type {string} */ v) => `${v} km`, metres: (/** @type {string} */ v) => `${v} m de dénivelé`, leNombre: (/** @type {string} */ n, /** @type {string} */ v, /** @type {string} */ u) => `${n} : ${v}${u ? ` ${u}` : ''}`,
    ceQueJaiFait: 'Ce que j\'ai fait', changer: 'Changer l\'activité', changee: (/** @type {string} */ n) => `Séance rangée en ${n.toLowerCase()}.`, aide: 'Le chrono tourne. Tu noteras le reste dans le bilan.',
    ranger: 'Ranger', rangerFini: 'Terminé', rangerAide: 'Les flèches changent l\'ordre. Il vaut partout : ▶, Plan, statistiques.', monter: (/** @type {string} */ n) => `Monter ${n}`, descendre: (/** @type {string} */ n) => `Descendre ${n}`, initiale: 'Initiale (1 ou 2 lettres)', initialeProposee: (/** @type {string} */ i) => `Laisse vide pour garder « ${i} », proposée par l\'app.`, initialePrise: (/** @type {string} */ i, /** @type {string} */ n) => `« ${i} » est déjà celle de ${n}. Tu peux la garder.`,
    recevoir: 'Activités du programme', recevoirAide: 'Ce programme contient des activités que tu n\'as pas encore. Elles s\'ajoutent à Mes activités.', recevoirCharge: 'compte dans la charge', recevoirAnnuler: 'Annuler', recevoirOk: 'Ajouter le programme',
    recues: (/** @type {number} */ n) => n ? ` ${n} activité${n > 1 ? 's' : ''} ajoutée${n > 1 ? 's' : ''} à Mes activités.` : ''
  },
  bilan: {
    premieres: 'Premières réussites',
    titre: (/** @type {string} */ d) => `Bilan · ${d}`, titreCourt: 'Bilan', reprendre: 'Reprendre la séance', reussisEssayes: 'réussis / essayés', meilleureCourt: 'meilleure', plan: 'plan', etapesFaites: 'étapes faites', suivie: (/** @type {string} */ t) => `Séance prévue : ${t}`,
    commentCetait: 'Comment c\'était', aucuneDouleur: 'Aucune douleur', duree: 'durée', passages: (/** @type {number} */ ok, /** @type {number} */ e) => `passages · ${ok} ✓ · ${e} ✗`, meilleure: 'meilleure ✓, échelle commune',
    heures: 'Corriger la date et les heures', jourSeance: 'Date', debut: 'Début', finH: 'Fin', heuresFausses: 'La fin doit venir après le début, 16 h plus tard au plus, et pas dans le futur.',
    finAuto: 'Séance arrêtée d\'office à l\'heure du dernier passage (3 h sans rien noter). Corrige les heures si besoin.',
    effort: 'Effort de la séance', effortN: (/** @type {number} */ n) => `Effort ${n} sur 10`, facultatif: 'facultatif', tresFacile: 'très facile', maximal: 'maximal',
    forme: 'Forme du jour',
    completer: 'Compléter les passages', aPreciser: (/** @type {number} */ n) => `${n} à préciser`, cause: 'Cause', aisance: 'Aisance',
    causes: { bras: 'Bras', technique: 'Technique', tete: 'Tête', autre: 'Autre' },
    projets: 'Projets à retenter', projetsAide: 'Les blocs cochés reviennent en tête de la grille la prochaine fois.',
    appris: 'Ce que j\'ai appris', prive: 'reste sur ton téléphone',
    prochaineFois: 'Pour la prochaine fois', prochaineAide: 'Une phrase, rappelée au début de la prochaine séance.',
    plusTard: 'Plus tard', pourFinir: 'Pour finir', unePhrase: 'une phrase', aucuneAuDepart: 'aucune au départ', aNoter: 'à noter si besoin', ok: 'OK', nCoches: (/** @type {number} */ n) => n ? `${n} coché${n > 1 ? 's' : ''}` : 'les blocs ratés aujourd\'hui', reussis: 'réussis', etapesCourt: 'étapes', },
  secours: {
    titre: 'Ta clé de secours',
    intro1: 'Ces ', intro2: '12 mots', intro3: ' ouvrent tes sauvegardes, sur ce téléphone ou un autre. Écris-les sur papier, dans l\'ordre, et range-les chez toi.',
    garde1: 'Pas de photo ni de note sur le téléphone : qui a ces mots et ta sauvegarde peut lire tout ton carnet. ',
    garde2: 'Fichier et clé perdus = données perdues', garde3: ' : personne ne peut les retrouver.',
    ecrits: 'Je les ai écrits', imprimer: 'Imprimer', plusTard: 'Plus tard',
    verifier: 'Vérifions', verifierAide: 'Tape trois mots de ta feuille, sans les regarder sur l\'écran.',
    motN: (/** @type {number} */ n) => `Mot n° ${n}`, quatre: 'Les 4 premières lettres suffisent ; les accents ne comptent pas.',
    verifierBtn: 'Vérifier', encoreMots: (/** @type {number} */ n) => n === 1 ? 'Encore 1 mot à taper' : `Encore ${n} mots à taper`, revoirMots: 'Revoir les mots', faux: (/** @type {number} */ n) => `Le mot n° ${n} ne correspond pas. Revois ta feuille.`,
    prete: 'Clé de secours gardée.',
    revoirTitre: 'Ma clé de secours', revoirAide: 'Les mêmes 12 mots ouvrent toutes tes sauvegardes faites depuis leur création.',
    verifierFeuille: 'Vérifier ma feuille', nouvelle: 'Nouvelle clé…',
    nouvelleTitre: 'Nouvelle clé de secours', nouvelleAide: 'À faire si quelqu\'un a pu voir ta feuille. Les sauvegardes déjà faites restent lisibles avec l\'ancienne clé ; les suivantes, seulement avec la nouvelle.',
    nouvelleOui: 'Créer une nouvelle clé',
    aCreer: 'Clé de secours à créer', aCreerAide: 'sans elle, pas de sauvegarde'
  },
  sauvegarde: {
    rappel: 'Sauvegarde', depuis: (/** @type {string} */ quand, /** @type {number} */ n) => `${quand} · ${n} changement${n > 1 ? 's' : ''} depuis`,
    ilYa: (/** @type {number} */ j) => j <= 0 ? 'dernière aujourd\'hui' : `dernière il y a ${j} jour${j > 1 ? 's' : ''}`, jamais: 'jamais faite',
    sauvegarder: 'Sauvegarder', prete2: 'Sauvegarde prête', envoyer: 'Envoyer…', prete: 'Sauvegarde prête. Range-la dans Fichiers, iCloud Drive ou sur ton PC.', annulee: 'Sauvegarde annulée.',
    nomFichier: (/** @type {string} */ d) => `gr-sauvegarde-${d}.gr`
  },
  restaurer: {
    titre: 'Restaurer une sauvegarde', titreReglages: 'Ouvrir une sauvegarde', jaiUne: 'J\'ai une sauvegarde',
    pasSauvegarde: 'Ce fichier n\'est pas une sauvegarde Gᴿ.', duJour: (/** @type {string} */ d, /** @type {string} */ ko) => `sauvegarde du ${d} · ${ko}`,
    changer: 'Changer', fichier: 'Fichier',
    tape1: 'Tape tes ', tape2: '12 mots', tape3: ', dans l\'ordre. Tu peux aussi les coller tous d\'un coup dans la première case.',
    controleAide: 'Une faute de frappe est presque toujours repérée : les mots contiennent leur propre contrôle.',
    ouvrir: 'Ouvrir la sauvegarde', motInconnu: (/** @type {number} */ n) => `Le mot n° ${n} n\'est pas dans la liste.`,
    manque: (/** @type {number} */ n) => `Il manque ${12 - n} mot${12 - n > 1 ? 's' : ''}.`,
    controle: 'Un des mots est faux ou deux mots sont inversés.', pasCesMots: 'Ces mots n\'ouvrent pas cette sauvegarde. Est-ce la bonne clé ?',
    ignores: (/** @type {number} */ n) => n > 1 ? `${n} éléments de ce fichier étaient abîmés : ils ont été laissés de côté. Le reste est complet.` : 'Un élément de ce fichier était abîmé : il a été laissé de côté. Le reste est complet.',
    rate: 'La sauvegarde n\'a pas pu être ajoutée. Ton carnet est resté comme avant.',
    illisible: 'Ce fichier est abîmé ou vient d\'une version plus récente de Gᴿ.',
    revenu: 'Tout est revenu', ouverte: 'Sauvegarde ouverte',
    resume: (/** @type {{seances: number, passages: number, salles: number, douleurs: number}} */ r) => [`${r.seances} séance${r.seances > 1 ? 's' : ''} · ${r.passages} passage${r.passages > 1 ? 's' : ''}`, `${r.salles} salle${r.salles > 1 ? 's' : ''} · ${r.douleurs} douleur${r.douleurs > 1 ? 's' : ''} notée${r.douleurs > 1 ? 's' : ''}`],
    derniere: (/** @type {string} */ d) => `dernière séance : ${d}`,
    choisirOuverture: 'Choisis maintenant comment ouvrir l\'app sur ce téléphone. Ta clé de secours reste la même.',
    continuer: 'Choisir comment ouvrir', ajoute: 'Ajouté à ton carnet, sans rien effacer.', terminer: 'Terminer', attente: 'Ouverture…'
  },
  csv: {
    titre: 'Exporter en clair', aide1: 'Un fichier ', aide2: ' : un tableau par sorte de données, lisible dans Excel (point-virgule, virgule décimale), et tout en JSON documenté (donnees.json, LISEZMOI.txt), lisible sans l\'app.',
    lignes: (/** @type {number} */ n) => `${n} ligne${n > 1 ? 's' : ''}`,
    attention1: 'Ce fichier ', attention2: 'n\'est pas chiffré', attention3: ' et contient ta santé : douleurs, forme, nuit, mesures, notes et journal. Garde-le pour toi.',
    exporter: 'Exporter', pret: 'Export prêt.'
  },
  reglages: {
    mesNombres: 'Mes nombres', mesNombresAide: 'L\'app marche sans y toucher.', nombres: { semaine: 'Conseils sur ma semaine', doigts: 'Jours durs pour les doigts', projets: 'Proposer un projet', charge: 'Charge en falaise', saison: 'Avant mes dates importantes' }, reposComp: 'Repos automatique en compétition', reposCompAide: 'éteint : le temps y est compté par bloc',
    titre: 'Réglages',
    monProfil: 'Infos', prenom: 'Prénom', discipline: 'Discipline préférée', lesDeux: 'Les deux', enregistre: 'Enregistré.',
    nom: 'Nom', naissance: 'Naissance (mois et année)', debutGrimpe: 'Début de l\'escalade (mois et année)', taille: 'Taille (cm)', envergure: 'Envergure (cm)', main: 'Main forte', mains: { droite: 'Droite', gauche: 'Gauche', deux: 'Les deux' }, urgence: 'Contact d\'urgence', urgenceAide: 'nom et téléphone', facultatif: 'Tout est facultatif, et reste sur ce téléphone.',
    texte: 'Taille du texte', tailles: { normal: 'Normal', grand: 'Grand', 'tres-grand': 'Très grand' }, texteExemple: 'Force · Salle du Nord', texteExemple2: 'Bloc · 1 h 45 · effort visé 8', texteAide: 'Tous les écrans suivent, sauf le chrono et le minuteur, déjà grands. Avec « Très grand », des rangées passent sur deux lignes.',
    apparence: 'Apparence', auto: 'Auto', clair: 'Clair', sombre: 'Sombre', autoAide: 'Auto = comme le téléphone',
    ajouterSalle: 'Ajouter une salle', 
    changerCode: 'Changer le code', mettreCode: 'Mettre un code', mettreCodeAide: 'puis Face ID, si tu veux ; tes données ne changent pas', sansCode: 'Revenir à « Sans code »', sansCodeAide: 'l\'app s\'ouvre directement ; ton code actuel sera demandé', activerFaceId: 'Activer Face ID', activerFaceIdAide: 'ton code actuel sera demandé', retirerFaceId: 'Retirer Face ID',
    seance: 'Pendant une séance', ecranAllume: 'Écran allumé', ecranAllumeAide: 'le téléphone ne se verrouille pas pendant une séance',
    reposAuto: 'Repos automatique', reposAutoAide: 'il part seul après chaque passage noté',
    reposDe: (/** @type {string} */ a) => `Repos en ${a.toLowerCase()}`, sonRepos: 'Son à la fin du repos',
    sonSilencieux: 'Sonner même en silencieux', sonSilencieuxAide: 'repos et minuteur ; ta musique peut s\'arrêter au moment du bip',
    essayerSon: 'Essayer le son', essayerSonAide: 'deux bips courts', sonJoue: 'Deux bips joués. Rien entendu ? Monte le volume, ou allume « Sonner même en silencieux ».', sonRefuse: 'Le téléphone a refusé le son.',
    securite: 'Ouverture et sécurité', ouvrirAvec: 'Ouvrir avec', reverrouiller: 'Reverrouiller après', reverrouillerAide: 'jamais pendant une séance', minutes: (/** @type {number} */ n) => `${n} min`,
    modes: { faceid: 'Face ID + code', code: 'Code seul', sans: 'Sans code' },
    donnees: 'Effacer', donneesAide: 'Tout reste sur ce téléphone, chiffré. Sans sauvegarde ni clé de secours, rien ne peut être récupéré.',
    sauvegarde: 'Sauvegarde', sauverMaintenant: 'Sauvegarder maintenant', derniere: (/** @type {string} */ d) => `dernière : ${d} · chiffrée`, jamais: 'jamais faite',
    rappel: 'Me le rappeler', rappelAide: 'une ligne dans Plan', frequences: /** @type {Record<string, string>} */ ({ '3': 'Tous les 3 jours', '7': 'Chaque semaine', '14': 'Toutes les 2 semaines', '30': 'Chaque mois', '0': 'Jamais' }),
    cle: 'Clé de secours', cleVerifiee: (/** @type {string} */ d) => `vérifiée le ${d}`, cleACreer: 'à créer, pour pouvoir sauvegarder', revoir: 'Revoir', creer: 'Créer',
    ouvrirSauvegarde: 'Ouvrir une sauvegarde', 
    enClair: 'Mes données en clair', exporter: 'Exporter en clair', exporterAide: 'CSV pour Excel et JSON complet ; non chiffré, santé comprise',
    effacer: 'Effacer toutes mes données…',
    effacerConfirmer: 'Tout effacer ? Séances, salles, douleurs : rien ne pourra être récupéré.',
    effacerOui: 'Oui, tout effacer', annuler: 'Annuler',
    version: (/** @type {string} */ v) => `Gᴿ ${v}`
  },
  retour: 'Retour', options: 'Options', fermer: 'Fermer', enregistrer: 'Enregistrer'
};
