# FIT STUDIO

Studio personnel de composition d’outfits à partir de son vrai dressing. PWA web/PWA, privé par conception : aucune inscription, aucun serveur de données ni API externe, les photos et tenues sont conservées dans IndexedDB sur le navigateur utilisé.

## Démarrer

Node.js 20.11+ (24 recommandé).

```sh
npm start
```

Ouvrir http://localhost:4173. Pour l’installation Android et le fonctionnement hors connexion sur un téléphone, servir le site via HTTPS. Le serveur fourni sert uniquement les ressources de l’application.

## Utilisation

1. Dans **Dressing**, importer ses photos (une ou plusieurs à la fois). Confirmer leurs informations et leur disponibilité. Aucune tenue factice n’est initialement enregistrée.
2. Dans **Studio**, renseigner l’occasion, le style, les catégories et éventuellement imposer des sneakers. Le moteur génère jusqu’à cinq tenues distinctes.
3. Depuis chaque pièce : verrouiller, changer, ou partir d’elle depuis le dressing. Comparer les résultats, sauvegarder et exporter en PNG.
4. Dans **Collection**, retrouver les tenues enregistrées. Les sauvegardes influencent légèrement le classement.
5. Exporter une sauvegarde JSON régulièrement ; les données sont locales à chaque appareil/profil navigateur et ne se synchronisent pas.

## Vérification

```sh
npm test
```

Le moteur de classement est déterministe et sans dépendances. Les scores sont des estimations heuristiques, et non une mesure scientifique. La recherche est bornée pour rester réactive.

## Périmètre et limites de la première version

- Pas de service payant ni d’envoi de photos.
- La couleur est estimée depuis le centre de la photo, à confirmer. Vérifier les catégories suggérées et les couleurs.
- Le rendu est une composition de photos, pas une simulation portée.
- La météo, le planning hebdomadaire, le dialogue libre, le détourage IA, le try-on, les intégrations d’URL produit et la synchronisation multi-appareils sont à développer.
- L’import de sauvegarde fusionne le dressing, sans supprimer les pièces locales.
- Le site peut être servi statiquement ; le code public du dépôt ne contient aucune photo personnelle.

## V0.2
Le styliste local interprète des commandes simples en français (« soirée avec un jogging », « sans veste », « TN Atlanta », « full black ») et conserve les verrous actifs. Les palettes sont des préférences. Ce moteur à règles ne comprend pas les demandes libres complexes. Les noms de fichiers suggèrent une catégorie. Le détourage optionnel s'applique aux fonds unis contrastés et permet de restaurer la photo redimensionnée. L'import JSON récupère également les tenues et préférences. Tester avec Node 24, puis lancer le parcours mobile via GitHub Actions.

## V0.3
Le Studio propose des croquis assis et debout en plus du mode à plat. Le PNG reprend la vue sélectionnée. Les croquis donnent une approximation des couleurs et volumes, sans simuler les détails, les logos ou la taille réelle. Les commandes « change le haut », « remplace le bas par un jogging » et « enlève la veste » préservent les autres pièces et les verrous.

## V0.4
Dans Dressing, « Associer des photos » relie un lot de fichiers aux fiches sans image. Un nom descriptif permet une suggestion si deux mots ou plus désignent une seule fiche. Vérifier les choix et valider. « Créer depuis des photos » reste réservé aux nouvelles pièces.

Semaine planifie les sept prochains jours à partir des filtres du Studio. Le planning conserve les tenues valides, privilégie les pièces moins utilisées et autorise les répétitions si nécessaire. Changer remplace uniquement le jour sélectionné dans un planning complet. Les dates et identifiants sont enregistrés localement et inclus dans la sauvegarde JSON.
