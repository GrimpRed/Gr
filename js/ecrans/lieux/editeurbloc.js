// Ajouter ou modifier un bloc ou une voie de salle.

import { COULEURS, INCLINAISONS, NUANCES, priseConfondue, teinte } from '../../noyau/echelles.js';
import { lire } from '../../noyau/modele.js';
import { ajouter, changer } from '../../session.js';
import { T } from '../../textes.js';
import { h, message, panneau } from '../commun/dom.js';
import { echelleDe, repereDe, secteursDe } from './sallecommun.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('../../noyau/echelles.js').Discipline} Discipline */

const S = T.salles;

/**
 * Panneau « Nouveau bloc » (ou modifier un bloc existant).
 * @param {{salle: Element, discipline: Discipline, secteur?: string, bloc?: Element, depart?: {couleur: string, nuance: string, niveau:
 * string, inclinaison: string, secteur: string}}} o
 * @param {(bloc: Element) => void} fini
 */
export function panneauBloc(o, fini) {
  const echelle = echelleDe(o.salle, o.discipline);
  const secteurs = secteursDe(o.salle.id, o.discipline);
  const b = o.bloc;
  // Q157 : « Créer et en ajouter un autre » rouvre le panneau avec les réglages du précédent (o.depart)
  const d0 = o.depart;
  const etat = {
    couleur: b ? String(lire(b, 'couleur', 'rose')) : (d0?.couleur ?? 'rose'),
    nuance: b ? String(lire(b, 'nuance', '')) : (d0?.nuance ?? ''),
    niveau: b ? String(lire(b, 'niveau', '')) : (d0?.niveau ?? echelle[Math.floor(echelle.length / 2)]?.n ?? ''),
    inclinaison: b ? String(lire(b, 'inclinaison', 'vertical')) : (d0?.inclinaison ?? 'vertical'),
    secteur: b ? String(lire(b, 'secteur', '')) : (d0?.secteur ?? o.secteur ?? '')
  };
  /**
   * @param {HTMLElement} conteneur
   * @param {string} cle
   */
  const basculer = (conteneur, cle) => (/** @type {Event} */ e) => {
    const bouton = /** @type {HTMLElement} */ (e.currentTarget);
    /** @type {any} */ (etat)[cle] = bouton.dataset.v;
    conteneur.querySelectorAll('[aria-pressed]').forEach(x => x.setAttribute('aria-pressed', String(x === bouton)));
  };
  const zCouleurs = h('div.boites', {
    role: 'group',
    'aria-label': S.couleur,
    style: 'grid-template-columns:repeat(auto-fill,minmax(44px,1fr));justify-items:center'
  });
  // Q27 : un appui long sur une couleur ouvre ses nuances (claire · normale · foncée).
  const zNuances = h('div.boites.nuances', { role: 'group', 'aria-label': S.nuance, style: 'grid-template-columns:repeat(3,1fr)' });
  const dessinerNuances = (/** @type {boolean} */ ouvert) => {
    zNuances.replaceChildren(
      ...(ouvert
        ? Object.keys(NUANCES)
            .filter(n => !(etat.couleur === 'blanc' && n === 'claire'))
            .map(n => {
              const t = teinte(etat.couleur, n === 'normale' ? '' : n);
              return h(
                'button.boite.nuance',
                {
                  'aria-pressed': String((etat.nuance || 'normale') === n),
                  style: `background:${t.fond};color:${t.encre}`,
                  on: {
                    click: () => {
                      etat.nuance = n === 'normale' ? '' : n;
                      dessinerNuances(true);
                    }
                  }
                },
                t.nom
              );
            })
        : [])
    );
  };
  zCouleurs.append(
    ...Object.entries(COULEURS).map(([k, c]) => {
      let minuterie = 0,
        long = false;
      const choisir = () => {
        etat.couleur = k;
        zCouleurs
          .querySelectorAll('[aria-pressed]')
          .forEach(x => x.setAttribute('aria-pressed', String(/** @type {HTMLElement} */ (x).dataset.v === k)));
      };
      return h('button.pastille-couleur', {
        class: priseConfondue(c.fond),
        'data-v': k,
        'aria-label': c.nom,
        'aria-pressed': String(etat.couleur === k),
        style: `background:${c.fond}`,
        on: {
          pointerdown: () => {
            long = false;
            minuterie = window.setTimeout(() => {
              long = true;
              choisir();
              dessinerNuances(true);
            }, 450);
          },
          pointerup: () => clearTimeout(minuterie),
          pointerleave: () => clearTimeout(minuterie),
          contextmenu: (/** @type {Event} */ e) => e.preventDefault(),
          click: () => {
            if (long) return;
            choisir();
            etat.nuance = '';
            dessinerNuances(false);
          }
        }
      });
    })
  );
  dessinerNuances(Boolean(etat.nuance));
  const zNiveaux = h('div.boites', {
    role: 'group',
    'aria-label': S.niveau,
    style: `grid-template-columns:repeat(${Math.min(echelle.length, 9)},1fr)`
  });
  zNiveaux.append(
    ...echelle.map(x =>
      h('button.boite', { 'data-v': x.n, 'aria-pressed': String(etat.niveau === x.n), on: { click: basculer(zNiveaux, 'niveau') } }, x.n)
    )
  );
  const zIncl = h('div.boites', { role: 'group', 'aria-label': S.inclinaison, style: 'grid-template-columns:repeat(4,1fr)' });
  zIncl.append(
    ...Object.entries(INCLINAISONS).map(([k, x]) =>
      h(
        'button.boite',
        { 'data-v': k, 'aria-pressed': String(etat.inclinaison === k), on: { click: basculer(zIncl, 'inclinaison') } },
        x.nom
      )
    )
  );
  const champNom = /** @type {HTMLInputElement} */ (
    h('input', { type: 'text', maxlength: 30, value: b ? String(lire(b, 'nom', '')) : '' })
  );
  /** 1.9 (PR5) : combien de mouvements (bloc) ou de dégaines (voie) : le point haut se note alors. */
  const cleTotal = o.discipline === 'voie' ? 'degaines' : 'mouvements',
    champTotal = /** @type {HTMLInputElement} */ (
      h('input', {
        type: 'text',
        inputmode: 'numeric',
        maxlength: 3,
        'data-nom': 'total-haut',
        value: b && Number(lire(b, cleTotal, 0)) ? String(lire(b, cleTotal, 0)) : ''
      })
    ),
    total = () => {
      const n = Math.round(Number(champTotal.value.trim()));
      return n > 0 && n <= 100 ? n : 0;
    };
  const champCouloir = /** @type {HTMLInputElement} */ (
    h('input', { type: 'text', inputmode: 'numeric', maxlength: 4, value: b ? String(lire(b, 'couloir', '')) : '' })
  );
  const selSecteur = /** @type {HTMLSelectElement} */ (
    h(
      'select.choix-liste',
      {
        'aria-label': S.secteur,
        on: {
          change: (/** @type {Event} */ e) => {
            etat.secteur = /** @type {HTMLSelectElement} */ (e.target).value;
          }
        }
      },
      h('option', { value: '' }, S.sansSecteur),
      ...secteurs.map(s =>
        h(
          'option',
          { value: s.id, selected: s.id === etat.secteur },
          [repereDe(s), String(lire(s, 'nom', '')) !== repereDe(s) ? String(lire(s, 'nom', '')) : ''].filter(Boolean).join(' · ')
        )
      )
    )
  );

  panneau(b ? S.modifierBloc(o.discipline) : S.nouveauBloc(o.discipline), fermer => [
    h(
      'div',
      { style: 'display:flex;flex-direction:column;gap:8px' },
      h('span.etiquette', S.couleur, h('span.petit', { style: 'font-weight:400;margin-left:6px' }, S.nuanceAide)),
      zCouleurs,
      zNuances
    ),
    h('div', { style: 'display:flex;flex-direction:column;gap:8px' }, h('span.etiquette', S.niveau), zNiveaux),
    h('div', { style: 'display:flex;flex-direction:column;gap:8px' }, h('span.etiquette', S.inclinaison), zIncl),
    secteurs.length > 0 && selSecteur,
    o.discipline === 'voie' && h('label.champ', S.couloir, champCouloir),
    h('label.champ', S.nomFacultatif, champNom),
    h('label.champ', S[cleTotal], champTotal),
    h(
      'button.btn.principal',
      {
        on: {
          click: async () => {
            const valeurs = {
              ...etat,
              nom: champNom.value.trim(),
              couloir: o.discipline === 'voie' ? champCouloir.value.trim() : '',
              ...(total() || (b && lire(b, cleTotal, 0)) ? { [cleTotal]: total() } : {})
            };
            const el = b
              ? await changer(b, valeurs)
              : await ajouter('bloc', { salle: o.salle.id, discipline: o.discipline, monte: Date.now(), archive: false, ...valeurs });
            fermer();
            fini(el);
          }
        }
      },
      b ? T.enregistrer : S.creerBloc(o.discipline)
    ),
    !b &&
      h(
        'button.btn.tonal',
        {
          on: {
            click: async () => {
              const valeurs = {
                ...etat,
                nom: champNom.value.trim(),
                couloir: o.discipline === 'voie' ? champCouloir.value.trim() : '',
                ...(total() || (b && lire(b, cleTotal, 0)) ? { [cleTotal]: total() } : {})
              };
              const el = await ajouter('bloc', {
                salle: o.salle.id,
                discipline: o.discipline,
                monte: Date.now(),
                archive: false,
                ...valeurs
              });
              fermer();
              fini(el);
              message(S.blocCree);
              panneauBloc({ ...o, depart: { ...etat } }, fini);
            }
          }
        },
        S.creerEtAutre
      )
  ]);
}
