// Ajouter une séance déjà faite.

import { prevuesDuJour, questionPrevue } from '../seance/rattacher.js';
import { reprendrePrevue } from '../../noyau/plan.js';
import { iso, JOUR } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import { ajouter } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { choixActivite } from '../commun/activite.js';
import { afficher, h } from '../commun/dom.js';
import { exemples } from '../commun/exemples.js';
import { activitesProposees } from '../commun/mesdonnees.js';
import { mesSites } from '../lieux/falaisecommun.js';
import { disciplinesDe, sallesEnService } from '../lieux/sallecommun.js';
import { ecrans } from '../registre.js';
import { assurageDe, choixAssurage } from '../seance/assurage.js';

const J = T.journal;

/**
 * « + Séance passée » : seule la date compte ; le jour choisi dans le calendrier, sinon hier (1.14, B40).
 * @param {HTMLElement} racine
 * @param {() => void} retour
 * @param {{jour?: number}} [o]
 */
export function nouvelleSeancePassee(racine, retour, o = {}) {
  const visibles = activitesProposees().map(a => a.cle);
  const etat2 = {
    activite: visibles.includes('bloc') ? 'bloc' : (visibles[0] ?? 'bloc'),
    salle: sallesEnService()[0]?.id ?? '',
    assurage: '',
    /** 1.12 (CV1) : la séance prévue qu'elle remplit ; '' : aucune ; undefined : pas répondu */
    prevue: /** @type {string|undefined} */ (undefined)
  };
  const champDate = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'date', value: iso(o.jour || Date.now() - JOUR), max: iso(Date.now()) }));
  const champHeure = /** @type {HTMLInputElement} */ (h('input.texte', { type: 'time', value: '18:00' }));
  const champDuree = /** @type {HTMLInputElement} */ (
    h('input.texte', { type: 'number', inputmode: 'numeric', min: 0, max: 600, 'aria-label': J.dureeMin })
  );
  const err = h('p.erreur', { role: 'alert' });
  const zone = h('div', { style: 'display:flex;flex-direction:column;gap:12px' });
  // 1.7.2 (AC20) : comment la voie était assurée, sinon elle ne compte pas « en tête »
  const dehors = () => coffre.trouver(etat2.salle)?.type === 'site',
    assurage = () => etat2.assurage || assurageDe(etat2.salle, dehors(), '');
  const sansDuree = h('p.petit', { style: 'margin:0', 'data-nom': 'sans-duree' }, J.sansDuree);
  champDuree.addEventListener('input', () => {
    sansDuree.hidden = Number(champDuree.value) > 0;
  }); // 1.7.2 (AC19)
  const candidates = () => {
    const [a, m, j] = champDate.value.split('-').map(Number);
    return a ? prevuesDuJour(etat2.activite, new Date(a, m - 1, j, 12).getTime()) : [];
  };
  champDate.addEventListener('change', () => {
    etat2.prevue = undefined;
    dessiner();
  });
  const dessiner = () => {
    const sallesOk = [...sallesEnService().filter(x => disciplinesDe(x).includes(/** @type {any} */ (etat2.activite))), ...mesSites()];
    if (!sallesOk.some(x => x.id === etat2.salle)) etat2.salle = sallesOk[0]?.id ?? '';
    const grimpe = etat2.activite === 'bloc' || etat2.activite === 'voie';
    zone.replaceChildren(
      ...[
        choixActivite(
          etat2.activite,
          a => {
            etat2.activite = a;
            etat2.prevue = undefined;
            dessiner();
          },
          T.seance.activite
        ),
        grimpe &&
          sallesOk.length > 0 &&
          h(
            'label.champ',
            T.falaise.lieu,
            h(
              'select.choix-liste',
              {
                on: {
                  change: (/** @type {Event} */ e) => {
                    etat2.salle = /** @type {HTMLSelectElement} */ (e.target).value;
                    etat2.assurage = '';
                    dessiner();
                  }
                }
              },
              ...sallesOk.map(x =>
                h(
                  'option',
                  { value: x.id, selected: x.id === etat2.salle },
                  `${lire(x, 'nom', '')}${x.type === 'site' ? ` (${T.falaise.falaise.toLowerCase()})` : ''}`
                )
              )
            )
          ),
        etat2.activite === 'voie' &&
          choixAssurage(
            assurage(),
            k => {
              etat2.assurage = k;
              dessiner();
            },
            dehors()
          ),
        questionPrevue(candidates(), etat2.prevue, k => {
          etat2.prevue = k;
          dessiner();
        })
      ].filter(x => x instanceof Node)
    );
  };
  dessiner();
  const creer = async () => {
    if (!champDate.value) {
      err.textContent = J.dateManque;
      champDate.focus();
      return;
    }
    const [a, m, j] = champDate.value.split('-').map(Number);
    const [hh, mm] = (champHeure.value || '18:00').split(':').map(Number);
    const debut = new Date(a, m - 1, j, hh, mm).getTime();
    const min = Math.max(0, Number(champDuree.value) || 0);
    const grimpe = etat2.activite === 'bloc' || etat2.activite === 'voie',
      prevue = etat2.prevue ? coffre.trouver(etat2.prevue) : undefined;
    const s = await ajouter('seance', {
      activite: etat2.activite,
      salle: grimpe ? etat2.salle : '',
      ...(grimpe && coffre.trouver(etat2.salle)?.type === 'site' ? { falaise: true } : {}),
      debut,
      fin: debut + min * 60_000,
      pauses: [],
      ...(etat2.activite === 'voie' ? { assurage: assurage() } : {}),
      ...(prevue ? reprendrePrevue(prevue) : etat2.prevue === '' ? { pasPrevue: true } : {}),
      bilanFait: false,
      ajoutee: true
    });
    // 1.5.1 (N7) : une séance de grimpe s'ouvre sur son bilan, « En gros » prêt ; bloc par bloc reste à un toucher
    if (grimpe)
      ecrans.ecranBilan(
        racine,
        s.id,
        () => ecrans.seancePassee(racine, s.id, retour),
        etat2.salle ? { unParUn: () => ecrans.seancePassee(racine, s.id, retour, { ajout: true }) } : {}
      );
    else ecrans.seancePassee(racine, s.id, retour);
  };
  afficher(
    racine,
    h(
      'section.ecran',
      h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('h1', J.seancePassee)),
      h(
        'div.contenu',
        h('p.aide', J.seancePasseeAide),
        h('label.champ', J.date, champDate),
        err,
        zone,
        h(
          'div.rangee',
          h('label.champ', { style: 'flex:1' }, J.heureDebut, champHeure),
          h('label.champ', { style: 'flex:1' }, J.dureeMin, champDuree)
        ),
        exemples(champDuree, [{ titre: J.dureeSouvent, l: J.dureesSouvent }], ' min'),
        sansDuree,
        h('p.petit', J.ensuite)
      ),
      h('div.bas', h('button.btn.principal', { on: { click: creer } }, J.creerEtNoter))
    )
  );
}
