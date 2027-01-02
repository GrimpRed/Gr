// Salles (décisions du 8/12/2026) : liste, nouvelle salle (modèle d'échelle),
// fiche (Blocs · Voies, échelle, secteurs facultatifs, tuiles 5 par ligne,
// « + bloc », démontés repliés), échelle et équivalences, nouveau bloc, fiche
// d'un bloc, partage et réception d'une salle en fichier non chiffré.

import { estCommune } from '../../noyau/echelles.js';
import { lire } from '../../noyau/modele.js';
import { changer, ensemble, monCarnet } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { afficher, h, ligneSigne, message, panneau, PICTOS } from '../commun/dom.js';
import { barreFiltres, rienQue } from '../commun/filtres.js';
import { listeRanger, rangementVoulu } from '../commun/rangement.js';
import { tuile } from '../commun/tuile.js';
import { ecrans } from '../registre.js';
import { grouper } from '../seance/passages.js';
import { ecranCotes, echelleEnMots } from './cotessalle.js';
import { panneauBloc } from './editeurbloc.js';
import { panneauPartager, panneauSalle } from './modifiersalle.js';
import { carteMur } from './mur.js';
import { ecranMurAJour } from './murajour.js';
import { estProjet } from './projet.js';
import { blocsDe, classeSalle, disciplinesDe, echelleDe, repereDe, secteursDe } from './sallecommun.js';
import { ecranSecteurs, nomSecteur } from './secteurssalle.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {import('../../noyau/echelles.js').Discipline} Discipline */
/** @typedef {import('../../noyau/echelles.js').Niveau} Niveau */
/** @typedef {{discipline?: Discipline|'deux', secteur?: string, demontes?: boolean, filtre?: string, cotes?: string[], toutes?: boolean}} VueSalle */

/** R24 (1.0.3) : secteurs repliés dans la fiche d'une salle (gardés tant que l'app tourne) ; tout est déplié au départ. */
const SECTEURS_REPLIES = new Set();

const S = T.salles;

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
      toutes: vue.toutes,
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
  const FILTRES = /** @type {Record<string, (b: Element) => boolean>} */ ({
    ok: b => etatDe(b) === 'ok',
    essaye: b => etatDe(b) === 'essaye',
    jamais: b => etatDe(b) === 'jamais',
    projets: b => estProjet(b.id)
  });
  // 1.11 : rangés comme en séance ; les deux disciplines ensemble, du plus facile au plus dur
  const rangement = rangementVoulu(),
    groupe = !secteur && !lesDeux && (rangement !== 'secteur' || secteurs.length > 0),
    parSecteur = groupe && rangement === 'secteur';
  const visibles = tous
    .filter(
      b =>
        !lire(b, 'archive', false) &&
        (!secteur || lire(b, 'secteur', '') === secteur) &&
        (!vue.filtre || FILTRES[vue.filtre]?.(b)) &&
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
      secteur: parSecteur || secteur ? '' : (sects.get(String(lire(b, 'secteur', ''))) ?? '')
    });
    if (lesDeux) t.append(h('span.sigle-tuile', { class: discDe(b) }, discDe(b) === 'bloc' ? 'B' : 'V'));
    return t;
  };
  const demontes = tous.filter(b => lire(b, 'archive', false));

  // 1.17 (R90) : ⋯ et ✎ = nom, couleur, archiver, retirer ; le reste a sa page
  const revenir = () => ici({}),
    options = () => panneauSalle(id, revenir, retour);
  // Q107 : démonter tout un secteur d'un coup (l'historique des essais est gardé)
  const demonterSecteur = () =>
    panneau(S.demonterSecteur, fermer => [
      h('p', { style: 'margin:0;line-height:1.45' }, S.demonterSecteurAide),
      h(
        'button.btn.danger',
        {
          on: {
            click: async () => {
              const l = tous.filter(x => lire(x, 'secteur', '') === secteur && !lire(x, 'archive', false)),
                mettre = (/** @type {boolean} */ v) =>
                  ensemble(async () => {
                    for (const b of l) await changer(b, { archive: v });
                  });
              await mettre(true);
              fermer();
              ici({});
              message(S.secteurDemonte, {
                annuler: async () => {
                  await mettre(false);
                  ici({});
                }
              });
            }
          }
        },
        S.demonterSecteurOui
      )
    ]);
  const enPlace = tous.filter(b => !lire(b, 'archive', false));
  /** « + » un bloc ou une voie ; les deux boutons quand on montre les deux (1.17). */
  const plus = (/** @type {Discipline} */ x, principal = true) =>
    h(
      'button.btn',
      {
        class: principal ? 'principal' : '',
        'data-nom': principal ? 'plus-bloc' : `plus-${x}`,
        on: { click: () => panneauBloc({ salle, discipline: x, secteur }, () => ici({})) }
      },
      x === 'bloc' ? S.ajouterBloc : S.ajouterVoie
    );
  const ordre = listeRanger(rangement, () => ici({ secteur: '' })),
    combien = (/** @type {string} */ k) => enPlace.filter(FILTRES[k]).length;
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
        lire(salle, 'archive', false) && h('p.aide', { style: 'margin:0' }, S.estArchivee),
        // 1.11 (RS35) : « Mon mur », la salle en bref
        carteMur(groupes, etatDe, vue, ici, classeSalle(salle)) ??
          h(
            'section.entete-salle',
            { class: classeSalle(salle) },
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
            )
          ),
        // 1.11 (RS41) : ce qu'on montre, puis dans quel ordre, ou un seul secteur
        enPlace.length > 0 &&
          barreFiltres({
            aria: S.montrer,
            choix: [
              {
                k: '',
                lib: S.tout,
                n: lesDeux ? blocsDe(id).filter(b => discDe(b) === d && !lire(b, 'archive', false)).length : enPlace.length
              },
              // 1.17 (Q576) : les deux disciplines ensemble, dans le même choix
              ...(ds.length > 1
                ? [
                    {
                      k: 'deux',
                      lib: S.blocsEtVoies,
                      n: blocsDe(id).filter(b => ds.includes(discDe(b)) && !lire(b, 'archive', false)).length
                    }
                  ]
                : []),
              { k: 'ok', lib: S.reussisCourt, n: combien('ok') },
              { k: 'essaye', lib: S.essayesCourt, n: combien('essaye') },
              { k: 'jamais', lib: S.jamaisTres, n: combien('jamais') },
              { k: 'projets', lib: S.projets, n: combien('projets') }
            ],
            choisi: vue.filtre || (lesDeux ? 'deux' : ''),
            choisir: k =>
              k === 'deux'
                ? ici({ discipline: 'deux', secteur: '', cotes: [], filtre: '' })
                : ici({ filtre: k, ...(k ? {} : { discipline: d, cotes: [] }) }),
            ranger: lesDeux
              ? null
              : {
                  ...ordre,
                  choix: [...ordre.choix, ...secteurs.map(x => ({ k: `s:${x.id}`, lib: S.seulSecteur(nomSecteur(x)) }))],
                  choisi: secteur ? `s:${secteur}` : rangement,
                  choisir: k => (k.startsWith('s:') ? ici({ secteur: k.slice(2) }) : ordre.choisir(k))
                },
            fin: !!secteur && h('button.icone-filtre', { 'aria-label': S.optionsSecteur, on: { click: demonterSecteur } }, '⋯')
          }),
        cotes.length > 0 &&
          rienQue(
            cotes.map(c => c.split(':')[1]).join(', '),
            enPlace.filter(b => !cotes.includes(`${discDe(b)}:${lire(b, 'niveau')}`)).length,
            () => ici({ cotes: [] })
          ),
        // R22 : sans secteur choisi, les blocs sont rangés, et chaque groupe se replie
        ...(groupe
          ? grouper(visibles, rangement, salle, d, echelle).map(g => {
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
        visibles.length > 0 && !groupe && h('div.grille', ...visibles.map(tuileDe)),
        visibles.length === 0 && h('p.petit', d === 'bloc' ? S.aucunBloc : S.aucuneVoie),
        lesDeux ? h('div.rangee-pleine', plus('bloc', false), plus('voie', false)) : plus(d),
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
          { 'data-nom': 'cette-salle' },
          h('h2', S.cetteSalle),
          ligneSigne(
            'M20 11a8 8 0 0 0-14-4.500L4 8.500M4 4v4.500h4.500M4 13a8 8 0 0 0 14 4.500l2-2M20 20v-4.500h-4.500',
            S.murAJour,
            S.murAJourAide,
            () => ecranMurAJour(racine, id, revenir, { discipline: d }),
            { nom: 'mur-a-jour' }
          ),
          ligneSigne(PICTOS.progres, S.cotes, ds.map(x => echelleEnMots(salle, x)).join(' · '), () => ecranCotes(racine, id, revenir, d), {
            nom: 'regler-cotes'
          }),
          ligneSigne(
            'M12 4l9 4.500-9 4.500-9-4.500zM3 12.500l9 4.500 9-4.500M3 16.500l9 4.500 9-4.500',
            S.secteurs,
            secteursDe(id, d).map(nomSecteur).join(', ') || S.aucunSecteur,
            () => ecranSecteurs(racine, id, revenir, d),
            { nom: 'regler-secteurs' }
          ),
          ligneSigne('M9 9h11v11H9zM5 15H4V4h11v1', S.partager, S.sansResultats, () => panneauPartager(id), { nom: 'regler-partage' })
        )
      )
    )
  );
}
