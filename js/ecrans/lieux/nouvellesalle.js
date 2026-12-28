// Ajouter une salle.

import { MODELES, niveauxDuModele } from '../../noyau/echelles.js';
import { ajouter } from '../../session.js';
import { T } from '../../textes.js';
import { afficher, h, picto, PICTOS } from '../commun/dom.js';
import { ecrans } from '../registre.js';

/** @typedef {import('../../noyau/echelles.js').Discipline} Discipline */
/** @typedef {import('../../noyau/echelles.js').Niveau} Niveau */

const S = T.salles;

/**
 * @param {HTMLElement} racine
 * @param {() => void} retour
 */
export function nouvelleSalle(racine, retour) {
  /** @type {{nom: string, disciplines: Set<Discipline>, modele: Record<Discipline, import('../../noyau/echelles.js').Modele>}} */
  const etat = { nom: '', disciplines: new Set(['bloc']), modele: { bloc: 'niveaux', voie: 'francaise' } };
  const err = h('p.erreur', { role: 'alert' });
  const champNom = /** @type {HTMLInputElement} */ (
    h('input', {
      type: 'text',
      maxlength: 40,
      autocomplete: 'off',
      on: {
        input: () => {
          err.textContent = '';
        }
      }
    })
  );
  const zoneModeles = h('div', { style: 'display:flex;flex-direction:column;gap:12px' });

  const dessinerModeles = () => {
    zoneModeles.replaceChildren(
      ...[...etat.disciplines].map(d => {
        const sel = /** @type {HTMLSelectElement} */ (
          h(
            'select.choix-liste',
            {
              'aria-label': S.modeleDe(d),
              on: {
                change: (/** @type {Event} */ e) => {
                  etat.modele[d] = /** @type {any} */ (/** @type {HTMLSelectElement} */ (e.target).value);
                }
              }
            },
            ...Object.entries(MODELES)
              .filter(([, m]) => /** @type {readonly string[]} */ (m.disciplines).includes(d))
              .map(([k, m]) => h('option', { value: k, selected: etat.modele[d] === k }, m.nom))
          )
        );
        return h('label.champ', S.modeleDe(d), sel);
      })
    );
  };
  /** @param {Discipline} d */
  const boite = d =>
    h(
      'button.boite',
      {
        'aria-pressed': String(etat.disciplines.has(d)),
        on: {
          click: (/** @type {Event} */ e) => {
            if (etat.disciplines.has(d) && etat.disciplines.size > 1) etat.disciplines.delete(d);
            else etat.disciplines.add(d);
            /** @type {HTMLElement} */ (e.currentTarget).setAttribute('aria-pressed', String(etat.disciplines.has(d)));
            dessinerModeles();
          }
        }
      },
      picto(PICTOS[d], { taille: 18 }),
      d === 'bloc' ? 'Bloc' : 'Voie'
    );

  let pan = false;
  const lignePan = h(
    'div.lignes',
    h(
      'button.ligne',
      {
        role: 'switch',
        'aria-checked': 'false',
        'data-nom': 'salle-pan',
        on: {
          click: (/** @type {Event} */ e) => {
            pan = !pan;
            /** @type {HTMLElement} */ (e.currentTarget).setAttribute('aria-checked', String(pan));
          }
        }
      },
      h('span.lib', T.pan.titre, h('span.petit', T.pan.titreAide)),
      h('span.interrupteur', { 'aria-hidden': 'true' })
    )
  );
  const creer = async () => {
    const nom = champNom.value.trim();
    if (!nom) {
      err.textContent = S.nomManquant;
      champNom.focus();
      return;
    }
    /** @type {Record<string, Niveau[]>} */
    const echelles = {};
    for (const d of etat.disciplines) echelles[d] = niveauxDuModele(etat.modele[d], d);
    const s = await ajouter('salle', { nom, disciplines: [...etat.disciplines], echelles, ...(pan ? { pan } : {}) });
    ecrans.ficheSalle(racine, s.id, retour);
  };

  dessinerModeles();
  afficher(
    racine,
    h(
      'section.ecran',
      h('header.entete', h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'), h('h1', S.nouvelle)),
      h(
        'div.contenu',
        h('label.champ', S.nom, champNom),
        err,
        h(
          'div',
          { style: 'display:flex;flex-direction:column;gap:6px' },
          h('span.etiquette', S.disciplines),
          h('div.boites', { style: 'grid-template-columns:1fr 1fr' }, boite('bloc'), boite('voie'))
        ),
        zoneModeles,
        h('p.petit', S.modeleAide),
        lignePan
      ),
      h('div.bas', h('button.btn.principal', { on: { click: creer } }, S.creer))
    )
  );
  champNom.focus();
}
