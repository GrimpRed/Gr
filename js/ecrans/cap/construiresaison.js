// Construire la saison à rebours depuis une date (Q265), ou depuis plusieurs grands rendez-vous (1.9).

import * as K from '../../noyau/cap.js';
import { date, JOUR, jourMois, minuit } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import * as PL from '../../noyau/plan.js';
import * as RV from '../../noyau/rendezvous.js';
import { ajouter, changer, ensemble } from '../../session.js';
import * as coffre from '../../stockage/coffre.js';
import { T } from '../../textes.js';
import { bandePhases, nomCycle, sousObjectif } from '../commun/activite.js';
import { afficher, h, message, panneau } from '../commun/dom.js';
import { groupeDe, mesCycles, mesObjectifs } from '../commun/mesdonnees.js';
import { monReglage } from '../commun/reglerici.js';
import { choixImportance, mesDates } from '../plan/rendezvous.js';
import { ecrans } from '../registre.js';
import { titreDe } from './capcommun.js';

const K_ = T.cap;

// ---- Construire la saison (Cap5, Q265) ----
/**
 * @param {HTMLElement} racine @param {() => void} retour @param {string} [idObjectif]
 */
export function construireSaison(racine, retour, idObjectif) {
  const cycles = mesCycles();
  const depart = K.departSaison(cycles);
  const apres = cycles.filter(c => PL.genreCycle(c) !== 'passe').sort((a, b) => PL.finCycle(b) - PL.finCycle(a))[0];
  const dates = mesObjectifs()
    .filter(o => Number(lire(o, 'echeance', 0)) > depart && !lire(o, 'abandonne', false) && !Number(lire(o, 'atteintLe', 0)))
    .sort((a, b) => Number(lire(a, 'echeance', 0)) - Number(lire(b, 'echeance', 0)));
  const ici = (/** @type {string} */ id) => construireSaison(racine, retour, id);
  const cible = dates.find(o => o.id === idObjectif) ?? dates.find(o => groupeDe(o) === 'saison') ?? dates[0];
  const tete = (/** @type {...import('../commun/dom.js').Enfant} */ ...corps) =>
    afficher(
      racine,
      h(
        'section.ecran',
        { 'data-nom': 'construire-saison' },
        h(
          'header.entete',
          h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'),
          h('div.titres', h('h1', K_.construireTitre))
        ),
        ...corps
      )
    );
  if (!cible) {
    tete(
      h(
        'div.contenu',
        h(
          'section.vide',
          h('strong', K_.choisirObjectif),
          h('span', K_.aucunObjectifDate),
          h(
            'button.btn.principal',
            { on: { click: () => ecrans.editeurObjectif(racine, () => construireSaison(racine, retour)) } },
            K_.nouvelTitre
          )
        )
      )
    );
    return;
  }
  // 1.9 (PR9) : tous les grands rendez-vous d'ici la fin ; celui qu'on a choisi en est toujours un
  const rdvs = mesDates().filter(r => r.jour > depart),
    parId = new Map(rdvs.map(r => [r.id, r]));
  const choisi = { id: cible.id, jour: minuit(Number(lire(cible, 'echeance', 0))) },
    grands = [choisi, ...rdvs.filter(r => r.importance === 'grand' && r.jour !== choisi.jour)].sort((a, b) => a.jour - b.jour);
  const dernier = grands[grands.length - 1];
  const nomRdv = (/** @type {string} */ i) => parId.get(i)?.titre || (i === cible.id ? titreDe(cible) : '') || T.rendezvous.uneDate;
  const ech = dernier.jour;
  const dispo = K.semainesJusqua(depart, ech);
  if (dispo < 1) {
    tete(h('div.contenu', h('section.vide', h('strong', titreDe(cible)), h('span', K_.tropCourt))));
    return;
  }
  const noms = K_.noms;
  const propose = RV.saisonVers(
    depart,
    grands,
    { ...noms, ...T.rendezvous.saison },
    { leger: monReglage('semainesGrand'), ecart: monReglage('ecartGrands') }
  );
  const lignes = propose.lignes;
  const zone = h('div.contenu');
  /** @param {string} i */
  const importanceDe = i => {
    const el = coffre.trouver(i);
    if (el)
      panneau(nomRdv(i), fermer => [
        choixImportance(String(lire(el, 'importance', '')), async k => {
          fermer();
          await changer(coffre.trouver(i) ?? el, { importance: k });
          ici(cible.id);
        })
      ]);
  };

  const dessiner = () => {
    const poses = K.poserSaison(lignes, depart);
    const total = lignes.reduce((n, x) => n + x.semaines, 0);
    const autres = mesObjectifs().filter(
      o => !grands.some(g => g.id === o.id) && Number(lire(o, 'echeance', 0)) && !lire(o, 'abandonne', false)
    );
    const conseils = K.conseilsSaison(lignes, depart, ech, autres);
    zone.replaceChildren(
      h(
        'section.carte',
        { style: 'gap:6px' },
        h('h2', K_.jusqua),
        h(
          'div.lignes.lignes-plates',
          h(
            'button.ligne',
            {
              'data-nom': 'objectif-saison',
              on: {
                click: () =>
                  panneau(K_.choisirObjectif, fermer => [
                    h(
                      'div.lignes',
                      ...dates.map(o =>
                        h(
                          'button.ligne',
                          {
                            'aria-pressed': String(o.id === cible.id),
                            on: {
                              click: () => {
                                fermer();
                                ici(o.id);
                              }
                            }
                          },
                          h('span.losange', '◆'),
                          h('span.lib', titreDe(o), h('span.petit', sousObjectif(o))),
                          h('span.val', { class: o.id === cible.id ? 'choisie' : '' }, o.id === cible.id ? '✓' : '›')
                        )
                      )
                    )
                  ])
              }
            },
            h('span.losange', '◆'),
            h(
              'span.lib',
              titreDe(cible),
              h('span.petit', date(choisi.jour, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }))
            ),
            h('span.fleche', { 'aria-hidden': 'true' }, '›')
          ),
          ...grands
            .filter(g => g.id !== cible.id)
            .map(g =>
              h(
                'button.ligne',
                { 'data-nom': 'autre-grand', on: { click: () => importanceDe(g.id) } },
                h('span.losange', '◆'),
                h(
                  'span.lib',
                  nomRdv(g.id),
                  h('span.petit', date(g.jour, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }))
                ),
                h('span.fleche', { 'aria-hidden': 'true' }, '›')
              )
            )
        ),
        rdvs.length > grands.length &&
          h(
            'button.btn',
            {
              'data-nom': 'plus-grand',
              on: {
                click: () =>
                  panneau(T.rendezvous.autreGrand, fermer => [
                    h('p.petit', { style: 'margin:0' }, T.rendezvous.autreGrandAide),
                    h(
                      'div.lignes',
                      ...rdvs
                        .filter(r => !grands.some(g => g.id === r.id))
                        .map(r =>
                          h(
                            'button.ligne',
                            {
                              on: {
                                click: async () => {
                                  fermer();
                                  await changer(coffre.trouver(r.id) ?? r.el, { importance: 'grand' });
                                  if (!lire(cible, 'importance', ''))
                                    await changer(coffre.trouver(cible.id) ?? cible, { importance: 'grand' });
                                  ici(cible.id);
                                }
                              }
                            },
                            h(
                              'span.lib',
                              r.titre || T.rendezvous.uneDate,
                              h('span.petit', date(r.jour, { weekday: 'short', day: 'numeric', month: 'long' }))
                            ),
                            h('span.val', '+')
                          )
                        )
                    )
                  ])
              }
            },
            T.rendezvous.plusGrand
          ),
        h('span.petit', K_.depuis(date(depart, { weekday: 'long', day: 'numeric', month: 'long' }), apres ? nomCycle(apres) : '', dispo))
      ),
      h(
        'section.carte',
        { style: 'gap:8px', 'data-nom': 'proposition' },
        h('h2', K_.proposition, h('span.petit', K_.nSemaines(total))),
        bandePhases(lignes.flatMap(x => Array(x.semaines).fill(x.phase))),
        h(
          'div.lignes.lignes-plates',
          ...poses.map((x, i) =>
            h(
              'div.ligne.ligne-saison',
              { class: x.phase },
              h(
                'span.lib',
                x.nom,
                h(
                  'span.petit',
                  K_.saisonDu(jourMois(x.debut), jourMois(x.fin - JOUR)),
                  grands.length > 1 ? ` · ${T.rendezvous.vers(nomRdv(String(lignes[i].vers ?? cible.id)))}` : ''
                )
              ),
              h(
                'button.btn.petit-btn',
                {
                  'aria-label': `${K_.moins} : ${x.nom}`,
                  disabled: x.semaines <= 1,
                  on: {
                    click: () => {
                      lignes[i].semaines--;
                      dessiner();
                    }
                  }
                },
                '−'
              ),
              h('b.nb-sem', String(x.semaines)),
              h(
                'button.btn.petit-btn',
                {
                  'aria-label': `${K_.plus} : ${x.nom}`,
                  on: {
                    click: () => {
                      lignes[i].semaines++;
                      dessiner();
                    }
                  }
                },
                '+'
              ),
              lignes.length > 1 &&
                h(
                  'button.btn.petit-btn',
                  {
                    'aria-label': `${K_.retirerLigne} : ${x.nom}`,
                    on: {
                      click: () => {
                        lignes.splice(i, 1);
                        dessiner();
                      }
                    }
                  },
                  '×'
                )
            )
          )
        ),
        h(
          'button.btn.tonal',
          {
            on: {
              click: () =>
                panneau(K_.ajouterLigne, fermer => [
                  h(
                    'div.lignes',
                    .../** @type {const} */ (['base', 'construction', 'realisation', 'decharge', 'respiration']).map(p =>
                      h(
                        'button.ligne',
                        {
                          on: {
                            click: () => {
                              lignes.splice(Math.max(0, lignes.length - 1), 0, {
                                vers: lignes.at(-1)?.vers,
                                nom: noms[p],
                                phase: p,
                                semaines: p === 'respiration' || p === 'decharge' ? 1 : 2
                              });
                              fermer();
                              dessiner();
                            }
                          }
                        },
                        h('span.lib', noms[p]),
                        h('span.val', '+')
                      )
                    )
                  )
                ])
            }
          },
          K_.ajouterLigne
        )
      ),
      propose.proches.length > 0
        ? h(
            'section.rappel',
            { 'data-nom': 'trop-proches' },
            ...propose.proches.map(([a, b, n]) => h('span', T.rendezvous.proches(nomRdv(a), nomRdv(b), n)))
          )
        : '',
      conseils.length > 0
        ? h(
            'section.rappel',
            { 'data-nom': 'conseil-saison' },
            h('b', K_.conseil),
            ...conseils.map(c =>
              h(
                'span',
                c.code === 'objectif'
                  ? K_.conseilObjectif(
                      titreDe(c.objectif),
                      jourMois(Number(lire(c.objectif, 'echeance', 0))),
                      c.semaine,
                      noms[/** @type {'base'} */ (c.phase)] ?? c.phase
                    )
                  : c.code === 'depasse'
                    ? K_.conseilDepasse(c.n)
                    : K_.conseilManque(c.n)
              )
            ),
            h('span.petit', K_.conseilFin)
          )
        : '',
      h('p.petit', { style: 'margin:0' }, K_.creerAide)
    );
  };
  dessiner();

  const creer = async () => {
    const poses = K.poserSaison(lignes, depart);
    await ensemble(async () => {
      for (const [i, x] of poses.entries()) {
        const vers = String(lignes[i].vers ?? cible.id),
          el = coffre.trouver(vers),
          sert = el?.type === 'objectif' ? [el.id] : el ? /** @type {string[]} */ (lire(el, 'objectifs', [])) : [];
        await ajouter('cycle', {
          nom: K_.nomCycle(x.nom, nomRdv(vers)),
          source: 'moi',
          coach: '',
          texteCoach: '',
          depart: 'zero',
          debut: x.debut,
          semaines: x.semaines,
          phases: Array(x.semaines).fill(x.phase),
          jours: {},
          objectif: '',
          objectifs: sert,
          filRouge: '',
          seances: {},
          exceptions: {},
          feux: [],
          termine: 0,
          aConstruire: true,
          bilan: ''
        });
      }
    });
    message(K_.cyclesCrees(poses.length));
    retour();
  };
  tete(
    zone,
    h(
      'div.bas',
      h('button.btn', { on: { click: retour } }, K_.annuler),
      h('button.btn.principal', { 'data-nom': 'creer-cycles', on: { click: creer } }, K_.creerCycles)
    )
  );
}
