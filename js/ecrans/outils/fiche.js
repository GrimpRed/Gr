// La fiche d'un exercice : comment, dose, progression, où j'en suis.

import { date } from '../../noyau/dates.js';
import { CONTENU, ETATS, isoJour, normal } from '../../noyau/fiches.js';
import { changer, ensemble, supprimer } from '../../session.js';
import { T } from '../../textes.js';
import { afficher, h, message, panneau } from '../commun/dom.js';
import { mesExercices } from '../commun/mesdonnees.js';
import { ecrans } from '../registre.js';
import { cartesProgression } from '../seance/force.js';
import { suivre } from './editeurfiche.js';

const B = T.biblio;

/**
 * La fiche d'un exercice.
 * @param {HTMLElement} racine
 * @param {string} id
 * @param {() => void} retour
 */
export function ecranFiche(racine, id, retour) {
  const toutes = mesExercices();
  const f = toutes.find(x => x.id === id);
  if (!f) {
    retour();
    return;
  }
  const ici = () => ecranFiche(racine, id, retour);
  const auj = isoJour(Date.now());
  const faitAuj = f.dates.includes(auj);
  const bloc = (/** @type {string} */ titre, /** @type {string} */ texte) =>
    texte
      ? h('section.carte', { style: 'gap:4px' }, h('h2', titre), h('span', { style: 'white-space:pre-line;line-height:1.5' }, texte))
      : null;
  const suite = f.ensuite ? toutes.find(x => normal(x.nom) === normal(f.ensuite)) : undefined;
  const faire = async () => {
    /** @type {string[]} */
    const miennes = [...new Set(f.elements.flatMap(e => /** @type {string[]} */ (e.champs.dates?.v ?? [])))];
    // défaire ne retire que ce qui a été noté ici ; un jour qui vient d'une séance reste
    await ensemble(async () => {
      await suivre(f, { dates: miennes.includes(auj) ? miennes.filter(d => d !== auj) : [...miennes, auj].sort() });
      for (const e of f.elements.slice(1))
        if (/** @type {string[]} */ (e.champs.dates?.v ?? []).includes(auj))
          await changer(e, { dates: /** @type {string[]} */ (e.champs.dates.v).filter(d => d !== auj) });
    });
    ici();
  };
  const options = () =>
    panneau(f.nom, fermer => [
      h(
        'div.lignes',
        h(
          'button.ligne',
          {
            on: {
              click: () => {
                fermer();
                ecrans.editeurFiche(racine, ici, f);
              }
            }
          },
          h('span.lib', B.modifier),
          h('span.fleche', { 'aria-hidden': 'true' }, '›')
        ),
        f.changee &&
          h(
            'button.ligne',
            {
              on: {
                click: async () => {
                  fermer();
                  await ensemble(async () => {
                    for (const e of f.elements) await changer(e, Object.fromEntries(CONTENU.map(k => [k, null])));
                  });
                  ici();
                }
              }
            },
            h('span.lib', B.originale),
            h('span.fleche', { 'aria-hidden': 'true' }, '›')
          ),
        f.amoi &&
          h(
            'button.ligne',
            {
              on: {
                click: async () => {
                  fermer();
                  const r = await supprimer(f.elements);
                  retour();
                  message(B.supprime, {
                    annuler: async () => {
                      await r();
                      retour();
                    }
                  });
                }
              }
            },
            h('span.lib', { style: 'color:var(--echec-texte)' }, B.supprimer)
          )
      )
    ]);
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-nom': 'fiche', 'data-ecran': `fiche:${id}` },
      h(
        'header.entete',
        h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'),
        h('h1', f.nom),
        h(
          'button.icone',
          {
            'aria-label': f.favori ? B.retirerFavori : B.ajouterFavori,
            'aria-pressed': String(f.favori),
            on: {
              click: async () => {
                await ensemble(async () => {
                  for (const e of f.elements.slice(1)) if (e.champs.favori?.v) await changer(e, { favori: false });
                  await suivre(f, { favori: !f.favori });
                });
                ici();
              }
            }
          },
          f.favori ? '★' : '☆'
        ),
        h('button.icone', { 'aria-label': T.options, on: { click: options } }, '⋯')
      ),
      h(
        'div.contenu',
        h(
          'span.petit',
          [
            f.disciplines.map(d => T.seance.activites[/** @type {'bloc'} */ (d)] ?? d).join(' et '),
            B.niveaux[f.niveau - 1],
            f.minutes ? B.min(f.minutes) : '',
            f.amoi ? B.amoi : f.changee ? B.changee : ''
          ]
            .filter(Boolean)
            .join(' · ')
        ),
        h(
          'section.carte',
          h(
            'div.ligne-titre-carte',
            h('b', B.monSuivi),
            h(
              'span.petit',
              B.nFois(
                f.dates.length,
                f.dates.length
                  ? date(new Date(`${f.dates.at(-1)}T12:00`).getTime(), { day: 'numeric', month: 'short', year: 'numeric' })
                  : ''
              )
            )
          ),
          h(
            'div.boites',
            { style: 'grid-template-columns:1fr 1fr', role: 'group', 'aria-label': B.monSuivi },
            ...ETATS.map(e =>
              h(
                'button.boite',
                {
                  'aria-pressed': String(f.etat === e),
                  style: 'min-height:44px',
                  on: {
                    click: async () => {
                      await suivre(f, { etat: e });
                      ici();
                    }
                  }
                },
                B.etats[e]
              )
            )
          ),
          h(
            'button.btn.tonal',
            { 'data-nom': 'fait-aujourdhui', 'aria-pressed': String(faitAuj), on: { click: faire } },
            faitAuj ? B.dejaAujourdhui : B.faitAujourdhui
          )
        ),
        ...cartesProgression(f, v => suivre(f, v), ici),
        bloc(B.dose, f.dose),
        bloc(B.reussi, f.reussi),
        bloc(B.but, f.but),
        bloc(B.comment, f.comment),
        bloc(B.securite, f.securite),
        bloc(B.erreurs, f.erreurs),
        bloc(B.facile, f.facile),
        bloc(B.difficile, f.difficile),
        f.depuis ? h('section.carte', { style: 'gap:4px' }, h('h2', B.depuis), h('span', f.depuis), h('span.petit', B.depuisAide)) : null,
        f.qualites.length > 0 &&
          h(
            'section.carte',
            { style: 'gap:8px' },
            h('h2', B.qualites),
            h(
              'div.rangee',
              { style: 'gap:6px' },
              ...f.qualites.map(q => h('span.mot.stable', T.capacites.qualites[/** @type {'doigts'} */ (q)] ?? q))
            ),
            f.tests.length > 0 && h('span.petit', `${B.tests} : ${f.tests.join(', ')}`)
          ),
        suite &&
          h(
            'div.lignes',
            h(
              'button.ligne',
              { on: { click: () => ecranFiche(racine, suite.id, ici) } },
              h('span.lib', h('span.petit', B.ensuite), suite.nom),
              h('span.fleche', { 'aria-hidden': 'true' }, '›')
            )
          )
      )
    )
  );
}
