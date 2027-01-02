// Mettre le mur à jour (1.17, N48) : toucher les blocs partis, les démonter d'un coup, puis ajouter les nouveaux.

import { lire } from '../../noyau/modele.js';
import { changer, ensemble } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { afficher, h, message } from '../commun/dom.js';
import { tuile } from '../commun/tuile.js';
import { grouper } from '../seance/passages.js';
import { choixDiscipline } from './cotessalle.js';
import { panneauBloc } from './editeurbloc.js';
import { blocsDe, disciplinesDe, echelleDe } from './sallecommun.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('../../noyau/echelles.js').Discipline} Discipline */

const S = T.salles;

/**
 * @param {HTMLElement} racine @param {string} id @param {() => void} retour
 * @param {{discipline?: Discipline, partis?: Set<string>}} [o] partis : les blocs déjà touchés
 */
export function ecranMurAJour(racine, id, retour, o = {}) {
  const salle = /** @type {Element} */ (coffre.trouver(id)),
    ds = disciplinesDe(salle),
    d = o.discipline && ds.includes(o.discipline) ? o.discipline : ds[0],
    voie = d === 'voie',
    echelle = echelleDe(salle, d),
    partis = o.partis ?? new Set(),
    ici = (/** @type {typeof o} */ v = {}) => ecranMurAJour(racine, id, retour, { discipline: d, partis, ...v });
  const rang = (/** @type {Element} */ b) => echelle.findIndex(x => x.n === lire(b, 'niveau')),
    blocs = blocsDe(id)
      .filter(b => lire(b, 'discipline', 'bloc') === d && !lire(b, 'archive', false))
      .sort((a, b) => rang(a) - rang(b)),
    groupes = grouper(blocs, 'secteur', salle, d, echelle);
  const basculer = (/** @type {Element[]} */ l) => {
    const tous = l.every(b => partis.has(b.id));
    for (const b of l) tous ? partis.delete(b.id) : partis.add(b.id);
    ici();
  };
  const demonter = async () => {
    const l = blocs.filter(b => partis.has(b.id));
    await ensemble(async () => {
      for (const b of l) await changer(b, { archive: true });
    });
    ici({ partis: new Set() });
    message(S.demontesN(l.length, voie), {
      annuler: async () => {
        await ensemble(async () => {
          for (const b of l) await changer(b, { archive: false });
        });
        ici({ partis: new Set() });
      }
    });
  };
  const n = blocs.filter(b => partis.has(b.id)).length;
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-ecran': `mur-a-jour:${id}:${d}` },
      h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('h1', S.murAJour)),
      h(
        'div.contenu',
        ds.length > 1 && choixDiscipline(ds, d, x => ecranMurAJour(racine, id, retour, { discipline: x })),
        h('p.aide', { style: 'margin:0' }, blocs.length ? S.touchePartis(voie) : voie ? S.aucuneVoie : S.aucunBloc),
        ...groupes.map(g => {
          const k = g.blocs.filter(b => partis.has(b.id)).length;
          return h(
            'section.groupe-blocs.ouvert',
            h(
              'button.tete-groupe',
              { 'aria-pressed': String(k === g.blocs.length), on: { click: () => basculer(g.blocs) } },
              h('b', { style: 'flex:1;text-align:left' }, groupes.length > 1 || g.cle !== '-' ? g.titre : S.toutLeMur),
              h('span.petit', k ? S.partisN(k, voie) : S.toutEstParti)
            ),
            h(
              'div.grille',
              ...g.blocs.map(b => {
                const t = tuile(b, echelle, { onclick: () => basculer([b]) });
                t.setAttribute('aria-pressed', String(partis.has(b.id)));
                t.classList.toggle('enlevee', partis.has(b.id));
                if (partis.has(b.id)) t.append(h('span.marque.enlevee', { 'aria-hidden': 'true' }, '✕'));
                return t;
              })
            )
          );
        }),
        h('p.petit', { style: 'margin:0;text-align:center' }, S.essaisGardes)
      ),
      h(
        'div.bas.rangee',
        h(
          'button.btn',
          { class: n ? '' : 'principal', 'data-nom': 'plus-bloc', on: { click: () => panneauBloc({ salle, discipline: d }, () => ici()) } },
          voie ? S.ajouterVoie : S.ajouterBloc
        ),
        n > 0 && h('button.btn.principal', { 'data-nom': 'demonter', on: { click: demonter } }, S.demonterN(n))
      )
    )
  );
}
