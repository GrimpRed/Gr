// ▶ La séance (Gᴿ 0.1, page 21 de la toile) : la saisie de l'ancienne GrimpRed est
// reprise telle quelle (Q255), sauf le chrono (Q258), refait en 1.5.1 (page 30) :
// la durée de la séance en haut, seule et grande ; le repos automatique en une ligne
// en bas, seulement quand il court ; ⏸ pause, ⏲ minuteur. Noter au pouce (panneau en
// bas, grille qui ne bouge pas, 5 tuiles par ligne), fil de séance avec ↶, blocs rangés
// et repliables (R22), « + bloc », « + cote sans bloc », ressenti 5 s après ✓, douleur,
// « En gros », fin de séance → bilan. Jamais de message après un passage.

import { garderEveille } from '../../adaptateurs/eveil.js';
import { preparerSon } from '../../adaptateurs/son.js';
import { finDe, niveauConsolide } from '../../noyau/calculs.js';
import { COMMUNE, priseConfondue, teinte } from '../../noyau/echelles.js';
import { lire } from '../../noyau/modele.js';
import { angleDe, ANGLES, estPan } from '../../noyau/pan.js';
import { etapesDe } from '../../noyau/plan.js';
import { totalDe } from '../../noyau/projet.js';
import { regleDe } from '../../noyau/stats.js';
import { ajouter, changer, monCarnet, supprimer } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { afficher, fermerRond, h, message, picto, PICTOS } from '../commun/dom.js';
import { barreFiltres, rienQue } from '../commun/filtres.js';
import { activiteDe, affiche, mesReussites, nomAct } from '../commun/mesdonnees.js';
import { listeRanger, rangementVoulu } from '../commun/rangement.js';
import { roue } from '../commun/roue.js';
import { court, nomDuBloc, tuile } from '../commun/tuile.js';
import { ICO } from '../commun/tuiles.js';
import { carteDoigts } from '../corps/noterdoigts.js';
import { panneauBloc } from '../lieux/editeurbloc.js';
import { ecrirePhrase, methodeEnSeance, rangeeMouvements } from '../lieux/projet.js';
import { blocsDe, echelleDe } from '../lieux/sallecommun.js';
import { ecrans } from '../registre.js';
import { carteAuProgramme } from './auprogramme.js';
import { arreterTic, bande } from './bande.js';
import { CAUSES, troisCauses } from '../../noyau/causes.js';
import { coteSansBloc, groupe, marque } from './blocsseance.js';
import { boutonNouveau } from './nouveau.js';
import { panneauDouleur } from './douleur.js';
import { panneauEnGros } from './engros.js';
import { tuilesDuFil } from './fil.js';
import { menuSeance, plus } from './menuseance.js';
import { grouper, passagesDe, passagesDuBloc } from './passages.js';
import { arreterComptes } from './programmeseance.js';
import { reposAuto, reposParDefaut } from './repos.js';

/** @typedef {import('../../noyau/modele.js').Element} Element */
/** @typedef {string} Activite la clé d'une activité, de base ou à soi */

const X = T.seance;

/** L'inclinaison d'un pan tant qu'on n'a rien choisi. */
const PENTE = 40;

/**
 * Écran de séance.
 * @param {HTMLElement} racine
 * @param {string} id
 * @param {{retour: () => void, bilan: (id: string) => void}} nav
 * @param {Vue} [vue]
 */
export function ecranSeance(racine, id, nav, vue = {}) {
  arreterTic();
  const seance = coffre.trouver(id);
  if (!seance || lire(seance, 'fin', 0)) {
    nav.retour();
    return;
  }
  garderEveille(true); // Q148 : l'écran reste allumé pendant la séance
  if (String(lire(seance, 'activite', '')) === 'tests') {
    ecrans.ecranTests(racine, id, nav);
    return;
  } // 1.1 : journée tests
  if (String(lire(seance, 'activite', '')) === 'competition') {
    ecrans.ecranCompetition(racine, id, nav);
    return;
  } // 1.3
  if (lire(seance, 'falaise', false)) {
    ecrans.ecranSeanceFalaise(racine, id, nav);
    return;
  } // 1.2
  const act = /** @type {Activite} */ (lire(seance, 'activite', 'bloc'));
  const grimpe = act === 'bloc' || act === 'voie';
  const salle = grimpe ? coffre.trouver(String(lire(seance, 'salle', ''))) : undefined;
  const echelle = salle ? echelleDe(salle, /** @type {any} */ (act)) : [];
  const pan = estPan(salle),
    angle = pan ? (angleDe(seance) ?? PENTE) : null; // 1.9 (PR14)
  const ps = passagesDe(id),
    unParUn = ps.filter(p => !lire(p, 'enGros', false)); // 1.5.1 : « En gros » se corrige dans son panneau
  const ici = (/** @type {typeof vue} */ v = {}) => ecranSeance(racine, id, nav, { filtre: vue.filtre, ...v });

  const nbPassages = grimpe && ps.length ? X.nbPassages(ps.length, ps.filter(p => lire(p, 'resultat') === 'ok').length) : '';
  /** @type {SeanceOuverte} */
  const O = {
    nav,
    get vue() {
      return vue;
    },
    seance,
    act,
    grimpe,
    salle,
    echelle,
    ps,
    ici,
    get b() {
      return b;
    },
    get etoiles() {
      return etoiles;
    },
    get essaisDe() {
      return essaisDe;
    },
    get essaisIci() {
      return essaisIci;
    },
    get rangement() {
      return rangement;
    },
    get replies() {
      return replies;
    },
    get basculer() {
      return basculer;
    }
  };
  const b = bande(
    racine,
    seance,
    act,
    {
      titre: salle ? String(lire(salle, 'nom', '')) : nomAct(act),
      sous: [salle ? nomAct(act).toLowerCase() : '', nbPassages].filter(Boolean).join(' · '),
      quitter: () => nav.retour(),
      menu: () => menuSeance(O)
    },
    () => ici({})
  );
  const lancerRepos = () => b.lancer(reposParDefaut(act) * 60_000);

  // noter
  /** @param {'ok'|'sec'|'echec'} r */
  const noter = async r => {
    /** @type {Record<string, unknown>} */
    const v = { seance: id, resultat: r, heure: Date.now(), discipline: act, salle: salle?.id ?? '', ...(angle === null ? {} : { angle }) };
    if (vue.choisi) v.bloc = vue.choisi;
    else v.cote = vue.cote;
    if (act === 'voie') v.assurage = lire(seance, 'assurage', '');
    const p = await ajouter('passage', v);
    if (reposAuto()) {
      preparerSon();
      lancerRepos();
    } // Q258 : le repos part seul
    const bl = vue.choisi ? coffre.trouver(vue.choisi) : undefined;
    // 1.9 (PR5) : jusqu'où, si le nombre de mouvements est dit
    ici(r === 'ok' ? { ressenti: p.id } : r === 'echec' && bl && totalDe(bl) ? { jusquou: p.id } : r === 'echec' ? { cause: p.id } : {});
  };
  const annulerDernier = async () => {
    const d = unParUn[unParUn.length - 1];
    if (d) {
      const r = await supprimer([d]);
      ici({});
      message(X.passageRetire, {
        annuler: async () => {
          await r();
          ici({});
        }
      });
    }
  };

  const douleur = () => panneauDouleur(id);

  // grille
  const mesProjets = coffre.liste('projet').filter(p => p.carnet === monCarnet());
  const projets = new Set(mesProjets.filter(p => lire(p, 'actif', false)).map(p => String(lire(p, 'bloc', ''))));
  const etoiles = new Set(mesProjets.filter(p => lire(p, 'etoile', false)).map(p => String(lire(p, 'bloc', ''))));
  const mesPassages = coffre.liste('passage').filter(p => p.carnet === monCarnet());
  /** Rangés une fois : tous les groupes sont ouverts, il peut y avoir 150 tuiles. @type {Map<string, Element[]>} */
  const parBloc = new Map();
  for (const p of mesPassages) {
    const b = String(lire(p, 'bloc', ''));
    if (b) {
      const l = parBloc.get(b);
      if (l) l.push(p);
      else parBloc.set(b, [p]);
    }
  }
  const niveau = grimpe
    ? niveauConsolide(
        /** @type {any} */ (act),
        mesReussites(),
        coffre.trouver,
        Date.now(),
        'salle',
        regleDe(
          coffre.liste('profil').find(p => p.carnet === monCarnet()),
          /** @type {any} */ (act)
        )
      )
    : null;
  const commune = grimpe ? COMMUNE[/** @type {'bloc'|'voie'} */ (act)] : [];
  const iNiveau = niveau ? commune.indexOf(niveau) : -1;
  /** @param {Element} b */
  const essaisDe = b => {
    const l = parBloc.get(b.id) ?? [];
    return angle === null ? l : l.filter(p => angleDe(p) === angle);
  };
  /** Ceux d'aujourd'hui, à la même inclinaison sur un pan. @param {Element} b */
  const essaisIci = b => ps.filter(p => lire(p, 'bloc') === b.id && (angle === null || angleDe(p) === angle));
  /** @type {Record<string, (b: Element) => boolean>} */
  const FILTRES = {
    macote: b => {
      const eq = echelle.find(x => x.n === lire(b, 'niveau'))?.eq;
      const i = eq ? commune.indexOf(eq) : -1;
      return i >= 0 && Math.abs(i - iNiveau) <= 1;
    },
    projets: b => projets.has(b.id) || etoiles.has(b.id),
    jamais: b => essaisDe(b).length === 0,
    retenter: b => {
      const e = essaisDe(b);
      return e.some(p => lire(p, 'resultat') === 'echec') && !e.some(p => lire(p, 'resultat') === 'ok');
    }
  };
  const filtre = vue.filtre && FILTRES[vue.filtre] && (vue.filtre !== 'macote' || iNiveau >= 0) ? FILTRES[vue.filtre] : null;
  /** @type {Record<string, string>} */
  const nomsFiltres = { macote: X.filtreMaCote, projets: X.filtreProjets, jamais: X.filtreJamais, retenter: X.filtreRetenter };
  const choixFiltre = (/** @type {string} */ k) => ({ k, lib: nomsFiltres[k], n: tousBlocs.filter(FILTRES[k]).length });
  const rang = (/** @type {Element} */ b) => (projets.has(b.id) ? 2 : etoiles.has(b.id) ? 1 : 0);
  const tousBlocs = salle ? blocsDe(salle.id).filter(b => lire(b, 'discipline', 'bloc') === act && !lire(b, 'archive', false)) : [];
  const blocs = tousBlocs
    .filter(b => !filtre || filtre(b))
    .sort(
      (a, b) => rang(b) - rang(a) || echelle.findIndex(x => x.n === lire(a, 'niveau')) - echelle.findIndex(x => x.n === lire(b, 'niveau'))
    );
  const rangement = rangementVoulu();
  const groupes = salle ? grouper(blocs, rangement, salle, act, echelle) : [];
  // R22, R24 (1.0.3, Red) : tous les groupes sont dépliés au départ ; ce qu'on replie le reste pour la séance
  const cleReplies = 'replies-' + id + '-' + rangement;
  /** @type {Set<string>} */
  const replies = new Set(JSON.parse(sessionStorage.getItem(cleReplies) || '[]'));
  const basculer = (/** @type {string} */ cle) => {
    if (replies.has(cle)) replies.delete(cle);
    else replies.add(cle);
    sessionStorage.setItem(cleReplies, JSON.stringify([...replies]));
    ici({ choisi: vue.choisi, cote: vue.cote });
  };

  // fil de séance
  const fil = h(
    'div.fil',
    { 'aria-label': X.fil },
    !ps.length && h('span.petit', X.filVide),
    ...tuilesDuFil(
      ps,
      id,
      p => {
        // Q31 : le plus récent à gauche, à côté du compteur
        const b = coffre.trouver(String(lire(p, 'bloc', '')));
        const c = teinte(String(b ? lire(b, 'couleur', 'blanc') : 'blanc'), String(b ? lire(b, 'nuance', '') : ''));
        const r = String(lire(p, 'resultat', ''));
        return h(
          'span.mini',
          {
            class: priseConfondue(c.fond),
            style: `background:${c.fond};color:${c.encre}`,
            title: b ? nomDuBloc(b) : String(lire(p, 'cote', ''))
          },
          court(String(b ? lire(b, 'niveau', '') : lire(p, 'cote', ''))),
          h('span.point', { class: r }, r === 'ok' ? '✓' : r === 'sec' ? 's' : '✗')
        );
      },
      () => ici({})
    ),
    h('span', { style: 'flex:1' }),
    unParUn.length > 0 &&
      h(
        'button.btn.petit-btn',
        {
          'aria-label': T.projet.phraseDernier,
          'data-nom': 'phrase-dernier',
          on: { click: () => ecrirePhrase(unParUn[unParUn.length - 1].id, () => ici({})) }
        },
        '✎'
      ),
    unParUn.length > 0 && h('button.btn.petit-btn', { 'aria-label': X.annulerDernier, on: { click: annulerDernier } }, '↶')
  );

  // bas de l'écran : panneau du bloc choisi, ressenti, ou Douleur · Fin
  /** @type {HTMLElement} */
  let bas;
  const choisi = vue.choisi ? coffre.trouver(vue.choisi) : undefined;
  if (choisi || vue.cote) {
    const tous = choisi ? essaisDe(choisi) : [];
    const ech = tous.filter(p => lire(p, 'resultat') === 'echec').length;
    // B38 (1.12) : un bloc déjà réussi n'est pas « jamais tenté »
    const dejaDit = !choisi
      ? X.coteSeule
      : ech
        ? X.dejaEchecs(ech)
        : tous.length
          ? T.projet.nEssais(tous.length, tous.length)
          : X.jamaisTente(act);
    const c = teinte(String(choisi ? lire(choisi, 'couleur', 'blanc') : 'blanc'), String(choisi ? lire(choisi, 'nuance', '') : ''));
    bas = h(
      'div.bas.panneau-noter',
      { role: 'region', 'aria-label': X.noter },
      b.repos,
      h(
        'div.tete-panneau',
        h(
          'span.mini.grand',
          { class: priseConfondue(c.fond), style: `background:${c.fond};color:${c.encre}` },
          court(choisi ? String(lire(choisi, 'niveau', '')) : String(vue.cote))
        ),
        h(
          'span',
          { style: 'flex:1;display:flex;flex-direction:column;line-height:1.2' },
          h('b', choisi ? nomDuBloc(choisi) : X.sansBloc(String(vue.cote))),
          h('span.petit', dejaDit)
        ),
        fermerRond(() => ici({}))
      ),
      choisi && methodeEnSeance(choisi.id),
      h(
        'div.rangee',
        { style: 'flex-wrap:nowrap' },
        h('button.btn.resultat.ok', { 'aria-label': X.reussi, on: { click: () => noter('ok') } }, '✓'),
        act === 'voie' && h('button.btn.resultat.a-contour', { 'aria-label': X.sec, on: { click: () => noter('sec') } }, 'sec'),
        h('button.btn.resultat.echec', { 'aria-label': X.echoue, on: { click: () => noter('echec') } }, '✗'),
        // ✎ : repos après un « sec », assurage du passage ; rien de tout cela n'existe en bloc
        act === 'voie' &&
          h(
            'button.btn.resultat.a-contour.crayon-ocre',
            { style: 'flex:0 0 52px', 'aria-label': X.passageTitre, on: { click: () => plus(O) } },
            '✎'
          )
      )
    );
  } else if (vue.jusquou && coffre.trouver(vue.jusquou)) {
    const p = /** @type {Element} */ (coffre.trouver(vue.jusquou)),
      bl = coffre.trouver(String(lire(p, 'bloc', ''))),
      barre = h('div.barre', h('span'));
    bas = h(
      'div.bas.panneau-noter',
      { role: 'region', 'aria-label': T.projet.jusquOu },
      b.repos,
      h('div.tete-panneau', h('b', T.projet.jusquOu), h('span.petit', act === 'voie' ? T.falaise.jusquOuAide : T.projet.dernierMouvement)),
      bl &&
        rangeeMouvements(
          bl,
          0,
          async k => {
            await changer(p, { pointHaut: k });
            ici({ cause: p.id });
          },
          Math.max(0, ...passagesDuBloc(bl.id).map(x => Number(lire(x, 'pointHaut', 0)) || 0))
        ),
      barre
    );
    setTimeout(() => {
      if (barre.isConnected) ici({});
    }, 5000);
  } else if (vue.cause && coffre.trouver(vue.cause)) {
    // 1.12 (CV4) : pourquoi ? les trois causes les plus fréquentes, qui ne bougent pas pendant la séance, puis « Plus »
    const p = /** @type {Element} */ (coffre.trouver(vue.cause)),
      debut = Number(lire(seance, 'debut', 0)),
      barre = h('div.barre', h('span'));
    const l = vue.toutes ? CAUSES : troisCauses(mesPassages.filter(x => Number(lire(x, 'heure', 0)) < debut));
    bas = h(
      'div.bas.panneau-noter',
      { role: 'region', 'aria-label': T.bilan.pourquoi, 'data-nom': 'cause' },
      b.repos,
      h('div.tete-panneau', h('b', T.bilan.pourquoi), h('span.petit', X.facultatif), vue.toutes && fermerRond(() => ici({}))),
      h(
        'div.rangee.causes',
        ...l.map(k =>
          h(
            'button.btn.moyen',
            {
              'data-cause': k,
              on: {
                click: async () => {
                  await changer(p, { cause: k });
                  ici({});
                }
              }
            },
            T.bilan.causes[/** @type {'pieds'} */ (k)]
          )
        ),
        !vue.toutes &&
          h('button.btn.moyen', { 'data-nom': 'plus-causes', on: { click: () => ici({ cause: p.id, toutes: true }) } }, T.bilan.plusCauses)
      ),
      !vue.toutes && barre
    );
    if (!vue.toutes)
      setTimeout(() => {
        if (barre.isConnected) ici({});
      }, 5000);
  } else if (vue.ressenti) {
    const p = coffre.trouver(vue.ressenti),
      barre = h('div.barre', h('span'));
    bas = h(
      'div.bas.panneau-noter',
      { role: 'region', 'aria-label': X.ressenti },
      b.repos,
      h(
        'div.tete-panneau',
        h('b', X.commentCetait),
        h('span.petit', X.facultatif),
        // 1.14 (Q543) : noté par la cote, sans tuile ; sans y toucher, c'est un bloc refait
        p &&
          !lire(p, 'bloc', '') &&
          boutonNouveau(p, act, () => {
            ici({ ressenti: p.id });
          })
      ),
      // Q154 : une seule rangée ; « À vue » s'ajoute quand c'est un flash (premier essai sur ce bloc)
      h(
        'div.rangee',
        { style: 'flex-wrap:nowrap' },
        p &&
          lire(p, 'bloc', '') &&
          passagesDuBloc(String(lire(p, 'bloc', ''))).filter(q => angleDe(q) === angleDe(p)).length === 1 &&
          h(
            'button.btn.moyen.a-vue',
            {
              'aria-pressed': String(Boolean(lire(p, 'aVue', false))),
              on: {
                click: async () => {
                  await changer(p, { aVue: !lire(p, 'aVue', false) });
                  ici({ ressenti: p.id });
                }
              }
            },
            X.aVue
          ),
        ...Object.entries(X.ressentis).map(([k, lib]) =>
          h(
            'button.btn.moyen',
            {
              on: {
                click: async () => {
                  if (p) await changer(p, { ressenti: k });
                  ici({});
                }
              }
            },
            lib
          )
        )
      ),
      barre
    );
    setTimeout(() => {
      if (barre.isConnected) ici({});
    }, 5000); // 1.7.1 (AC15) : sa propre barre, pas celle du passage suivant
  } else {
    bas = h(
      'div.bas.rangee.bas-seance',
      b.repos,
      h('button.btn.douleur', { on: { click: douleur } }, picto(ICO.eclair, { taille: 16, plein: true, trait: 1.5 }), X.douleur),
      grimpe &&
        h(
          'button.btn',
          { 'data-nom': 'en-gros', on: { click: () => panneauEnGros(coffre.trouver(id) ?? seance, () => ici({})) } },
          T.enGros.titre
        ),
      h(
        'button.btn.principal',
        {
          on: {
            click: async () => {
              arreterTic();
              b.arreter();
              await arreterComptes(id);
              const s = coffre.trouver(id) ?? seance;
              await changer(s, finDe(s));
              nav.bilan(id);
            }
          }
        },
        X.fin
      )
    );
  }

  afficher(
    racine,
    h(
      'section.ecran.seance',
      { 'data-ecran': `en-cours:${id}` },
      b.el,
      h(
        'div.contenu',
        { style: 'gap:10px' },
        carteAuProgramme(
          seance,
          /** @type {unknown[]} */ (lire(seance, 'parties', [])).length > 0 ||
            (!grimpe && (activiteDe(act)?.etapes !== false || etapesDe(seance).length > 0)),
          () => ici({ choisi: vue.choisi, cote: vue.cote })
        ),
        act === 'maison' && affiche('doigts') && carteDoigts(racine, seance, () => ici({})),
        act === 'voie' &&
          h(
            'span.petit',
            X.assurageDuJour(X.assurages[/** @type {keyof typeof X.assurages} */ (lire(seance, 'assurage', 'moulinette'))] ?? '')
          ),
        pan &&
          h(
            'div.lignes',
            h(
              'button.ligne',
              {
                'data-nom': 'angle-pan',
                on: {
                  click: () =>
                    roue(
                      T.pan.angle,
                      [{ valeurs: ANGLES.map(a => ({ v: a, t: T.pan.degres(a) })), choix: angle ?? PENTE }],
                      async ([a]) => {
                        await changer(coffre.trouver(id) ?? seance, { angle: Number(a) });
                        ici({});
                      }
                    )
                }
              },
              h('span.lib', T.pan.angle, h('span.petit', T.pan.aide)),
              h('span.val', T.pan.degres(Number(angle))),
              h('span.fleche', { 'aria-hidden': 'true' }, '›')
            )
          ),
        // 1.11 (RS23) : sa place est gardée dès le début ; la grille ne descend plus au premier passage noté
        grimpe && fil,
        grimpe &&
          salle &&
          barreFiltres({
            aria: X.filtres,
            choisi: filtre ? String(vue.filtre) : '',
            choisir: k => ici({ filtre: k }),
            choix: [
              { k: '', lib: T.salles.tout, n: tousBlocs.length },
              ...[...(iNiveau >= 0 ? ['macote'] : []), 'projets', 'jamais', 'retenter'].map(choixFiltre)
            ],
            ranger: listeRanger(rangement, () => ici({}))
          }),
        grimpe && salle && filtre && rienQue(nomsFiltres[String(vue.filtre)], tousBlocs.length - blocs.length, () => ici({ filtre: '' })),
        grimpe && salle && filtre && blocs.length === 0 && h('p.aide', X.filtreVide),
        grimpe && salle && groupes.length > 1 && groupes.map(x => groupe(O, x)),
        grimpe &&
          salle &&
          groupes.length <= 1 &&
          h(
            'div.grille.grande',
            ...blocs.map(b =>
              tuile(b, echelle, {
                taille: 'grande',
                etoile: etoiles.has(b.id),
                choisie: b.id === vue.choisi,
                marque: marque(essaisIci(b), essaisDe(b)),
                onclick: () => ici({ choisi: b.id })
              })
            )
          ),
        grimpe &&
          salle &&
          h(
            'div.grille.grande',
            h(
              'button.tuile-ajout',
              { on: { click: () => panneauBloc({ salle, discipline: /** @type {any} */ (act) }, b => ici({ choisi: b.id })) } },
              act === 'bloc' ? T.salles.plusBloc : T.salles.plusVoie
            ),
            echelle.length > 0 && h('button.tuile-ajout', { on: { click: () => coteSansBloc(O) } }, X.plusCote)
          ),
        grimpe && !salle && h('p.aide', X.sansSalle),
        !grimpe && h('p.aide', act === 'course' ? X.aideCourse : act === 'maison' ? X.aideMaison : T.activites.aide),
        !grimpe &&
          activiteDe(act)?.etapes !== false &&
          h(
            'button.btn.tonal',
            {
              on: {
                click: () => {
                  arreterTic();
                  preparerSon();
                  ecrans.ecranMinuteur(racine, () => ici({}), { activite: act, seance: id });
                }
              }
            },
            picto(PICTOS.minuteur, { taille: 18 }),
            X.minuteur
          )
      ),
      bas
    )
  );
}

/**
 * Ce que montre le bas de l'écran.
 * @typedef {{choisi?: string, cote?: string, ressenti?: string, filtre?: string, jusquou?: string, cause?: string, toutes?: boolean}} Vue
 */

/**
 * Une séance ouverte : son lieu, ses blocs, ses passages, et les gestes de l'écran.
 * @typedef {{
 *   nav: { retour: () => void; bilan: (id: string) => void; },
 *   vue: Vue,
 *   seance: Element,
 *   act: string,
 *   grimpe: boolean,
 *   salle: import('../../noyau/modele.js').Element | undefined,
 *   echelle: import('../../noyau/echelles.js').Niveau[],
 *   ps: import('../../noyau/modele.js').Element[],
 *   ici: (v?: Vue) => void,
 *   b: { el: HTMLElement; repos: HTMLElement; lancer: (ms: number) => void; arreter: () => void; arreterTic: () => void; },
 *   etoiles: Set<string>,
 *   essaisDe: (b: import('../../noyau/modele.js').Element) => import('../../noyau/modele.js').Element[],
 *   essaisIci: (b: import('../../noyau/modele.js').Element) => import('../../noyau/modele.js').Element[],
 *   rangement: "secteur" | "ligne" | "couleur" | "niveau",
 *   replies: Set<string>,
 *   basculer: (cle: string) => void,
 * }} SeanceOuverte
 */
