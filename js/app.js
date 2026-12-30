// Démarrage : thème, service worker, puis ouverture (premier lancement),
// déverrouillage ou écran principal. Reverrouille après 5 min hors de l'app,
// jamais pendant une séance (D2).
// Q163 : la dernière erreur est notée dès le lancement

import './ecrans/branchements.js';
import './ecrans/outils/aide.js';
import { poserRideau } from './adaptateurs/rideau.js';
import * as theme from './adaptateurs/theme.js';
import { fermerTout, message } from './ecrans/commun/dom.js';
import { demarrer } from './ecrans/depart/ouverture.js';
import { rangerGrimpe } from './ecrans/depart/rangergrimpe.js';
import { ecranPanne } from './ecrans/depart/panne.js';
import { afficherPrincipal } from './ecrans/depart/principal.js';
import { creerCle } from './ecrans/depart/secours.js';
import { afficherVerrou } from './ecrans/depart/verrou.js';
import { proposer } from './ecrans/outils/entrainement.js';
import { chargerEtat, integrer } from './ecrans/outils/sauvegarde.js';
import { demanderEnCours } from './ecrans/seance/encours.js';
import { passagesDe } from './ecrans/seance/passages.js';
import { suivreRepos } from './ecrans/seance/reposfond.js';
import { aDemander, finAutomatique, finDe } from './noyau/calculs.js';
import { DEPARTS } from './noyau/entrainement.js';
import { nouvelId } from './noyau/ids.js';
import { ajouter, changer, chargerSession, fixerCarnet, seanceEnCours } from './session.js';
import { demanderPersistance, ecrireMeta } from './stockage/base.js';
import * as coffre from './stockage/coffre.js';
import { T } from './textes.js';

/** Q126 : délai de reverrouillage réglable (1, 5, 15 ou 30 min ; 5 par défaut). Réglage sans donnée personnelle. */
// Gᴿ 0.1 : le coffre est rangé par année (Q246).
const delaiReverrouillage = () => (Number(localStorage.getItem('gr-reverrouillage')) || 5) * 60 * 1000;

const racine = /** @type {HTMLElement} */ (document.getElementById('app'));

/** 1.5.2 (AU29b) : ce que l'iPhone photographie pour la liste des apps ouvertes. */
const rideau = poserRideau(coffre.estOuvert);

const actions = {
  // 1.5.2 : l'écran se vide tout de suite, sans attendre que celui du code soit prêt
  verrouiller: () => {
    fermerTout();
    coffre.fermer();
    racine.replaceChildren();
    void lancer();
  },
  // A9 : après « Tout effacer », l'écran d'accueil dit où retirer la passkey (le trousseau la garde)
  effacer: async () => {
    const m = await coffre.meta();
    await coffre.toutEffacer();
    theme.toutOublier();
    lancer({ passkeyARetirer: Boolean(m?.enveloppes.prf) });
  }
};

/** 1.7.2 (AC10) : si la base ne répond pas, un écran le dit. @param {unknown} e */
const panne = e => ecranPanne(racine, e);

const principal = () => ouvrirCarnet().catch(panne);

async function ouvrirCarnet() {
  await chargerSession();
  await chargerEtat();
  // Séance oubliée : arrêtée d'office 3 h après le dernier passage, à l'heure de ce passage (8/12/2026).
  const s = seanceEnCours();
  const fin = s ? finAutomatique(s, passagesDe(s.id)) : null;
  if (s && fin !== null) await changer(s, { ...finDe(s, fin), finAuto: true });
  await rangerGrimpe().catch(() => 0); // un rangement raté n'empêche jamais d'ouvrir le carnet
  afficherPrincipal(racine, 'carnet', actions);
  demanderEnCours(racine, versJournee);
}

const versJournee = () => afficherPrincipal(racine, 'carnet', actions);

/** @param {{passkeyARetirer?: boolean}} [o] */
const lancer = (o = {}) => demarrage(o).catch(panne);

/** @param {{passkeyARetirer?: boolean}} o */
async function demarrage(o) {
  theme.appliquerTaille();
  theme.appliquer(await theme.lire());
  if ((await coffre.etat()) === 'neuf') {
    await demarrer(
      racine,
      async (prenom, restaure, choixProfil) => {
        await demanderPersistance();
        if (restaure) {
          // nouveau téléphone : la sauvegarde ouverte devient le carnet (Q16)
          fixerCarnet('');
          try {
            await integrer(restaure.contenu, restaure.entropie, { neuf: true });
          } catch {
            // 1.7.2 (AC11) : rien n'a été gardé ; on repart de l'accueil, la sauvegarde peut se rouvrir
            await coffre.toutEffacer();
            await lancer();
            message(T.restaurer.rate, { long: true });
            return;
          }
          principal();
          return;
        }
        const carnet = nouvelId();
        await ecrireMeta('carnet', carnet);
        fixerCarnet(carnet);
        const mode = choixProfil?.entrainement ?? 'debute';
        await ajouter('profil', { prenom, discipline: choixProfil?.discipline ?? 'bloc', entrainement: mode, departs: DEPARTS[mode] });
        const debut = async () => {
          await principal();
          if (mode === 'coach') proposer(versJournee);
        }; // 1.9 (PR12)
        // clé de secours proposée tout de suite, jamais bloquante (rappel dans Plan sinon)
        creerCle(racine, { retour: debut, fini: debut, plusTard: debut });
      },
      o
    );
    return;
  }
  const m = await coffre.meta();
  if (m?.mode === 'sans' && (await coffre.ouvrirSans())) {
    principal();
    return;
  }
  await afficherVerrou(racine, principal, panne);
}

let cacheDepuis = 0;

document.addEventListener('visibilitychange', async () => {
  if (document.hidden) {
    cacheDepuis = Date.now();
    rideau.baisser();
    return;
  }
  // le rideau reste baissé tant qu'on ne sait pas s'il faut reverrouiller
  rideau.retenir(true);
  try {
    await auRetour();
  } finally {
    rideau.retenir(false);
  }
});

async function auRetour() {
  const m = await coffre.meta().catch(() => null); // 1.7.2 (AC10) : sans réponse de la base, on verrouille quand même
  if (!coffre.estOuvert()) return;
  // A4 (audit 0.7) : une séance oubliée s'arrête d'office (3 h après le dernier passage) avant de
  // décider du verrou ; sinon elle empêcherait pour toujours de reverrouiller.
  const s = seanceEnCours();
  const fin = s ? finAutomatique(s, passagesDe(s.id)) : null;
  if (s && fin !== null) await changer(s, { ...finDe(s, fin), finAuto: true });
  // 1.5.1 (AU1) : une séance où rien n'est noté depuis plus de 3 h ne garde plus l'app ouverte : on verrouille, et la
  // question « Toujours en cours ? » se pose une fois l'app rouverte.
  const ouverte = seanceEnCours(),
    question = Boolean(ouverte && aDemander(ouverte, passagesDe(ouverte.id)));
  if (m?.mode !== 'sans' && (!ouverte || question) && Date.now() - cacheDepuis > delaiReverrouillage()) {
    actions.verrouiller();
    return;
  }
  if (question) demanderEnCours(racine, versJournee);
  // 1.7.2 (AC5) : arrivé dans un autre fuseau, l'app relit les jours ; un écran où l'on écrit n'est pas redessiné
  else if (coffre.suivreFuseau() && !ouverte && document.querySelector('nav.onglets') && !document.querySelector('.panneau')) versJournee();
}

// 1.12 (CV7) : le repos sonne sur toutes les pages, tant que le carnet est ouvert
setInterval(() => {
  if (coffre.estOuvert()) suivreRepos();
}, 1000);

// 1.5.1 (AU6) : une écriture refusée se dit, au lieu de ne rien faire
window.addEventListener('gr-pas-enregistre', () => message(T.pasEnregistre, { long: true }));

matchMedia('(prefers-color-scheme: dark)').addEventListener('change', async () => theme.appliquer(await theme.lire()));

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  // 1.5.1 (AU10) : quand une nouvelle version a fini d'arriver, l'app le dit ; elle s'ouvre au prochain lancement
  const dejaLa = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener(
    'controllerchange',
    () => {
      if (dejaLa) message(T.nouvelleVersion, { long: true });
    },
    { once: true }
  );
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

lancer();
