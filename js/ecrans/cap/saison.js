// La fiche d'une saison : ses objectifs, ses cycles, son bilan.

import * as K from '../../noyau/cap.js';
import { date, jourMois, joursEntre, minuit } from '../../noyau/dates.js';
import { lire } from '../../noyau/modele.js';
import * as PL from '../../noyau/plan.js';
import { ajouter, changer } from '../../session.js';
import { T } from '../../textes.js';
import { nomCycle } from '../commun/activite.js';
import { afficher, h, message, panneau } from '../commun/dom.js';
import { mesBilans, mesCycles, moisSaison, monProfil } from '../commun/mesdonnees.js';
import { roue } from '../commun/roue.js';
import { ecrans } from '../registre.js';
import { barre, butDeSaison, contexte, nomSaison, objectifsDeSaison, titreDe } from './capcommun.js';
import { dessinChemin } from './chemin.js';

const K_ = T.cap;

/** L'objectif touché dans le dessin, gardé tant que l'app tourne. */
const etat = { saison: 0, choisi: '' };

/** @param {HTMLElement} racine @param {number} nom @param {() => void} retour */
export function ficheSaison(racine, nom, retour) {
  const m = moisSaison(),
    s = K.saisonNommee(nom, m),
    x = contexte(),
    auj = Date.now(),
    ici = () => ficheSaison(racine, nom, retour);
  const objs = objectifsDeSaison(s),
    but = butDeSaison(s),
    av = but ? K.avancement(but, x) : null,
    jourDe = (/** @type {import('../../noyau/modele.js').Element} */ o) => minuit(Number(lire(o, 'echeance', 0))),
    dates = [...new Set(objs.map(jourDe))].sort((a, b) => a - b),
    choisi = etat.saison === nom ? objs.find(o => o.id === etat.choisi) : undefined,
    cycles = K.cyclesDeSaison(mesCycles(), s);
  const bilan = mesBilans().find(b => Number(lire(b, 'saison', 0)) === nom && String(lire(b, 'horizon', 'saison')) === 'saison');
  const moisFin = date(new Date(new Date(s.fin).getFullYear(), new Date(s.fin).getMonth() - 1, 1).getTime(), { month: 'long' }),
    reste = Math.max(0, Math.ceil(joursEntre(auj, s.fin) / 7));
  const ligne = (
    /** @type {string} */ t,
    /** @type {string} */ sous,
    /** @type {() => void} */ f,
    /** @type {Record<string, string>} */ a = {},
    quand = ''
  ) =>
    h(
      'button.ligne',
      { ...a, on: { click: f } },
      h('span.lib', t, sous && h('span.petit', sous)),
      quand && h('span.petit.quand-ligne', quand),
      h('span.fleche', { 'aria-hidden': 'true' }, '›')
    );
  afficher(
    racine,
    h(
      'section.ecran',
      { 'data-nom': 'fiche-saison', 'data-ecran': `saison:${nom}` },
      h(
        'header.entete',
        h('button.icone', { 'aria-label': T.retour, on: { click: retour } }, '‹'),
        h('h1', K_.ficheSaison(nomSaison(nom)))
      ),
      h(
        'div.contenu',
        but &&
          av &&
          h(
            'button.carte-obj-tete.but-saison',
            { on: { click: () => ecrans.ficheObjectif(racine, but.id, ici) } },
            h('span.sur-nuit', K_.monBut),
            h('b.titre-jour', titreDe(but)),
            av.evalue && barre(av.part, 'nuit'),
            h(
              'span.sous-jour',
              [
                av.criteres.length === 1
                  ? av.criteres[0].compte
                  : av.evalue
                    ? `${av.criteres.filter(c => c.atteint).length} / ${av.criteres.length}`
                    : '',
                s.fin > auj && s.debut <= auj ? K_.encoreSemaines(reste) : ''
              ]
                .filter(Boolean)
                .join(' · ')
            )
          ),
        h(
          'section.carte',
          { 'data-nom': 'objectifs-saison' },
          h('h2', K_.chemin.saison),
          objs.length
            ? dessinChemin({
                etapes: dates.map(t => ({ cle: String(t), quand: h('span', jourMois(t)), objectifs: objs.filter(o => jourDe(o) === t) })),
                x,
                aujourdhui: s.fin > auj && s.debut <= auj ? dates.filter(t => t < minuit(auj)).length : -1,
                choisi: etat.saison === nom ? etat.choisi : '',
                choisir: id => {
                  Object.assign(etat, { saison: nom, choisi: id });
                  ici();
                }
              })
            : h('p.aide', K_.aucunDate),
          objs.length > 0 && !choisi && h('span.petit', K_.chemin.aideSaison),
          choisi &&
            h(
              'div.lignes.lignes-plates',
              ligne(
                titreDe(choisi),
                K_.etats[K.etatObjectif(choisi, x)],
                () => ecrans.ficheObjectif(racine, choisi.id, ici),
                { 'data-nom': 'objectif-date' },
                jourMois(jourDe(choisi))
              )
            )
        ),
        h(
          'section.carte',
          { style: 'gap:4px', 'data-nom': 'cycles-saison' },
          h('h2', K_.cyclesSaison, h('span.petit', String(cycles.length))),
          cycles.length
            ? h(
                'div.lignes.lignes-plates',
                ...cycles.map(c => {
                  const g = PL.genreCycle(c),
                    n = Number(lire(c, 'semaines', 0));
                  return ligne(
                    nomCycle(c),
                    [
                      lire(c, 'aConstruire', false)
                        ? K_.aConstruire(n)
                        : g === 'encours'
                          ? K_.enCours
                          : g === 'passe'
                            ? K_.fait
                            : K_.aVenir,
                      lire(c, 'bilan', '') ? K_.bilanEcritCourt : ''
                    ]
                      .filter(Boolean)
                      .join(' · '),
                    () => ecrans.ficheCycle(racine, c.id, ici),
                    { 'data-nom': lire(c, 'aConstruire', false) ? 'cycle-a-construire' : 'cycle-saison' },
                    jourMois(Number(lire(c, 'debut', 0)))
                  );
                })
              )
            : h('p.aide', K_.aucunCycleSaison)
        ),
        h(
          'section.carte',
          { style: 'gap:4px', 'data-nom': 'bilans' },
          h('h2', K_.bilans),
          h(
            'div.lignes.lignes-plates',
            ligne(
              K_.ficheSaison(nomSaison(nom)),
              bilan ? K_.bilanEcrit(jourMois(Number(lire(bilan, 'date', 0)))) : s.fin <= auj ? K_.bilanAEcrire : K_.bilanAFaire(moisFin),
              () => ecrireBilanSaison(nom, ici),
              { 'data-nom': 'bilan-saison' }
            )
          ),
          bilan && h('span', { style: 'white-space:pre-line;line-height:1.45' }, String(lire(bilan, 'texte', '')))
        ),
        s.fin > auj &&
          h(
            'button.btn.ajout',
            { 'data-nom': 'construire-saison', on: { click: () => ecrans.construireSaison(racine, ici) } },
            K_.construire
          ),
        h(
          'section.carte',
          { style: 'gap:6px' },
          h('h2', K_.autresSaisons),
          h(
            'button.ligne',
            { on: { click: () => reglerDebutSaison(ici) } },
            h('span.lib', K_.debutSaison, h('span.petit', K_.debutSaisonAide)),
            h('span.val', date(new Date(2026, m - 1, 1).getTime(), { month: 'long' })),
            h('span.fleche', { 'aria-hidden': 'true' }, '›')
          ),
          ligne(K_.saisonAvant, nomSaison(nom - 1), () => ficheSaison(racine, nom - 1, retour), { 'data-nom': 'saison-avant' }),
          ligne(K_.saisonApres, nomSaison(nom + 1), () => ficheSaison(racine, nom + 1, retour), { 'data-nom': 'saison-apres' })
        )
      )
    )
  );
}

/** Le mois où commence une saison (Q267.4). @param {() => void} apres */
function reglerDebutSaison(apres) {
  const mois = Array.from({ length: 12 }, (_, i) => ({ v: i + 1, t: date(new Date(2026, i, 1).getTime(), { month: 'long' }) }));
  roue(K_.reglerDebut, [{ valeurs: mois, choix: moisSaison() }], async ([v]) => {
    const p = monProfil();
    if (p) await changer(p, { debutSaison: Number(v) });
    else await ajouter('profil', { debutSaison: Number(v) });
    apres();
  });
}

/** Le bilan écrit d'une saison. @param {number} nom @param {() => void} apres */
function ecrireBilanSaison(nom, apres) {
  const b = mesBilans().find(x => Number(lire(x, 'saison', 0)) === nom && String(lire(x, 'horizon', 'saison')) === 'saison');
  panneau(K_.ecrireBilan(nom), fermer => {
    const t = /** @type {HTMLTextAreaElement} */ (h('textarea.texte', { rows: 7, maxlength: 4000, 'aria-label': K_.ecrireBilan(nom) }));
    t.value = b ? String(lire(b, 'texte', '')) : '';
    return [
      h('p.petit', { style: 'margin:0' }, K_.bilanQuestions),
      t,
      h(
        'button.btn.principal',
        {
          on: {
            click: async () => {
              const v = { texte: t.value.trim(), date: Date.now() };
              if (b) await changer(b, v);
              else await ajouter('bilan', { horizon: 'saison', saison: nom, ...v });
              fermer();
              message(K_.bilanEnregistre);
              apres();
            }
          }
        },
        T.enregistrer
      )
    ];
  });
}
