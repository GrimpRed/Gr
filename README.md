# Gᴿ

Le carnet de carrière d'un athlète (escalade d'abord). Tout reste sur le téléphone, chiffré et rangé par année ; pas de serveur, pas de compte.

## Contenu

- `app/` : l'app elle-même (ce qui est publié). Aucune bibliothèque : HTML, CSS et JavaScript seulement, plus les polices Inter et Bricolage Grotesque (licence OFL, dans `app/polices/`) et la liste française de mots BIP-39 pour la clé de secours (licence MIT, `app/js/noyau/LICENCE-liste-mots.txt`).
  - `js/noyau/` : modèle de données, identifiants, fusion (sans DOM).
  - `js/stockage/` : chiffrement (WebCrypto) et IndexedDB.
  - `js/adaptateurs/` : ce qui touche au téléphone (Face ID, thème). À remplacer seul pour une app native.
  - `js/ecrans/` : les écrans.
  - `js/textes.js` : tous les textes.
- `outils/construire.mjs` : écrit `app/sw.js` (hors ligne) et le zip de livraison.
- `tests/` : tests unitaires (`node:test`) et parcours dans Chrome (Playwright, Python).

## Commandes (outils de construction et de test, jamais dans l'app)

```
npm run types        # vérifie les types JSDoc
npm test             # tests unitaires
npm run parcours     # parcours dans Chrome + captures dans tests/captures/
npm run livrer       # tout, puis le zip dans livraison/
```

## Publier sur GitHub Pages (D10)

Seul le dossier `app/` est publié. Aucune donnée ne passe par GitHub : le dépôt ne contient que le code.

1. Utiliser le compte GitHub **réservé à l'app** (adresse mail dédiée).
2. Sécurité du compte : *Settings → Password and authentication* → ajouter une **passkey** (et un second facteur). Garder les codes de récupération hors du téléphone.
3. Dépôt **public** `gr` (D9 modifiée : à renommer depuis `grimpred` à la première version).
4. Y déposer le contenu du dossier `app/` (bouton *Add file → Upload files*), à la racine du dépôt.
5. *Settings → Pages* : *Deploy from a branch*, branche `main`, dossier `/ (root)`. L'adresse sera `https://<compte>.github.io/gr/`.
6. *Settings → Branches* : règle de protection sur `main` (pas de suppression, pas de « force push »).
7. *Settings → Notifications* : recevoir un mail à chaque publication, pour voir tout changement inattendu.
8. Sur l'iPhone : ouvrir l'adresse dans Safari → Partager → *Sur l'écran d'accueil*.

## Données en clair

Moi › ⋯ › Mes données › En clair : un zip avec un CSV par sorte (Excel belge) et `donnees.json` (format `gr-export`, version 1), documenté dans `LISEZMOI.txt` et dans `app/js/noyau/exportJson.js`.

La bibliothèque d'exercices et la reprise de Grimpe 9.01 reviennent avec les versions suivantes (0.2 et 0.3).
