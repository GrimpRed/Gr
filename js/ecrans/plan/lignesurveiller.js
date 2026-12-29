// Dans Ma journée (1.12) : une ligne dit ce qui est à surveiller et mène à Profil › Corps ; s'il n'y a rien pour le corps, elle dit les
// conseils d'entraînement et mène à Progrès. Jamais les deux, jamais la partie du corps.

import { T } from '../../textes.js';
import { h, picto, PICTOS } from '../commun/dom.js';
import { combienDe, sujetsDe } from './recos.js';

/**
 * @param {() => void} versCorps
 * @param {() => void} versConseils
 */
export function ligneSurveiller(versCorps, versConseils) {
  const corps = combienDe('corps'),
    n = corps || combienDe('entrainement');
  if (!n) return null;
  return h(
    corps ? 'button.ligne-surveiller' : 'button.ligne-semaine-passee.ligne-conseil',
    { 'data-nom': corps ? 'n-surveiller' : 'n-conseils', on: { click: corps ? versCorps : versConseils } },
    picto(corps ? PICTOS.alerte : PICTOS.cap, { taille: 18, trait: 2.2 }),
    h('span.lib', h('b', corps ? T.data.aSurveiller : T.data.conseils(n)), ` ${sujetsDe(corps ? 'corps' : 'entrainement')}`),
    h('b', String(n)),
    h('span.fleche', { 'aria-hidden': 'true' }, '›')
  );
}
