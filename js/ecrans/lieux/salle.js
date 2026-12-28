// Salles (décisions du 8/12/2026) : liste, nouvelle salle (modèle d'échelle),
// fiche (Blocs · Voies, échelle, secteurs facultatifs, tuiles 5 par ligne,
// « + bloc », démontés repliés), échelle et équivalences, nouveau bloc, fiche
// d'un bloc, partage et réception d'une salle en fichier non chiffré.

import { estCommune, plageUtile } from '../../noyau/echelles.js';
import { lire } from '../../noyau/modele.js';
import { changer, ensemble, monCarnet } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { afficher, h, ligneSigne, message, panneau, PICTOS } from '../commun/dom.js';
import { roue } from '../commun/roue.js';
import { tuile } from '../commun/tuile.js';
import { ouvrirSection } from '../commun/tuiles.js';
import { ecrans } from '../registre.js';
import { grouper } from '../seance/passages.js';
import { panneauBloc } from './editeurbloc.js';
import { estProjet } from './projet.js';
import { blocsDe, classeSalle, disciplinesDe, echelleDe, repereDe, secteursDe } from './sallecommun.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('../../noyau/echelles.js').Discipline} Discipline */
/** @typedef {import('../../noyau/echelles.js').Niveau} Niveau */
/** @typedef {{discipline?: Discipline|'deux', secteur?: string, demontes?: boolean, filtre?: string, cotes?: string[]}} VueSalle */

/** R24 (1.0.3) : secteurs repliés dans la fiche d'une salle (gardés tant que l'app tourne) ; tout est déplié au départ. */
const SECTEURS_REPLIES = new Set();

/** B30 : défilement latéral du graphe d'une salle, gardé quand on touche une barre. @type {Map<string, number>} */
const GRAPHE_X = new Map();

const S = T.salles;

/**
 * « En bref » en tête d'une salle (0.6.1, Red) : par niveau, les blocs réussis,
 * les essayés (sans réussite) et les jamais essayés. 1.9 (PB2) : un projet, c'est seulement ce que l'athlète marque.
 * Q106 : les puces ✓ ✗ ○ et chaque barre filtrent les tuiles dessous.
 * @param {Array<{d: Discipline, echelle: Niveau[], blocs: Element[]}>} groupes
 * @param {VueSalle} vue
 * @param {(v: Partial<VueSalle>) => void} ici
 * @param {string} idSalle
 */
function enBref(groupes, vue, ici, idSalle) {
  const tous = groupes.flatMap(g => g.blocs);
  if (!tous.length) return null;
  const etat = etatsDesBlocs();
  const n = (/** @type {string} */ e) => tous.filter(b => etat(b) === e).length;
  const cotes = vue.cotes ?? [];
  const deux = groupes.length > 1;
  const sigle = (/** @type {Discipline} */ d) => (d === 'bloc' ? 'B' : 'V');
  // Q173 B : trois couleurs par tiers de l'échelle de la salle
  const tiers = (/** @type {number} */ i, /** @type {number} */ nb) => (i < nb / 3 ? 'facile' : i < (2 * nb) / 3 ? 'moyen' : 'dur');
  const bas = (/** @type {{blocs: Element[], echelle: Niveau[], d: Discipline}} */ g) => {
    const etats = g.blocs.map(b => ({ b, e: etat(b) }));
    const parNiveau = g.echelle.map(x => {
      const l = etats.filter(y => lire(y.b, 'niveau') === x.n);
      return { x, ok: l.filter(y => y.e === 'ok').length, tot: l.length };
    });
    const max = Math.max(1, ...parNiveau.map(p => p.tot));
    // B30 (1.0.3) : une longue échelle (française, 22 cotes) ne montre que de la plus facile à la plus
    // dure présentes dans la salle ; les colonnes gardent leur largeur et défilent sur le côté
    const [de, a] = plageUtile(parNiveau.map(p => p.tot));
    const cleX = `${idSalle}:${g.d}`;
    const el = h(
      'div.barres-niveaux',
      {
        class: a - de + 1 > 10 ? 'longue' : '',
        on: {
          scroll: (/** @type {Event} */ e) => {
            GRAPHE_X.set(cleX, /** @type {HTMLElement} */ (e.currentTarget).scrollLeft);
          }
        },
        role: 'group',
        'aria-label': parNiveau.map(p => `${p.x.n} : ${p.ok} réussis sur ${p.tot}`).join(', ')
      },
      h(
        'span.axe-cot',
        { 'aria-hidden': 'true' },
        deux ? h('span.sigle-barres', { class: g.d }, sigle(g.d)) : null,
        h('b', S.cotCourt),
        !estCommune(g.echelle) && h('span.eq-col', '≈')
      ),
      ...parNiveau.map((p, i) => {
        if (i < de || i > a) return null;
        const cle = `${g.d}:${p.x.n}`;
        const choisie = cotes.includes(cle);
        return h(
          'button.col',
          {
            class: `${tiers(i, parNiveau.length)}${choisie ? ' choisie' : ''}`,
            'aria-pressed': String(choisie),
            'aria-label': `${p.x.n} : ${p.ok} sur ${p.tot}`,
            on: { click: () => ici({ cotes: choisie ? cotes.filter(c => c !== cle) : [...cotes, cle] }) }
          },
          h('span.nb-col', p.tot ? `${p.ok}/${p.tot}` : '0'),
          h(
            'span.pile-niv',
            { style: `height:${p.tot ? Math.max(8, (p.tot / max) * 90) : 0}px` },
            p.ok ? h('span.ok', { style: `height:${(100 * p.ok) / p.tot}%` }) : null
          ),
          h('b.cote-col', p.x.n.length > 3 ? p.x.n.slice(0, 3) : p.x.n),
          !estCommune(g.echelle) && h('span.eq-col', p.x.eq)
        );
      })
    );
    requestAnimationFrame(() => {
      el.scrollLeft = GRAPHE_X.get(cleX) ?? 0;
    });
    return el;
  };
  const ech0 = groupes[0].echelle,
    nb = ech0.length;
  const plage = (/** @type {string} */ t) => {
    const l = ech0.filter((_, i) => tiers(i, nb) === t).map(x => x.n);
    return l.length > 1 ? `${l[0]} à ${l[l.length - 1]}` : (l[0] ?? '');
  };
  return h(
    'div.graphe-salle',
    ...groupes.map(bas),
    // G4 : la légende et les filtres sous un trait, en petit
    h(
      'div.legende-salle',
      h(
        'span.legende-tiers',
        h('span', h('i.facile'), plage('facile')),
        h('span', h('i.moyen'), plage('moyen')),
        h('span', h('i.dur'), plage('dur')),
        h('span', S.pleinReussis)
      ),
      // G7 : la rangée de petits boutons occupe toute la largeur
      h(
        'div.rangee-pleine',
        { role: 'group', 'aria-label': S.enBref },
        .../** @type {const} */ ([
          ['ok', `✓ ${S.reussisCourt} ${n('ok')}`],
          ['essaye', `✗ ${S.essayesCourt} ${n('essaye')}`],
          ['jamais', `○ ${S.jamaisTres} ${n('jamais')}`]
        ]).map(([k, l]) =>
          h(
            'button.puce.petite',
            { 'aria-pressed': String(vue.filtre === k), on: { click: () => ici({ filtre: vue.filtre === k ? '' : k }) } },
            l
          )
        )
      )
    )
  );
}

/**
 * B14 (0.7.1) : la marque d'une tuile hors séance — ✓n réussites, ✗n essais sans réussite, rond vide jamais tenté.
 */
function marquesDesBlocs() {
  const mesPs = coffre.liste('passage').filter(p => p.carnet === monCarnet());
  /** @param {Element} b */
  return b => {
    const ps = mesPs.filter(p => lire(p, 'bloc') === b.id);
    const ok = ps.filter(p => lire(p, 'resultat') === 'ok').length;
    if (ok) return h('span.marque.ok', { 'aria-hidden': 'true' }, ok > 1 ? `✓${ok}` : '✓');
    if (ps.length) return h('span.marque.echec', { 'aria-hidden': 'true' }, ps.length > 1 ? `✗${ps.length}` : '✗');
    return h('span.marque.jamais', { 'aria-hidden': 'true' });
  };
}

/** État de chaque bloc pour le carnet ouvert : réussi, essayé ou jamais tenté. */
function etatsDesBlocs() {
  const mesPs = coffre.liste('passage').filter(p => p.carnet === monCarnet());
  /** @param {Element} b */
  return b => {
    const ps = mesPs.filter(p => lire(p, 'bloc') === b.id);
    return ps.some(p => lire(p, 'resultat') === 'ok') ? 'ok' : ps.length ? 'essaye' : 'jamais';
  };
}

/**
 * Fiche d'une salle.
 * @param {HTMLElement} racine
 * @param {string} id
 * @param {() => void} retour
 * @param {VueSalle} [vue]
 */
export function ficheSalle(racine, id, retour, vue = {}) {
  const salle = coffre.trouver(id);
  if (!salle) {
    retour();
    return;
  }
  const ds = disciplinesDe(salle);
  // Remarque du 14/12 : Blocs · Voies · Les deux ; « Les deux » montre les deux échelles, avec leur sigle
  const lesDeux = vue.discipline === 'deux' && ds.length > 1;
  const d = /** @type {Discipline} */ (vue.discipline && vue.discipline !== 'deux' && ds.includes(vue.discipline) ? vue.discipline : ds[0]);
  const montrees = lesDeux ? ds : [d];
  const echelle = echelleDe(salle, d);
  const secteurs = lesDeux ? [] : secteursDe(id, d);
  const secteur = vue.secteur && secteurs.some(s => s.id === vue.secteur) ? vue.secteur : '';
  const ici = (/** @type {Partial<VueSalle>} */ v) =>
    ficheSalle(racine, id, retour, {
      discipline: lesDeux ? 'deux' : d,
      secteur,
      demontes: vue.demontes,
      filtre: vue.filtre,
      cotes: vue.cotes,
      ...v
    });
  const etatDe = etatsDesBlocs();
  const discDe = (/** @type {Element} */ b) => /** @type {Discipline} */ (lire(b, 'discipline', 'bloc'));
  const tous = blocsDe(id).filter(b => montrees.includes(discDe(b)));
  const cotes = vue.cotes ?? [];
  const groupes = montrees.map(x => ({
    d: x,
    echelle: echelleDe(salle, x),
    blocs: tous.filter(b => discDe(b) === x && !lire(b, 'archive', false))
  }));
  const rang = (/** @type {Element} */ b) => {
    const g = groupes.findIndex(x => x.d === discDe(b));
    return g * 1000 + groupes[g].echelle.findIndex(x => x.n === lire(b, 'niveau'));
  };
  const visibles = tous
    .filter(
      b =>
        !lire(b, 'archive', false) &&
        (!secteur || lire(b, 'secteur', '') === secteur) &&
        (!vue.filtre || etatDe(b) === vue.filtre) &&
        (!cotes.length || cotes.includes(`${discDe(b)}:${lire(b, 'niveau')}`))
    )
    .sort((a, b) => rang(a) - rang(b));
  const marqueDe = marquesDesBlocs();
  const sects = new Map(
    coffre
      .liste('secteur')
      .filter(x => lire(x, 'salle') === id)
      .map(x => [x.id, repereDe(x)])
  );
  const tuileDe = (/** @type {Element} */ b) => {
    const t = tuile(b, echelleDe(salle, discDe(b)), {
      onclick: () => ecrans.ficheBloc(racine, b.id, () => ici({})),
      marque: marqueDe(b),
      secteur: sects.get(String(lire(b, 'secteur', ''))) ?? ''
    });
    if (lesDeux) t.append(h('span.sigle-tuile', { class: discDe(b) }, discDe(b) === 'bloc' ? 'B' : 'V'));
    return t;
  };
  const demontes = tous.filter(b => lire(b, 'archive', false));

  // R8 (0.7.1) : ⋯ et ✎ ouvrent « Modifier la salle » (tout au même endroit)
  const options = () => ecrans.ecranModifierSalle(racine, id, () => ici({}));
  // Q107 : démonter tout un secteur d'un coup (l'historique des essais est gardé)
  const demonterSecteur = () =>
    panneau(S.demonterSecteur, fermer => [
      h('p', { style: 'margin:0;line-height:1.45' }, S.demonterSecteurAide),
      h(
        'button.btn.danger',
        {
          on: {
            click: async () => {
              await ensemble(async () => {
                for (const b of tous.filter(x => lire(x, 'secteur', '') === secteur && !lire(x, 'archive', false)))
                  await changer(b, { archive: true });
              });
              fermer();
              message(S.secteurDemonte);
              ici({});
            }
          }
        },
        S.demonterSecteurOui
      )
    ]);
  const enPlace = tous.filter(b => !lire(b, 'archive', false)),
    nbOk = enPlace.filter(b => etatDe(b) === 'ok').length,
    reste = (/** @type {string} */ cle) => () => {
      ouvrirSection(`salle:${id}:${cle}`);
      options();
    };
  const libSecteur = secteur
    ? `${repereDe(/** @type {Element} */ (secteurs.find(x => x.id === secteur)))}${lire(/** @type {Element} */ (secteurs.find(x => x.id === secteur)), 'nom', '') ? ' · ' + lire(/** @type {Element} */ (secteurs.find(x => x.id === secteur)), 'nom', '') : ''}`
    : S.tous;
  const cotesCourantes = groupes.flatMap(g =>
    g.echelle.map(x => ({
      v: `${g.d}:${x.n}`,
      t: `${lesDeux ? (g.d === 'bloc' ? 'Bloc ' : 'Voie ') : ''}${x.n}${estCommune(g.echelle) ? '' : ' · ≈' + x.eq}`
    }))
  );
  const libCote =
    cotes.length === 1 ? (cotesCourantes.find(x => x.v === cotes[0])?.t ?? cotes[0]) : cotes.length > 1 ? S.nCotes(cotes.length) : S.toutes;
  // R10 (0.7.1, Q172 B) : bandeau de l'app sans répéter le nom ; carte à la couleur de la salle avec le graphe
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-ecran': `salle:${id}`, 'data-barre': '1' },
      h(
        'header.entete',
        h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'),
        h('h1', String(lire(salle, 'nom', ''))),
        h('button.icone', { 'aria-label': S.modifierSalle(String(lire(salle, 'nom', ''))), on: { click: options } }, '⋯')
      ),
      h(
        'div.contenu',
        // 1.7 (Y28) : la grande carte à la couleur de la salle
        h(
          'section.entete-salle.avec-graphe',
          { class: classeSalle(salle) },
          h(
            'div.trois-salle',
            .../** @type {Array<[number, string]>} */ ([
              [enPlace.length, S.enPlace],
              [nbOk, S.reussisMot],
              [enPlace.filter(b => estProjet(b.id) && etatDe(b) !== 'ok').length, S.projetsMot]
            ]).map(([v, l]) => h('span', h('b', String(v)), h('span', l)))
          ),
          enBref(groupes, vue, ici, id) ??
            h(
              'span.petit',
              S.echelle(
                estCommune(echelle)
                  ? d === 'bloc'
                    ? 'Fontainebleau'
                    : 'Française'
                  : `${echelle[0]?.n ?? ''} à ${echelle[echelle.length - 1]?.n ?? ''}`
              )
            )
        ),
        ds.length > 1 &&
          h(
            'div.segments',
            { role: 'group', 'aria-label': S.disciplines },
            ...ds.map(x =>
              h(
                'button',
                {
                  'aria-pressed': String(!lesDeux && x === d),
                  on: { click: () => ici({ discipline: x, secteur: '', cotes: [], filtre: '' }) }
                },
                x === 'bloc' ? 'Blocs' : 'Voies'
              )
            ),
            h(
              'button',
              { 'aria-pressed': String(lesDeux), on: { click: () => ici({ discipline: 'deux', secteur: '', cotes: [], filtre: '' }) } },
              S.lesDeux
            )
          ),
        // Filtres Cotation ▾ · Secteur ▾ (roue, G2), toute la largeur (G7)
        h(
          'div.rangee-pleine.filtres-salle',
          h(
            'button.filtre-liste',
            {
              on: {
                click: () =>
                  roue(
                    S.cotation,
                    [{ valeurs: [{ v: '', t: S.toutes }, ...cotesCourantes], choix: cotes.length === 1 ? cotes[0] : '' }],
                    ([v]) => ici({ cotes: v ? [String(v)] : [] })
                  )
              }
            },
            `${S.cotation} : ${libCote} ▾`
          ),
          secteurs.length > 0 &&
            h(
              'button.filtre-liste',
              {
                on: {
                  click: () =>
                    roue(
                      S.secteur,
                      [
                        {
                          valeurs: [
                            { v: '', t: S.tous },
                            ...secteurs.map(x => ({
                              v: x.id,
                              t: `${repereDe(x)}${lire(x, 'nom', '') && lire(x, 'nom', '') !== repereDe(x) ? ' · ' + lire(x, 'nom', '') : ''}`
                            }))
                          ],
                          choix: secteur
                        }
                      ],
                      ([v]) => ici({ secteur: String(v) })
                    )
                }
              },
              `${S.secteur} : ${libSecteur} ▾`
            ),
          secteur && h('button.icone', { 'aria-label': S.optionsSecteur, on: { click: demonterSecteur } }, '⋯')
        ),
        // R22 : sans secteur choisi, les blocs sont rangés par secteur et chaque secteur se replie
        ...(!secteur && !lesDeux && secteurs.length > 0
          ? grouper(visibles, 'secteur', salle, d, echelle).map(g => {
              const cle = `${id}:${g.cle}`;
              const ouvert = !SECTEURS_REPLIES.has(cle);
              return h(
                'section.groupe-blocs',
                { class: ouvert ? 'ouvert' : '' },
                h(
                  'button.tete-groupe',
                  {
                    'aria-expanded': String(ouvert),
                    on: {
                      click: () => {
                        if (SECTEURS_REPLIES.has(cle)) SECTEURS_REPLIES.delete(cle);
                        else SECTEURS_REPLIES.add(cle);
                        ici({});
                      }
                    }
                  },
                  h('b', { style: 'flex:1;text-align:left' }, g.titre),
                  h('span.petit', T.seance.blocsTentes(g.blocs.length, g.blocs.filter(b => etatDe(b) !== 'jamais').length, d)),
                  h('span', { 'aria-hidden': 'true', style: 'width:14px' }, ouvert ? '▾' : '▸')
                ),
                ouvert && h('div.grille', ...g.blocs.map(tuileDe))
              );
            })
          : []),
        visibles.length > 0 && (secteur || lesDeux || !secteurs.length) && h('div.grille', ...visibles.map(tuileDe)),
        visibles.length === 0 && h('p.petit', d === 'bloc' ? S.aucunBloc : S.aucuneVoie),
        h(
          'button.btn.principal',
          { 'data-nom': 'plus-bloc', on: { click: () => panneauBloc({ salle, discipline: d, secteur }, () => ici({})) } },
          d === 'bloc' ? S.ajouterBloc : S.ajouterVoie
        ),
        demontes.length > 0 &&
          h(
            'div.repli',
            vue.demontes ? { 'open-repli': '' } : {},
            h(
              'button.tete',
              { 'aria-expanded': String(!!vue.demontes), on: { click: () => ici({ demontes: !vue.demontes }) } },
              h('span', { style: 'color:var(--gris)' }, vue.demontes ? '▾' : '▸'),
              h('span', { style: 'flex:1' }, S.demontes),
              h('span.resume', S.historiqueGarde(demontes.length))
            ),
            vue.demontes && h('div.corps-repli', h('div.grille', ...demontes.map(tuileDe)))
          ),
        h(
          'section.carte',
          { 'data-nom': 'regler-salle' },
          h('h2', S.regler),
          ligneSigne(
            PICTOS.progres,
            S.cotesSalle,
            groupes
              .map(g =>
                estCommune(g.echelle)
                  ? g.d === 'bloc'
                    ? 'Fontainebleau'
                    : 'Française'
                  : `${g.echelle[0]?.n ?? ''} à ${g.echelle[g.echelle.length - 1]?.n ?? ''}`
              )
              .join(' · '),
            reste('echelle'),
            { nom: 'regler-cotes' }
          ),
          ligneSigne(
            'M12 4l9 4.500-9 4.500-9-4.500zM3 12.500l9 4.500 9-4.500M3 16.500l9 4.500 9-4.500',
            S.secteurs,
            S.nSecteurs(secteursDe(id, d).length),
            reste(`secteurs:${d}`),
            { nom: 'regler-secteurs' }
          ),
          ligneSigne('M9 9h11v11H9zM5 15H4V4h11v1', S.partager, S.sansResultats, reste('partage'), { nom: 'regler-partage' }),
          ligneSigne(PICTOS.outils, S.modifierTitre, S.nomCouleur, reste('salle'), { nom: 'regler-salle' })
        )
      )
    )
  );
}
