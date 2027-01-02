// La fin d'un cycle (Gᴿ 1.5, Q426.2, toile page 29, Rec5) : ce qui s'est passé, une proposition s'il y en a une, et le
// choix de l'athlète (continuer, prolonger, terminer, pause), daté et gardé dans le cycle. Rien n'est coché d'avance.

import { date, dateCourte, lundi, plusJours } from '../../noyau/dates.js';
import { COMMUNE } from '../../noyau/echelles.js';
import { lire } from '../../noyau/modele.js';
import * as PL from '../../noyau/plan.js';
import * as R from '../../noyau/recos.js';
import * as N from '../../noyau/stats.js';
import { suites, suitesEnCours } from '../../noyau/surveiller.js';
import { ajouter, changer, ensemble, supprimer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { nomCycle, pastilleMot, sourceDe } from '../commun/activite.js';
import { afficher, h, message, panneau } from '../commun/dom.js';
import { affiche, mesCycles, mesDouleurs, mesSeances, prevuesDu, signaux } from '../commun/mesdonnees.js';
import { analyse } from '../data/analyse.js';
import { ecrans } from '../registre.js';
import { ecrireBilanCycle } from './bilancycle.js';
import { etatsFeux } from './feux.js';
import { defautDe } from './gabarits.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */

const F = T.recos.fin;

/** Les feux d'un cycle, verts ou non. @param {Element} c */
const feuxDe = c => etatsFeux(c).etats.map(e => e.atteint);

/** 1.6 : la règle du cycle (obligatoires, et assez de facultatifs) ; sans règle, tous les feux. */
const tousVerts = (/** @type {Element} */ c) => etatsFeux(c).tenue;

/** Les cycles dont la suite attend un choix. */
export const finsADecider = () =>
  mesCycles()
    .map(c => ({ c, verts: tousVerts(c) }))
    .filter(x => R.finADecider(x.c, x.verts));

/**
 * 1.5.3 (R38) : rouvre un cycle terminé trop tôt ; ses séances reviennent.
 * @param {string} id
 * @returns {Promise<number>} combien reviennent, -1 si ce n'est pas possible
 */
export async function rouvrir(id) {
  const c = coffre.trouver(id),
    r = c && PL.rouvrirCycle(c, coffre.tous());
  if (!c || !r) return -1;
  await ensemble(async () => {
    await changer(c, r.valeurs);
    for (const p of r.reviennent) await changer(p, { supprime: false });
  });
  return r.reviennent.length;
}

/** Le jour, écrit. @param {number} t */
const jour = t => date(t, { day: 'numeric', month: 'long' });

/**
 * @param {HTMLElement} racine
 * @param {string} id
 * @param {() => void} retour
 * @param {{choix?: import('../../noyau/recos.js').ChoixFin, semaines: number, raison: string}} [etat] ce qui est déjà choisi, quand on
 * revient du bilan
 */
export function ecranFinCycle(racine, id, retour, etat = { semaines: 1, raison: '' }) {
  const c = coffre.trouver(id);
  if (!c || lire(c, 'supprime', false)) {
    retour();
    return;
  }
  const src = sourceDe(c),
    debut = Number(lire(c, 'debut', 0)),
    fin = PL.finCycle(c),
    t = Date.now(),
    a = Math.min(t, fin);
  const e = PL.etatCycle(c, prevuesDu(c), mesSeances()),
    due = e.dues,
    feux = feuxDe(c),
    manque = feux.filter(f => !f).length;
  const l = signaux(),
    fatigue = l.some(s => s.sujet === 'etat' && s.niveau === 'important'),
    douleur = l.some(s => s.sujet === 'douleur' && s.niveau === 'important');
  const prop = affiche('recos')
    ? R.propositionFin({
        feux: tousVerts(c) ? feux.map(() => true) : feux,
        faites: e.faites,
        dues: due,
        fatigue,
        douleur,
        forme: !l.some(s => s.sujet === 'etat') && !douleur
      })
    : null;
  const x = analyse(),
    eps = suites(mesDouleurs()).filter(s => s.notes.some(n => Number(lire(n, 'heure', 0)) >= debut && Number(lire(n, 'heure', 0)) < fin)),
    cours = new Set(suitesEnCours(mesDouleurs()).map(s => s.notes[0].id));
  const ligne = (/** @type {string} */ lib, /** @type {string} */ v, /** @type {any} */ mot) =>
    h('div.ligne-fait', h('b', lib), h('span', v), mot);
  const niveaux = /** @type {const} */ (['bloc', 'voie']).map(d => {
    const k = x.chrono(d, 'salle'),
      avant = N.connuA(k, debut),
      apres = N.connuA(k, a);
    return apres < 0
      ? null
      : ligne(
          F.niveau[d],
          avant >= 0 && avant !== apres ? `${COMMUNE[d][avant]} → ${COMMUNE[d][apres]}` : COMMUNE[d][apres],
          pastilleMot(avant >= 0 && apres > avant ? 'hausse' : avant >= 0 && apres < avant ? 'baisse' : 'stable')
        );
  });
  const ici = () => ecranFinCycle(racine, id, retour, etat);
  const raison = /** @type {HTMLInputElement} */ (
    h('input.texte', {
      type: 'text',
      maxlength: 200,
      value: etat.raison,
      on: {
        input: (/** @type {Event} */ ev) => {
          etat.raison = /** @type {HTMLInputElement} */ (ev.target).value;
        }
      }
    })
  );
  const err = h('p.erreur', { role: 'alert' }),
    avecDuree = etat.choix === 'prolonger' || etat.choix === 'pause';
  // un cycle fini depuis quelques jours se prolonge à partir de cette semaine
  const semainesApres =
    Math.max(e.semaines, PL.genreCycle(c) === 'passe' ? Math.round((lundi(t) - debut) / (7 * 86_400_000)) : 0) + etat.semaines;
  const chevauche =
    etat.choix === 'prolonger'
      ? mesCycles().filter(
          y =>
            y.id !== id &&
            PL.genreCycle(y) !== 'passe' &&
            Number(lire(y, 'debut', 0)) < plusJours(debut, 7 * semainesApres) &&
            PL.finCycle(y) > fin
        )
      : [];
  /** Arrêter là : le cycle est daté, et ce qui restait prévu part du plan. */
  const arreter = async () => {
    await ensemble(async () => {
      await changer(c, { termine: Date.now() });
      const reste = PL.quiPartent(prevuesDu(c), mesSeances());
      if (reste.length) await supprimer(reste);
    });
  };
  const arrete = () =>
    etat.choix === 'terminer' || etat.choix === 'pause' || (etat.choix === 'continuer' && Date.now() < plusJours(fin, -7));
  // 1.5.3 (R38) : dire combien de séances partent, et lesquelles, avant qu'elles partent
  const demander = () => {
    if (!etat.choix) {
      err.textContent = F.choisir;
      return;
    }
    const reste = arrete() ? PL.quiPartent(prevuesDu(c), mesSeances()) : [];
    if (!reste.length) {
      void enregistrer();
      return;
    }
    const jours = reste.map(p => dateCourte(Number(lire(p, 'jour', 0))));
    panneau(F.confirmer, fermer => [
      h(
        'p',
        { style: 'margin:0;line-height:1.45' },
        h('b', F.partent(reste.length)),
        ` ${jours.length > 6 ? F.etAutres(jours.slice(0, 5).join(', '), jours.length - 5) : jours.join(', ')}.`
      ),
      h('span.petit', F.rouvrirAide),
      h(
        'div.rangee',
        h('button.btn', { on: { click: fermer } }, T.cycle.annuler),
        h(
          'button.btn.principal',
          {
            'data-nom': 'confirmer-fin',
            on: {
              click: () => {
                fermer();
                void enregistrer();
              }
            }
          },
          F.choix[/** @type {'terminer'} */ (etat.choix)][0]
        )
      )
    ]);
  };
  const annuler = async () => {
    await rouvrir(id);
    retour();
  };
  const enregistrer = async () => {
    const k = etat.choix;
    if (!k) return;
    /** @type {import('../../noyau/recos.js').Decision} */
    const d = { choix: k, semaines: avecDuree ? etat.semaines : 0, raison: etat.raison.trim(), date: Date.now() };
    const decider = () => changer(c, { decisions: [...R.decisionsDe(c), d] });
    if (k === 'prolonger') {
      await ensemble(async () => {
        await decider();
        const phases = R.phasesProlongees(e.phases, semainesApres - e.semaines),
          n = await changer(coffre.trouver(id) ?? c, { semaines: semainesApres, phases, termine: 0 });
        // AU4
        const r = PL.planifier(
          PL.brouillonDe(n),
          prevuesDu(n),
          mesSeances(),
          Date.now(),
          defautDe(PL.brouillonDe(n)),
          Number(lire(c, 'termine', 0)) ? null : PL.brouillonDe(c)
        );
        for (const v of r.creer) await ajouter('prevue', { ...v, cycle: id });
      });
      message(F.prolonge(jour(plusJours(debut, 7 * semainesApres - 1))));
      retour();
      return;
    }
    const arret = () =>
      ensemble(async () => {
        await decider();
        await arreter();
      });
    if (k === 'pause') {
      await arret();
      retour();
      message(F.pauseOk(jour(plusJours(d.date, 7 * d.semaines))), { annuler });
      return;
    }
    if (k === 'terminer') {
      await arret();
      retour();
      message(F.termine, { annuler });
      return;
    }
    // continuer : la dernière semaine va au bout ; avant, le cycle s'arrête aujourd'hui
    if (Date.now() < plusJours(fin, -7)) await arret();
    else await decider();
    const suivant = mesCycles().find(y => y.id !== id && PL.genreCycle(y) !== 'passe' && Number(lire(y, 'debut', 0)) >= debut);
    message(F.continuer);
    if (!suivant) ecrans.assistant(racine, retour);
    else if (lire(suivant, 'aConstruire', false)) ecrans.assistant(racine, retour, { cycle: suivant, etape: 0 });
    else ecrans.ficheCycle(racine, suivant.id, retour);
  };
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-ecran': `fin-cycle:${id}` },
      h(
        'header.entete',
        h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'),
        h(
          'div.titres',
          h('h1', F.titre),
          h('span.sous-titre', [nomCycle(c), T.plan.nSemaines(e.semaines), src.coach ? src.court : ''].filter(Boolean).join(' · '))
        )
      ),
      h(
        'div.contenu',
        h(
          'section.carte',
          { 'data-nom': 'faits', style: 'gap:2px' },
          h('h2', F.passe),
          ligne(F.faites, F.sur(e.faites, due), due >= 3 ? pastilleMot(e.faites / due >= 2 / 3 ? 'suivi' : 'partiel') : null),
          feux.length > 0 &&
            ligne(
              F.feux,
              F.sur(feux.length - manque, feux.length),
              h(
                'span.mot',
                { class: manque && !tousVerts(c) ? '' : 'hausse' },
                manque && tousVerts(c) ? T.programme.regleTenue : F.manque(manque)
              )
            ),
          ...niveaux,
          ligne(F.douleurs, eps.length ? F.douleursN(eps.length, eps.filter(s => cours.has(s.notes[0].id)).length) : F.aucune, null)
        ),
        douleur && h('div.rappel', { style: 'padding:10px 12px' }, h('span', F.douleur)),
        prop &&
          h(
            'section.carte.bloc-prop',
            { 'data-nom': 'proposition' },
            h('span.mot.prop', { style: 'align-self:flex-start' }, T.recos.propositionMot),
            h('b', F.propositions[prop.choix]),
            h('span.petit', prop.raison === 'verts' && manque ? F.raisons.regle : F.raisons[prop.raison])
          ),
        h(
          'section.carte',
          { style: 'gap:8px' },
          h('h2', F.maintenant),
          h(
            'div.choix-fin',
            { role: 'group', 'aria-label': F.maintenant },
            ...R.CHOIX_FIN.map(k =>
              h(
                'button.boite.boite-fin',
                {
                  'aria-pressed': String(etat.choix === k),
                  'data-choix': k,
                  on: {
                    click: () => {
                      etat.choix = k;
                      ici();
                    }
                  }
                },
                h('b', `${etat.choix === k ? '✓ ' : ''}${F.choix[k][0]}`),
                h('span.petit', F.choix[k][1])
              )
            )
          ),
          avecDuree &&
            h(
              'div.segments',
              { role: 'group', 'aria-label': F.combien },
              ...[1, 2].map(n =>
                h(
                  'button',
                  {
                    'aria-pressed': String(etat.semaines === n),
                    on: {
                      click: () => {
                        etat.semaines = n;
                        ici();
                      }
                    }
                  },
                  F.semaines(n)
                )
              )
            ),
          (etat.choix === 'terminer' || etat.choix === 'pause' || (etat.choix === 'continuer' && t < plusJours(fin, -7))) &&
            h('span.petit', F.arret),
          ...chevauche.map(y => h('span.petit', F.chevauche(nomCycle(y)))),
          h('label.champ', F.pourquoi, raison)
        ),
        h(
          'div.lignes',
          src.coach &&
            h(
              'button.ligne',
              { 'data-nom': 'fin-ressenti', on: { click: () => ecrireBilanCycle(c, ici, 'ressenti') } },
              h('span.lib', F.avec(src.nom), h('span.petit', F.avecAide)),
              h('span.fleche', { 'aria-hidden': 'true' }, '›')
            ),
          h(
            'button.ligne',
            { 'data-nom': 'fin-bilan', on: { click: () => ecrireBilanCycle(c, ici, 'bilan') } },
            h('span.lib', F.bilan, h('span.petit', F.bilanAide)),
            h('span.fleche', { 'aria-hidden': 'true' }, '›')
          )
        )
      ),
      h(
        'div.bas',
        err,
        h(
          'div.rangee',
          h('button.btn', { on: { click: retour } }, F.plusTard),
          h('button.btn.principal', { 'data-nom': 'enregistrer-fin', on: { click: demander } }, T.enregistrer)
        )
      )
    )
  );
}
