// Le repos continue quand on quitte l'écran de séance (1.12, CV7) : ce qui reste se lit dans ▶, et le bip sonne sur toutes les pages.

import { bip, sonVoulu } from '../../adaptateurs/son.js';
import { vibrer } from '../../adaptateurs/vibrer.js';
import { chrono } from '../../noyau/calculs.js';
import { seanceEnCours } from '../../session.js';
import { reposSonne, resteRepos, sonnerRepos } from './repos.js';

/**
 * Le temps qui reste, écrit « 1:23 » ; '' : aucun repos ; 'fini' : c'est à toi.
 * @param {string} id la séance
 */
export function reposQuiReste(id) {
  const reste = resteRepos(id);
  if (reste === null) return '';
  return reste > 0 ? chrono(Math.ceil(reste / 1000) * 1000) : 'fini';
}

/** Chaque seconde, hors de l'écran de séance (qui s'en occupe lui-même quand il est ouvert). */
export function suivreRepos() {
  const s = seanceEnCours();
  if (!s || document.querySelector('.ligne-repos')) return;
  const reste = resteRepos(s.id);
  if (reste === null || reste > 0 || reposSonne(s.id)) return;
  sonnerRepos(s.id);
  vibrer();
  if (sonVoulu()) bip();
}
