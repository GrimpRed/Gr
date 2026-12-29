// Ce que l'app propose pour une séance : d'après les cotes tenues, le thème et les fiches. Les règles sont dans
// noyau/programme.js.

import { seul } from '../../noyau/memejour.js';
import { niveauConsolide } from '../../noyau/calculs.js';
import { minuit } from '../../noyau/dates.js';
import { ficheAdaptee, rangGrimpeur } from '../../noyau/entrainement.js';
import { gabaritParDefaut } from '../../noyau/modeles.js';
import { rolesDe, seanceProposee } from '../../noyau/programme.js';
import { regleDe } from '../../noyau/stats.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { mesExercices, mesReussites, monProfil } from '../commun/mesdonnees.js';
import { testsDuJour } from '../data/journeetests.js';

/** @typedef {import('../../noyau/plan.js').Gabarit} Gabarit */
/** @typedef {import('../../noyau/plan.js').Brouillon} Brouillon */

// ---- Ce que l'app propose ----
/** Les cotes tenues en salle, gardées tant que rien ne change. @returns {{bloc: string|null, voie: string|null}} */
export function mesNiveaux() {
  const jour = minuit(Date.now()); // 1.9.1 : la règle glisse chaque jour
  if (gardeN.rev !== coffre.revision() || gardeN.jour !== jour) {
    const ps = mesReussites(),
      n = (/** @type {'bloc'|'voie'} */ d) => niveauConsolide(d, ps, coffre.trouver, Date.now(), 'salle', regleDe(monProfil(), d));
    gardeN = { rev: coffre.revision(), jour, v: { bloc: n('bloc'), voie: n('voie') } };
  }
  return gardeN.v;
}

let gardeN = { rev: -1, jour: 0, v: /** @type {{bloc: string|null, voie: string|null}} */ ({ bloc: null, voie: null }) };

/** La dose d'une fiche (la sienne si elle est changée). @param {string} nom */
export const doseDe = nom => mesExercices().find(f => f.nom === nom)?.dose ?? '';

/** Le nom d'une journée tests et ses tests, en étapes. @returns {Gabarit} */
export const gabaritTests = () => ({
  titre: T.tests.titre,
  consigne: '',
  etapes: testsDuJour().map(t => (t === 'auto' ? T.tests.auto : t)),
  planB: '',
  duree: 0
});

/**
 * La séance proposée quand rien n'est écrit : en parties pour un cycle de la 1.6 ; en texte, par phase, pour un cycle d'avant
 * (il ne change pas tout seul). @param {Brouillon} b @param {{minutes?: number, maison?: string[]}} [o]
 * @returns {(act: string, phase: string, jour: number) => Gabarit}
 */
export function defautDe(b, o = {}) {
  if (!b.enParties) return (act, phase) => (act === 'tests' ? gabaritTests() : gabaritParDefaut(seul(act), phase));
  // 1.9 (PR12) : « l'app propose les séances » éteint, ou le programme d'un coach : rien n'est inventé
  if (b.vides) return act => (act === 'tests' ? gabaritTests() : { titre: '', etapes: [] });
  const roles = rolesDe(b.jours, b.roles),
    rg = rangGrimpeur(mesNiveaux()),
    adapte = (/** @type {string} */ n) => ficheAdaptee(mesExercices().find(f => f.nom === n)?.niveau ?? 3, rg);
  return (act, _phase, jour) =>
    act === 'tests'
      ? gabaritTests()
      : seanceProposee(seul(act), roles[`${jour}|${act}`] ?? 'volume', {
          phases: b.phases,
          niveaux: mesNiveaux(),
          theme: /** @type {any} */ (b.theme),
          dose: doseDe,
          adapte,
          ...o
        });
}
