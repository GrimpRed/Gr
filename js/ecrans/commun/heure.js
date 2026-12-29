// Une heure écrite en grand : les « : » remontés au milieu des chiffres, la police les pose trop bas (1.12, B36).

/** @param {string} t @returns {DocumentFragment} */
export function heureCentree(t) {
  const f = document.createDocumentFragment();
  for (const x of String(t).split(/(:)/)) {
    if (x !== ':') {
      f.append(x);
      continue;
    }
    const s = document.createElement('span');
    s.className = 'deux-points';
    s.textContent = x;
    f.append(s);
  }
  return f;
}
