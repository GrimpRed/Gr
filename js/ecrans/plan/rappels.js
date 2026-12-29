// « n à régler » : ce qui attend une action.

import { douleursARedemander } from '../../noyau/calculs.js';
import { aConfirmer } from '../../noyau/cap.js';
import { date, JOUR, plusJours } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import * as PL from '../../noyau/plan.js';
import { monCarnet } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { contexte as contexteCap } from '../cap/capcommun.js';
import { nomCycle, P } from '../commun/activite.js';
import { mesCycles, mesObjectifs, mesSeances, nomAct, signaux } from '../commun/mesdonnees.js';
import { panneauEncoreMal } from '../corps/encoremal.js';
import { phraseSignal, titreSignal } from '../corps/signal.js';
import { nomPrecis } from '../corps/zones.js';
import { finsADecider } from '../cycle/fincycle.js';
import { panneauAbimes } from '../depart/panne.js';
import { ouvrirUnFichier } from '../outils/ouvrirfichier.js';
import { etat as etatSauv, rappelDu, sauvegarder } from '../outils/sauvegarde.js';
import { ecrans } from '../registre.js';
import { phrases as phrasesReco, propositions } from './recoscommun.js';

/** @typedef {import('./etatplan.js').Nav} Nav */

/**
 * Ce qui attend une réponse (règle « les rappels ne s'empilent pas ») : une ligne « n à régler ».
 * 0.2 : les alertes du plan (sur l'ensemble des plans, Q251) s'y ajoutent, jamais bloquantes.
 * @param {HTMLElement} racine @param {Nav} nav
 * @returns {Array<{titre: string, court?: string, sous?: string, f: () => void}>}
 */
export function rappels(racine, nav) {
  /** @type {Array<{titre: string, court?: string, sous?: string, f: () => void}>} */
  const r = [];
  // 1.7.2 (AC9)
  const abimes = coffre.illisibles();
  if (abimes)
    r.push({
      titre: T.abimes.titre(abimes),
      sous: T.abimes.sous,
      f: () => panneauAbimes(abimes, () => ouvrirUnFichier(racine, nav.revenir))
    });
  const importants = signaux().filter(x => x.niveau === 'important');
  const demandees = douleursARedemander(coffre.liste('douleur').filter(x => x.carnet === monCarnet()));
  for (const d of demandees) {
    const zone = nomPrecis(String(lire(d, 'zone', 'autre')), String(lire(d, 'detail', '')));
    r.push({
      titre: T.jour.encoreMal(zone.toLowerCase()),
      sous: ((/** @type {import('../../noyau/surveiller.js').Signal|undefined} */ s) =>
        s ? phraseSignal(s) : P.noteeLe(date(Number(lire(d, 'heure', 0)), { weekday: 'long' }), Number(lire(d, 'intensite', 0))))(
        importants.find(x => x.douleur?.id === d.id)
      ),
      f: () => panneauEncoreMal(d.id, nav.revenir)
    });
  }
  // 1.1 (Q269) : ce qui est « important » dans À surveiller a une ligne ici
  // 1.5 (Q427) : les douleurs importantes, puis une seule ligne pour la fatigue ou la charge, qui mène à la proposition dans Profil › Corps
  // 1.5.1 (AU15) : une seule ligne par douleur
  for (const s of importants.filter(x => x.sujet === 'douleur' && !demandees.some(d => d.id === x.douleur?.id)))
    r.push({ titre: phraseSignal(s), court: titreSignal(s), sous: T.surveiller.titre, f: () => ecrans.ecranSante(racine, nav.revenir) });
  const autre = importants.find(x => x.sujet !== 'douleur');
  if (autre) {
    const p = propositions().l.find(x => x.code === 'alleger');
    r.push({
      titre: phraseSignal(autre, !p),
      court: titreSignal(autre),
      sous: p ? phrasesReco(p).titre : T.surveiller.titre,
      f: nav.corps
    });
  }
  // 1.5 (Q426.2) : un cycle qui finit attend un choix
  for (const { c, verts } of finsADecider())
    r.push({
      titre: T.recos.fin.rappel(nomCycle(c)),
      court: T.recos.fin.titre,
      sous: verts && Date.now() < plusJours(PL.finCycle(c), -7) ? T.recos.fin.rappelVerts : T.recos.fin.rappelAide,
      f: () => ecrans.ecranFinCycle(racine, c.id, nav.revenir)
    });
  const aCompleter = mesSeances()
    .filter(s => lire(s, 'fin', 0) && !lire(s, 'bilanFait', false) && Number(lire(s, 'fin', 0)) > Date.now() - 14 * JOUR)
    .sort((a, b) => Number(lire(b, 'debut', 0)) - Number(lire(a, 'debut', 0)));
  for (const s of aCompleter)
    r.push({
      titre: P.bilanACompleter(nomAct(String(lire(s, 'activite', 'bloc'))), date(Number(lire(s, 'debut', 0)), { weekday: 'long' })),
      sous: lire(s, 'finAuto', false) ? (lire(s, 'falaise', false) ? P.arreteeFalaise : P.arreteeSeule) : undefined,
      f: () => nav.bilan(s.id)
    });
  // 1.9 (PR4) : les conseils sur la semaine ne sont plus « à régler » ; ils ont leur ligne (conseils.js)
  // 0.3 : un cycle posé par « Construire la saison » qui commence dans moins de 2 semaines (ou déjà commencé)
  for (const c of mesCycles()) {
    if (!lire(c, 'aConstruire', false) || PL.genreCycle(c) === 'passe' || Number(lire(c, 'debut', 0)) > Date.now() + 14 * JOUR) continue;
    r.push({
      titre: P.aConstruire(nomCycle(c)),
      sous: P.aConstruireAide(date(Number(lire(c, 'debut', 0)), { weekday: 'long', day: 'numeric', month: 'short' })),
      f: () => ecrans.assistant(racine, nav.revenir, { cycle: c, etape: 0 })
    });
  }
  // 1.0 (Q307) : un objectif dont tous les critères sont remplis attend la confirmation de l'athlète
  for (const o of aConfirmer(mesObjectifs(), contexteCap()))
    r.push({
      titre: P.objectifAConfirmer(String(lire(o, 'titre', ''))),
      sous: P.objectifAConfirmerAide,
      f: () => ecrans.ficheObjectif(racine, o.id, nav.revenir)
    });
  if (!etatSauv.cle)
    r.push({
      titre: T.secours.aCreer,
      sous: T.secours.aCreerAide,
      f: () =>
        ecrans.creerCle(racine, {
          retour: nav.revenir,
          fini: () => {
            etatSauv.cle = true;
            nav.revenir();
          }
        })
    });
  else if (rappelDu())
    r.push({
      titre: T.sauvegarde.rappel,
      sous: etatSauv.derniere ? T.sauvegarde.ilYa(Math.floor((Date.now() - etatSauv.derniere) / JOUR)) : T.sauvegarde.jamais,
      f: () => sauvegarder(racine, nav.revenir)
    });
  return r;
}
