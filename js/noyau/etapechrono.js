// Une étape comptée en secondes ou en minutes règle le minuteur (1.12, CV6) : « 3 × 30 s, 30 s de repos ». Pas clair : rien n'est deviné.

const DUREE = '(\\d{1,3})\\s*(min|sec|s)\\b(?:\\s*(\\d{1,2})(?:\\s*s\\b)?(?!\\s*(?:×|x|min)))?';

const REPOS = '(?:repos|pause|récup\\S*)';

/** « 20 à 30 s », « 2 × 20 s par côté » : on ne sait pas quoi régler. */
const FLOU = /\d\s*(?:à|ou|-|–)\s*\d+\s*(?:min|sec|s\b)|(?:^|\s)par\s|chaque|côté/i;

const secondes = (/** @type {string} */ n, /** @type {string} */ unite, /** @type {string|undefined} */ reste) =>
  unite.toLowerCase() === 'min' ? Number(n) * 60 + Number(reste || 0) : Number(n);

/**
 * @param {string} etape
 * @returns {import('./minuteur.js').Reglage|null}
 */
export function chronoDe(etape) {
  let t = String(etape).replace(/«[^»]*»/g, ' ');
  if (FLOU.test(t)) return null;
  let pause = 0;
  // « 30 s de repos », puis « repos 30 s »
  for (const modele of [`${DUREE}\\s*(?:de\\s+)?${REPOS}`, `${REPOS}\\s*(?:de\\s+|:\\s*)?${DUREE}`])
    if (!pause)
      t = t.replace(new RegExp(modele, 'i'), (_, n, u, r) => {
        pause = secondes(n, u, r);
        return ' ';
      });
  const l = [...t.matchAll(new RegExp(DUREE, 'gi'))];
  if (l.length !== 1) return null;
  const [, n, u, r] = l[0],
    series = /(\d{1,2})\s*[×x]\s*$/i.exec(t.slice(0, l[0].index)),
    travail = secondes(n, u, r);
  if (!travail) return null;
  // des séries sans repos écrit : une seule à la fois, le repos n'est pas inventé
  return { travail, pause: series ? pause : 0, series: series && pause ? Number(series[1]) : 1 };
}
