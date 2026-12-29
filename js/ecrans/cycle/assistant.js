// « Construire un cycle » (Q252, Q252b, toile page 20, P5 à P7) : les 7 étapes de Grimpe
// (Départ, Objectif, Jours, Phases, Séances, Feux verts, Récapitulatif), toutes facultatives
// et dans l'ordre qu'on veut (les points en haut ; Passer et Suivant en bas, Q254.5).
// Quatre départs, dont le programme d'un coach (source notée, son texte gardé tel quel).
// Alertes jamais bloquantes. Rien n'est écrit avant « Créer le cycle ».
// Aussi : la fiche du cycle (un ✎ par étape), les modèles et le choix d'un coach.

import { date, prochainLundi } from '../../noyau/dates.js';
import { minuitProche } from '../../noyau/jours.js';
import { lire } from '../../noyau/modele.js';
import { MODELES_APP } from '../../noyau/modeles.js';
import { etendre } from '../../noyau/parties.js';
import * as PL from '../../noyau/plan.js';
import { ajouter, changer, ensemble, supprimer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { C, P } from '../commun/activite.js';
import { afficher, h, message, panneau } from '../commun/dom.js';
import { activitesProposees, mesCoachs, mesCycles, mesDeparts, mesSeances, prevuesDu } from '../commun/mesdonnees.js';
import { ecrans } from '../registre.js';
import { etapeFeux, etapeRecap } from './etaperecap.js';
import { etapeDepart, etapeJours, etapeObjectif, etapePhases } from './etapesassistant.js';
import { etapeSeances, lesSeances, parPhase } from './etapeseances.js';
import { defautDe } from './gabarits.js';
import { valeursModele } from './modeles.js';
import { dispoDe } from './semaine.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('../../noyau/plan.js').Brouillon} Brouillon */
/** @typedef {import('../../noyau/plan.js').Feu} Feu */

/**
 * L'assistant. Sans `cycle`, il crée un cycle ; avec, il le modifie (Q51 : les séances à venir
 * suivent, celles déjà faites ne bougent pas).
 * @param {HTMLElement} racine
 * @param {() => void} retour
 * @param {{cycle?: Element, etape?: number, depart?: Brouillon['depart'], modele?: string, preparer?: (b: Brouillon) => void, regler?:
 * (b: Brouillon) => void, apres?: () => Promise<void>, reprendre?: boolean, reprendreA?: number}} [o]
 *   1.5.3 : `reprendre` rouvre ce qui était commencé
 *   1.6 : `preparer` remplit un cycle neuf (thème, objectif), qui se garde comme les autres
 *   1.5 : `regler` préremplit (une recommandation), `apres` n'est appelé que si on enregistre
 */
export function assistant(racine, retour, o = {}) {
  const existant = o.cycle;
  // 1.0 (Q311) : un cycle « à construire » (posé par « Construire la saison ») se remplit avec les 4 départs
  const remplir = Boolean(existant && lire(existant, 'aConstruire', false));
  const seances = mesSeances();
  // le cycle précédent : le dernier qui commence avant celui-ci (ou avant tout, pour un nouveau), déjà rempli
  const avant = remplir && existant ? Number(lire(existant, 'debut', 0)) : Infinity;
  const precedent = mesCycles()
    .filter(c => c.id !== existant?.id && !lire(c, 'aConstruire', false) && Number(lire(c, 'debut', 0)) < avant)
    .at(-1);
  /** @type {Brouillon} */
  let b = existant
    ? PL.brouillonDe(existant)
    : PL.brouillonDe(
        {},
        {
          depart: o.depart ?? 'zero',
          source: o.depart === 'coach' ? 'coach' : 'moi',
          enParties: true,
          vides: o.depart === 'coach' || !mesDeparts().seances,
          jours: PL.joursHabituels(seances, Date.now(), a => activitesProposees().some(x => x.cle === a))
        }
      );
  // 1.6 : un cycle « à construire » est encore vide, il s'écrit en parties
  if (remplir) {
    b.enParties = true;
    b.vides = !mesDeparts().seances;
  }
  if (existant) b.feux = /** @type {Feu[]} */ (structuredClone(lire(existant, 'feux', [])));
  /** Ce que garde un cycle à construire, quel que soit le départ (Q311) : dates, phases, objectifs, nom, feux. */
  const gardeRemplir = () =>
    remplir && existant
      ? {
          debut: b.debut,
          semaines: b.semaines,
          phases: [...b.phases],
          objectifs: [...b.objectifs],
          nom: b.nom,
          exceptions: {},
          ...(b.feux.length ? { feux: b.feux } : {})
        }
      : {};
  // 1.7.1 (AC1) : après `gardeRemplir`, dont il a besoin
  if (!existant && o.modele) appliquerModele(o.modele);
  if (!existant && o.depart === 'coach' && !b.coach) b.coach = mesCoachs().at(-1)?.id ?? '';
  o.preparer?.(b);
  o.regler?.(b);
  let dispo = dispoDe(b);
  if (!existant && !o.modele && o.depart === undefined && Object.values(b.jours).flat().length) dispo.ouvert = false;
  // 1.5.3 (R37) : ce qui est commencé se garde à chaque changement ; pas pour une recommandation, qui se rouvre toute seule
  const cleB = existant?.id ?? '',
    gardable = !o.regler && !o.apres,
    commence = gardable ? coffre.lesBrouillons()[cleB] : undefined;
  const etat = {
    etape: o.etape ?? 0,
    vues: new Set(existant && !remplir ? [0, 1, 2, 3, 4, 5] : []),
    pinceau: /** @type {string} */ ('construction'),
    semaine: 0,
    aussiModele: false,
    change: Boolean(o.regler || o.preparer)
  };
  const minutes = () => dispo.minutes;
  const defaut = () => defautDe(b, { minutes: minutes(), maison: dispo.maison });

  /** @param {string} id */
  function appliquerModele(id) {
    const v = valeursModele(id);
    if (!v) return;
    const garde = { debut: b.debut, source: b.source, coach: b.coach, texteCoach: b.texteCoach || String(v.texteCoach ?? '') };
    b = PL.brouillonDe(v, {
      ...garde,
      depart: 'modele',
      modele: id,
      nom: String(v.nom ?? ''),
      ...(MODELES_APP.some(m => m.id === id) ? { enParties: true, vides: false } : {}),
      ...gardeRemplir()
    });
  }
  const dePrecedent = () => {
    if (!precedent) return;
    const debut = Math.max(prochainLundi(), PL.finCycle(precedent));
    // ses jours et ses séances viennent avec sa source (un programme de coach reste le sien)
    b = PL.brouillonDe(precedent, { depart: 'precedent', debut, nom: '', ...gardeRemplir() });
  };

  const ici = () => dessiner();
  const reprendre = () => {
    if (!commence) return;
    b = PL.brouillonDe({}, structuredClone(commence.b));
    b.debut = minuitProche(b.debut);
    dispo = commence.dispo ? structuredClone(commence.dispo) : dispoDe(b);
    etat.etape = commence.etape;
    etat.vues = new Set(commence.vues);
    etat.aussiModele = Boolean(commence.aussiModele);
    etat.change = true;
    if (o.reprendreA !== undefined) etat.etape = o.reprendreA;
  };
  let prevu = false,
    quitte = false;
  /** Après le geste en cours : le brouillon part avec ce qu'on vient de changer. */
  const garder = () => {
    if (!gardable || prevu || !etat.change) return;
    prevu = true;
    queueMicrotask(() => {
      prevu = false;
      if (!quitte)
        void coffre.garderBrouillon(cleB, {
          v: 1,
          b,
          etape: etat.etape,
          vues: [...etat.vues],
          aussiModele: etat.aussiModele,
          dispo,
          date: Date.now()
        });
    });
  };
  const oublier = () => {
    quitte = true;
    return gardable ? coffre.garderBrouillon(cleB, null) : Promise.resolve();
  };
  const quitter = () => {
    if (!etat.change) {
      retour();
      return;
    }
    panneau(C.abandonner, fermer => [
      h('p', { style: 'margin:0;line-height:1.45' }, gardable ? C.quitterAide : C.abandonnerAide),
      gardable &&
        h(
          'button.btn.principal',
          {
            'data-nom': 'garder-brouillon',
            on: {
              click: () => {
                fermer();
                retour();
              }
            }
          },
          C.garderBrouillon
        ),
      h(
        'div.rangee',
        h('button.btn', { on: { click: fermer } }, C.continuer),
        h(
          'button.btn.danger',
          {
            'data-nom': 'jeter-brouillon',
            on: {
              click: async () => {
                fermer();
                await oublier();
                retour();
              }
            }
          },
          C.abandonnerOui
        )
      )
    ]);
  };
  const aller = (/** @type {number} */ n) => {
    etat.etape = Math.max(0, Math.min(6, n));
    ici();
  };
  const marquer = () => {
    etat.change = true;
    garder();
  };

  /** @type {Atelier} */
  const A = {
    racine,
    existant,
    remplir,
    precedent,
    get b() {
      return b;
    },
    get dispo() {
      return dispo;
    },
    etat,
    defaut,
    appliquerModele,
    dePrecedent,
    ici,
    garder,
    marquer,
    grille
  };
  const creer = async () => {
    // 1.5.1 (AU4) : une séance supprimée de ce cycle ne revient pas quand on le modifie
    const garde = existant ? (coffre.trouver(existant.id) ?? existant) : null,
      avant = garde && !lire(garde, 'aConstruire', false) && !Number(lire(garde, 'termine', 0)) ? PL.brouillonDe(garde) : null;
    // 1.6 : ce que l'app a proposé s'écrit dans le cycle, pour ne plus changer avec le niveau
    if (b.enParties && !b.vides)
      for (const { j, a } of lesSeances(A)) {
        const k = PL.cleGabarit(PL.TOUTES, j, a);
        if (!b.seances[k] && !parPhase(A, j, a)) b.seances[k] = defaut()(a, '', j);
        else if (b.seances[k]?.parties)
          for (const p of b.seances[k].parties ?? []) for (const l of p.lignes) l.n = etendre(l.n, b.semaines);
      }
    const champs = {
      nom: b.nom.trim(),
      source: b.source,
      coach: b.source === 'coach' ? b.coach : '',
      texteCoach: b.texteCoach.trim(),
      depart: b.depart,
      debut: b.debut,
      semaines: b.semaines,
      phases: b.phases,
      jours: b.jours,
      objectif: b.objectif.trim(),
      objectifs: b.objectifs,
      filRouge: b.filRouge.trim(),
      seances: b.seances,
      exceptions: b.exceptions,
      feux: b.feux,
      ...(Object.keys(b.moments ?? {}).length || (garde && lire(garde, 'moments', null)) ? { moments: b.moments } : {}),
      aConstruire: false,
      ...(b.enParties
        ? {
            enParties: true,
            theme: b.theme,
            roles: b.roles,
            ...(b.vides || (garde && lire(garde, 'vides', false)) ? { vides: b.vides } : {})
          }
        : {}),
      ...(b.absentes.length || (garde && /** @type {string[]} */ (lire(garde, 'absentes', [])).length) ? { absentes: b.absentes } : {}),
      ...(b.regle || (garde && lire(garde, 'regle', null)) ? { regle: b.regle } : {}),
      ...(b.tests.actif || (garde && lire(garde, 'tests', null)) ? { tests: b.tests } : {})
    };
    // 1.7.2 (AC11) : le cycle et ses séances ensemble, ou rien
    let gardees = 0;
    await ensemble(async () => {
      const c = existant ? await changer(existant, champs) : await ajouter('cycle', { ...champs, termine: 0 });
      const r = PL.planifier(b, existant ? prevuesDu(c) : [], mesSeances(), Date.now(), defaut(), avant);
      gardees = r.gardees.length;
      // 1.5.3 (R38) : un cycle terminé qu'on corrige ne reprend pas ses séances ; « Rouvrir le cycle » les fait revenir
      if (!Number(lire(c, 'termine', 0))) for (const v of r.creer) await ajouter('prevue', { ...v, cycle: c.id });
      for (const x of r.changer) await changer(coffre.trouver(x.el.id) ?? x.el, x.valeurs);
      if (r.retirer.length) await supprimer(r.retirer);
      if (etat.aussiModele) await ajouter('modele', PL.modeleDe(b));
    });
    await o.apres?.();
    await oublier();
    message(existant ? [C.modifie, gardees ? C.aPartMessage(gardees) : ''].filter(Boolean).join(' ') : C.cree);
    retour();
  };

  // 1.9 (PR19) : la grille semaine × jour, pour encoder vite un programme
  // un programme de coach commence sur une grille vide : l'habitude de l'athlète n'y est pas
  function grille() {
    if (b.source === 'coach' && !existant && !Object.keys(b.seances).length && !Object.keys(b.exceptions).length && !b.absentes.length) {
      b.jours = {};
      marquer();
    }
    const c = coffre.trouver(b.coach);
    ecrans.ecranGrille(racine, b, {
      marquer,
      retour: ici,
      creer,
      sous: b.source === 'coach' ? C.duCoach(c ? String(lire(c, 'nom', '')) : P.sansNomCoach) : b.nom
    });
  }
  const ETAPES = [
    () => etapeDepart(A),
    () => etapeObjectif(A),
    () => etapeJours(A),
    () => etapePhases(A),
    () => etapeSeances(A),
    () => etapeFeux(A),
    () => etapeRecap(A)
  ];
  function dessiner() {
    const coach = coffre.trouver(b.coach);
    const sous = b.source === 'coach' ? C.duCoach(coach ? String(lire(coach, 'nom', '')) : P.sansNomCoach) : '';
    const derniere = etat.etape === 6;
    afficher(
      racine,
      h(
        'section.ecran.assistant',
        { 'data-ecran': `assistant|${etat.etape}` },
        h(
          'header.entete.avec-barre',
          h('button.icone', { 'aria-label': T.retour, on: { click: quitter } }, '‹'),
          h('div.titres', h('h1', remplir ? C.titreRemplir : existant ? C.titreModifier : C.titre), sous && h('span.sous-titre', sous)),
          // 1.5.3 (R37) : les 7 étapes restent en haut, comme la barre des pages
          h(
            'nav.barre-pages.barre-etapes',
            { 'aria-label': C.titre },
            ...C.etapes.map((nom, i) =>
              h(
                'button.point-etape',
                {
                  class: [i === etat.etape ? 'actif' : '', etat.vues.has(i) && i !== etat.etape ? 'fait' : ''].filter(Boolean).join(' '),
                  'aria-current': i === etat.etape ? 'step' : undefined,
                  'aria-label': C.etapeN(i + 1, nom),
                  on: {
                    click: () => {
                      etat.vues.add(etat.etape);
                      aller(i);
                    }
                  }
                },
                h('b', etat.vues.has(i) && i !== etat.etape ? '✓' : String(i + 1)),
                h('span', nom)
              )
            )
          )
        ),
        h('div.contenu', h('h2.titre-etape', C.etapes[etat.etape]), ...ETAPES[etat.etape]()),
        h(
          'div.bas.rangee',
          derniere
            ? h('button.btn', { on: { click: () => aller(5) } }, C.precedent)
            : h('button.btn', { on: { click: () => aller(etat.etape + 1) } }, C.passer),
          derniere
            ? h('button.btn.principal', { on: { click: creer } }, existant ? C.enregistrer : C.creer)
            : h(
                'button.btn.principal',
                {
                  on: {
                    click: () => {
                      etat.vues.add(etat.etape);
                      aller(etat.etape + 1);
                    }
                  }
                },
                C.suivant
              )
        )
      )
    );
    garder();
  }
  if (commence && o.reprendre) reprendre();
  dessiner();
  if (commence && !o.reprendre)
    panneau(C.brouillonTitre, fermer => [
      h(
        'p',
        { style: 'margin:0;line-height:1.45' },
        C.brouillonAide(date(Number(commence.date), { weekday: 'long', day: 'numeric', month: 'long' }))
      ),
      h(
        'div.rangee',
        h(
          'button.btn',
          {
            'data-nom': 'recommencer',
            on: {
              click: () => {
                fermer();
                void coffre.garderBrouillon(cleB, null);
              }
            }
          },
          C.recommencer
        ),
        h(
          'button.btn.principal',
          {
            'data-nom': 'reprendre',
            on: {
              click: () => {
                fermer();
                reprendre();
                ici();
              }
            }
          },
          C.reprendre
        )
      )
    ]);
}

/**
 * L'atelier d'un cycle en construction : le brouillon, où on en est, et ce que chaque étape peut faire.
 * @typedef {{
 *   racine: HTMLElement,
 *   existant: import('../../noyau/modele.js').Element | undefined,
 *   remplir: boolean,
 *   precedent: import('../../noyau/modele.js').Element | undefined,
 *   b: Brouillon,
 *   dispo: import('./semaine.js').Dispo,
 *   etat: { etape: number; vues: Set<number>; pinceau: string; semaine: number; aussiModele: boolean; change: boolean; },
 *   defaut: () => (act: string, phase: string, jour: number) => import('../../noyau/plan.js').Gabarit,
 *   appliquerModele: (id: string) => void,
 *   dePrecedent: () => void,
 *   ici: () => void,
 *   garder: () => void,
 *   marquer: () => void,
 *   grille: () => void,
 * }} Atelier
 */
