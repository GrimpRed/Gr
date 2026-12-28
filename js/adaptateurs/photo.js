// Une photo pour Moi (Gᴿ 1.5.1, toile page 30, N5) : choisie dans la photothèque, coupée au carré, réduite à 256 px et
// réécrite par l'app. Le fichier d'origine et ses informations (lieu, date, appareil) ne sont pas gardés.

const COTE = 256;

/** @returns {Promise<string|null>} l'image réduite en « data: » ; '' si elle est illisible ; null si on annule */
export function choisirPhoto() {
  return new Promise(ok => {
    const i = document.createElement('input');
    i.type = 'file';
    i.accept = 'image/*';
    i.style.display = 'none';
    i.addEventListener('change', async () => {
      const f = i.files?.[0];
      i.remove();
      ok(f ? await reduire(f) : null);
    });
    i.addEventListener('cancel', () => {
      i.remove();
      ok(null);
    });
    document.body.appendChild(i);
    i.click();
  });
}

/** @param {File} f */
async function reduire(f) {
  const url = URL.createObjectURL(f);
  try {
    const im = new Image();
    im.src = url;
    await im.decode();
    const c = document.createElement('canvas'),
      x = c.getContext('2d'),
      l = im.naturalWidth,
      h = im.naturalHeight,
      m = Math.min(l, h);
    if (!x || !m) return '';
    c.width = COTE;
    c.height = COTE;
    x.drawImage(im, (l - m) / 2, (h - m) / 2, m, m, 0, 0, COTE, COTE);
    const v = c.toDataURL('image/jpeg', 0.82);
    return v.startsWith('data:image/jpeg') ? v : '';
  } catch {
    return '';
  } finally {
    URL.revokeObjectURL(url);
  }
}
