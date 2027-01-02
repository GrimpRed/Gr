// La fiche d'un cycle : dates, phases, feux verts, séances, et ce qu'on peut en faire.

import { ressentiDe, RESSENTIS } from '../../noyau/coachs.js';
import { date, JOUR, jourMois } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import * as PL from '../../noyau/plan.js';
import { decisionsDe } from '../../noyau/recos.js';
import { supprimer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { bandePhases, C, couleurAct, nomCycle, nomPhase, P, rondSource, sourceDe } from '../commun/activite.js';
import { afficher, h, message, panneau, picto } from '../commun/dom.js';
import { mesSeances, nomAct, prevuesDu } from '../commun/mesdonnees.js';
import { ICO, septJours } from '../commun/tuiles.js';
import { panneauDecaler } from '../plan/decaler.js';
import { ecrans } from '../registre.js';
import { ecrireBilanCycle } from './bilancycle.js';
import { JOURS3 } from './jours.js';
import { etatsFeux, texteFeu } from './feux.js';
import { rouvrir } from './fincycle.js';
import { enregistrerModele, partagerProgramme } from './modeles.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('../../noyau/plan.js').Feu} Feu */

/**
 * Fiche du cycle (P7) : une section par étape, ✎ rouvre l'étape ; modèle, partage, terminer, supprimer.
 * @param {HTMLElement} racine @param {string} id @param {() => void} retour
 */
export function ficheCycle(racine, id, retour) {
  const c = coffre.trouver(id);
  if (!c || lire(c, 'supprime', false)) {
    retour();
    return;
  }
  const ici = () => ficheCycle(racine, id, retour);
  const b = PL.brouillonDe(c);
  b.feux = /** @type {Feu[]} */ (lire(c, 'feux', []));
  const seances = mesSeances();
  const ps = prevuesDu(c);
  const e = PL.etatCycle(c, ps, seances);
  const genre = PL.genreCycle(c);
  const src = sourceDe(c);
  const { verts, etats } = etatsFeux(c);
  const fin = PL.finCycle(c);
  const modifier = (/** @type {number} */ n) => ecrans.assistant(racine, ici, { cycle: c, etape: n });
  const section = (/** @type {number} */ n, /** @type {...(Node|string|false|null|undefined)} */ ...corps) =>
    h(
      'section.carte.section-fiche',
      h(
        'div.ligne-titre-carte',
        h('b', C.etapes[n]),
        h(
          'button.btn.petit-btn.crayon-fiche',
          { 'aria-label': `${T.prevue.modifierTitre.split(' ')[0]} : ${C.etapes[n]}`, on: { click: () => modifier(n) } },
          picto(ICO.crayon, { taille: 16 })
        )
      ),
      ...corps
    );
  // 1.17 (N43) : dans l'ordre du cycle, avec leurs semaines : « Base S1-S2 · Construction S3-S4 »
  const suite = b.phases
    .reduce((l, p, i) => {
      const d = l[l.length - 1];
      if (d && d.p === p) d.a = i + 1;
      else l.push({ p, de: i + 1, a: i + 1 });
      return l;
    }, /** @type {Array<{p: string, de: number, a: number}>} */ ([]))
    .map(x => `${nomPhase(x.p)} S${x.de}${x.a > x.de ? `-S${x.a}` : ''}`)
    .join(' · ');
  const jours = JOURS3.map((n, j) =>
    (b.jours[String(j)] ?? []).length ? `${n} ${(b.jours[String(j)] ?? []).map(a => nomAct(a).toLowerCase()).join(', ')}` : ''
  )
    .filter(Boolean)
    .join(' · ');
  const acts = Array.from({ length: 7 }, (_, j) => (b.jours[String(j)] ?? [])[0] ?? '');
  const texte = h(
    'p',
    { style: 'margin:0;font-size:calc(15px*var(--t));line-height:1.45;white-space:pre-line', hidden: true },
    b.texteCoach
  );
  const supprimerCycle = () =>
    panneau(C.supprimer, fermer => [
      h('p', { style: 'margin:0;line-height:1.45' }, C.supprimerAide),
      h(
        'div.rangee',
        h('button.btn', { on: { click: fermer } }, C.annuler),
        h(
          'button.btn.danger',
          {
            on: {
              click: async () => {
                const aRetirer = prevuesDu(c).filter(p => !['faite', 'en-cours'].includes(PL.statut(p, mesSeances())));
                const r = await supprimer([c, ...aRetirer]);
                fermer();
                retour();
                message(C.supprime, {
                  annuler: async () => {
                    await r();
                    retour();
                  }
                });
              }
            }
          },
          C.supprimerOui
        )
      )
    ]);
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-ecran': `cycle:${id}` },
      h(
        'header.entete',
        h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'),
        h('div.titres', h('h1', C.fiche), h('span.sous-titre', `${nomCycle(c)} · ${src.long}`))
      ),
      h(
        'div.contenu',
        section(
          0,
          h(
            'span.ligne-source',
            rondSource(c),
            h(
              'span',
              { style: 'font-size:calc(15px*var(--t))' },
              [
                src.long,
                P.du(jourMois(b.debut), date(fin - JOUR, { day: 'numeric', month: 'short', year: 'numeric' })),
                P.nSemaines(b.semaines)
              ].join(' · ')
            )
          ),
          b.texteCoach &&
            h(
              'button.ligne-rappels',
              {
                on: {
                  click: (/** @type {Event} */ ev) => {
                    texte.hidden = !texte.hidden;
                    /** @type {HTMLElement} */ (ev.currentTarget).querySelector('.fleche')?.replaceChildren(texte.hidden ? '›' : '▾');
                  }
                }
              },
              h('b', { style: 'flex:1' }, C.sonTexte),
              h('span.fleche', { 'aria-hidden': 'true' }, '›')
            ),
          texte
        ),
        lire(c, 'aConstruire', false) &&
          h(
            'section.carte.rappel-construire',
            { 'data-nom': 'a-construire' },
            h('h2', C.aConstruire),
            h('span.petit', C.aConstruireAide),
            h('button.btn.principal', { 'data-nom': 'remplir', on: { click: () => modifier(0) } }, C.remplir)
          ),
        section(
          1,
          ...b.objectifs
            .map(i => coffre.trouver(i))
            .filter(x => x && !lire(x, 'supprime', false))
            .map(x => h('span.ligne-sert', h('span.losange', '◎'), String(lire(/** @type {Element} */ (x), 'titre', '')))),
          h('span', { style: 'font-size:calc(15px*var(--t))' }, b.objectif || (b.objectifs.length ? '' : C.aucunObjectif)),
          h('span.petit', b.filRouge ? `${C.filRouge} : ${b.filRouge}` : C.aucunFil)
        ),
        .../** @type {Array<{date: number, semaines: number, depuis: number}>} */ (lire(c, 'decalages', [])).map(d =>
          h('span.petit', { 'data-nom': 'decalage' }, T.decaler.trace(d.semaines, jourMois(d.depuis)))
        ),
        section(2, septJours(acts.map(couleurAct)), h('span.petit', C.joursLigne(jours))),
        section(3, bandePhases(b.phases, genre === 'encours' ? e.semaine : -1), h('span.petit', suite)),
        section(4, h('span', { style: 'font-size:calc(15px*var(--t))' }, C.seancesLigne(PL.parSemaine(b), e.total, e.faites))),
        section(
          5,
          ...(b.feux.length
            ? b.feux.map((f, i) =>
                h(
                  'span.ligne-sert',
                  h(
                    'span.feu.petit-feu',
                    { class: etats[i].atteint ? 'vert' : '', role: 'img', 'aria-label': etats[i].atteint ? C.feuVert : C.feuPasVert },
                    etats[i].atteint ? '✓' : ''
                  ),
                  h('span.lib', texteFeu(f))
                )
              )
            : [h('span', { style: 'font-size:calc(15px*var(--t))' }, C.feuxLigne(0, 0))])
        ),
        (genre === 'passe' || lire(c, 'bilan', '') || decisionsDe(c).length > 0) &&
          h(
            'section.carte.section-fiche',
            { 'data-nom': 'bilan-cycle' },
            h(
              'div.ligne-titre-carte',
              h('b', C.bilanCycle),
              h(
                'button.btn.petit-btn.crayon-fiche',
                { 'aria-label': C.ecrireBilan, on: { click: () => ecrireBilanCycle(c, ici) } },
                picto(ICO.crayon, { taille: 16 })
              )
            ),
            h('span', { style: 'font-size:calc(15px*var(--t));white-space:pre-line' }, String(lire(c, 'bilan', '')) || C.bilanVide),
            ...decisionsDe(c).map(d =>
              h(
                'span.petit',
                { 'data-nom': 'decision' },
                `${T.recos.fin.decision} (${jourMois(d.date)}) : ${T.recos.fin.enSemaines(T.recos.fin.choix[d.choix][0].toLowerCase(), d.semaines)}${d.raison ? ` · ${d.raison}` : ''}`
              )
            ),
            h('span.petit', C.bilanResume(e.faites, e.total, verts, b.feux.length)),
            src.coach &&
              ressentiDe(c) &&
              h(
                'span.petit',
                { 'data-nom': 'ressenti-cycle' },
                `${T.coachs.ressenti} : ${RESSENTIS.map(k => `${T.coachs.points[k][0].toLowerCase()} ${ressentiDe(c)?.[k] || '—'}`).join(' · ')}`
              )
          ),
        h(
          'section.carte',
          { style: 'gap:6px' },
          h('h2', C.gerer),
          h(
            'button.ligne',
            { on: { click: () => enregistrerModele(b, ici) } },
            picto(ICO.livres, { taille: 20 }),
            h('span.lib', C.commeModele),
            h('span.fleche', { 'aria-hidden': 'true' }, '›')
          ),
          h(
            'button.ligne',
            { on: { click: () => partagerProgramme(b) } },
            picto(ICO.sauve, { taille: 20 }),
            h('span.lib', C.partager, h('span.petit', C.partagerAide)),
            h('span.fleche', { 'aria-hidden': 'true' }, '›')
          ),
          PL.rouvrirCycle(c, []) &&
            h(
              'button.ligne',
              {
                'data-nom': 'rouvrir-cycle',
                on: {
                  click: async () => {
                    const n = await rouvrir(id);
                    ici();
                    message(C.rouvert(n));
                  }
                }
              },
              picto('M5 12a7 7 0 1 0 2.2-5.1M7 3v4h4', { taille: 20 }),
              h('span.lib', C.rouvrir, h('span.petit', C.rouvrirAide(jourMois(Number(lire(c, 'termine', 0)))))),
              h('span.fleche', { 'aria-hidden': 'true' }, '›')
            ),
          genre !== 'passe' &&
            h(
              'button.ligne',
              { 'data-nom': 'decaler-cycle', on: { click: () => panneauDecaler(id, ici) } },
              picto('M4 12h13M12 6l6 6-6 6', { taille: 20 }),
              h('span.lib', T.decaler.titre, h('span.petit', T.decaler.sous)),
              h('span.fleche', { 'aria-hidden': 'true' }, '›')
            ),
          genre !== 'passe' &&
            h(
              'button.ligne',
              { 'data-nom': 'fin-cycle', on: { click: () => ecrans.ecranFinCycle(racine, id, ici) } },
              picto('M6 6h12v12H6z', { taille: 20 }),
              h('span.lib', C.terminer, h('span.petit', C.terminerAide)),
              h('span.fleche', { 'aria-hidden': 'true' }, '›')
            ),
          h('button.ligne', { on: { click: supprimerCycle } }, h('span.lib', { style: 'color:var(--echec-texte)' }, C.supprimer))
        )
      )
    )
  );
}
