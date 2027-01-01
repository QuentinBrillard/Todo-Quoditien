# Contexte de reprise — Memento

Dernière mise à jour : 30 décembre 2026.

Ce document sert de passation pour une autre session ChatGPT ou un autre développeur. Lire ce fichier avant de poursuivre les modifications.

## Projet

- Application mobile **Memento**.
- Dépôt GitHub : `QuentinBrillard/Todo-Quoditien`.
- Branche de travail : `main`.
- Expo owner : `krazzz`.
- Expo slug : `todo-quotidien`.
- Expo project ID : `1babeeab-60d6-4042-bff8-410a7c673377`.
- Stack : Expo SDK 54, React Native 0.81.5, React 19.1, TypeScript, Expo Router, SQLite local.
- Les données utilisateur sont stockées localement dans SQLite ; ne pas modifier la stratégie de persistance sans demande explicite.

## Consignes impératives

1. **Ne jamais lancer un build Expo sans demande explicite de l'utilisateur.** Il dispose d'un quota limité.
2. Ne jamais publier sur un store sans demande explicite.
3. Ne pas prétendre qu'un build compile ou fonctionne sans vérification réelle.
4. L'utilisateur travaille principalement depuis un téléphone Android et souhaite que les modifications soient poussées directement sur GitHub.
5. Conserver les fonctionnalités et la navigation existantes lors des retouches visuelles, sauf demande contraire.
6. Répondre en français, de manière concise.

## Identité visuelle demandée

L'utilisateur a choisi :
- Style général : moderne et minimaliste.
- Éléments graphiques : illustrations.
- Palette : bleu doux.

L'écran Aujourd'hui a reçu une première illustration composée en React Native (soleil, nuages, collines) avec la date intégrée. L'utilisateur a ensuite précisé qu'il ne voulait **pas que l'illustration soit dans une boîte**. Le fond et les coins arrondis du conteneur ont donc été retirés : l'illustration doit se fondre directement dans le fond de l'écran.

Écrans dont la palette bleu doux a été harmonisée :
- `app/(tabs)/index.tsx` (Aujourd'hui)
- `app/(tabs)/agenda.tsx` (Agenda)
- `app/(tabs)/lists.tsx` (Espaces)
- `src/components/ProfileMenu.tsx` (menu profil)

## Dernières modifications GitHub

- Palette bleu doux : commits `aea3d4d`, `fb36f75`, `cee7cd7`, `5b82cc9`.
- Illustration avec date sur Aujourd'hui : commit `326f5ea`.
- Retrait du fond/encadrement de l'illustration : commit `06ea501`.
- Toujours vérifier l'état actuel de `main` avant de modifier : d'autres commits peuvent avoir été ajoutés depuis.

## Build Expo récent

L'utilisateur a explicitement demandé un build après la première version de l'illustration :
- Build ID : `c6900049-1b88-47ba-847b-d42d1d047323`.
- Plateforme : Android.
- Profil : `preview` (APK).
- Branche : `main`.
- Au lancement, le build était en file d'attente.
- Ce build a été lancé **avant** le commit `06ea501` qui retire l'encadrement de l'illustration. Il ne contient donc pas cette dernière correction.
- Vérifier son statut via Expo avant de dire qu'il est terminé.
- Ne pas relancer un build sans demande explicite.

Un ancien APK version 1.0.2 avait affiché sur le téléphone « App not installed as package appears to be invalid ». Cause non déterminée. Ne pas supposer que le problème est résolu.

## Demande fonctionnelle encore ouverte : ordre des événements

L'utilisateur a choisi l'ordre d'affichage :
1. Événements personnels (`source = 'personal'`).
2. Événements français (`source = 'french'`).
3. Vacances scolaires (`source = 'school'`).

Ce tri est implémenté dans `src/database.ts` pour les deux requêtes : `getEventsForDay` (Aujourd'hui) et `getEventsForMonth` (Agenda). Dans Agenda, le tri conserve la date en premier, puis applique la priorité de source au sein de chaque date. Ordre SQL : `CASE source WHEN 'personal' THEN 0 WHEN 'french' THEN 1 WHEN 'school' THEN 2 ELSE 3 END`, puis heure et titre. Commit d'implémentation : `e3c7fe7`.

## Fichiers principaux

- `app/(tabs)/index.tsx` : écran Aujourd'hui, date/illustration, mantra, agenda du jour, tâches.
- `app/(tabs)/agenda.tsx` : calendrier et événements.
- `app/(tabs)/lists.tsx` : Espaces (listes, tableaux, comptes).
- `src/components/ProfileMenu.tsx` : bouton profil et menu latéral.
- `src/database.ts` : SQLite, tâches, événements, requêtes de tri, migrations.
- `app/_layout.tsx` : providers SQLite et navigation globale.
- `app.json` et `eas.json` : configuration Expo et profils de build.

## Autres éléments techniques à préserver

- Identifiant Android : `fr.monquotidien.app` (ne pas le changer, pour préserver le chemin de mise à jour et les données locales).
- Slug Expo : `todo-quotidien`.
- Nom affiché : Memento.
- Profil de build preview configuré pour générer un APK Android.
- L'application inclut Bonjour/Bonne nuit, tâches reportées, agenda, événements récurrents, modèles de types d'événements, notifications, listes/espaces et profils.

## Refonte de l’écran Espaces — 30 décembre 2026

L'utilisateur a validé une direction « entrepôt personnel » : illustration d'un entrepôt avec étagères, boîtes/cartons et compartiments représentant listes, tableaux et comptes. Il a aussi demandé que le bouton « Nouveau compte » ne prenne plus trop de place et que listes, comptes et tableaux soient mélangés dans une seule liste en dessous.

Implémentation poussée dans `app/(tabs)/lists.tsx` :
- En-tête « Mes espaces » avec sous-titre plus court.
- Illustration d'entrepôt construite en React Native (étagères, cartons typés par icônes, lampe et plante), sans asset externe.
- Trois raccourcis de création de taille identique, dont « Nouveau compte » compact.
- Recherche conservée.
- Filtres horizontaux Tous / Listes / Tableaux / Comptes avec compteurs.
- Liste unifiée de cartes avec badge de type, métadonnées et actions existantes de renommage/suppression.
- État vide illustré.
- Navigation, destinations, stockage SQLite et fonctionnalités existantes conservés.

Commits : `d9b4c48` (refonte initiale), `33e454c` (correction des styles/actions). Aucun build Expo n'a été lancé après ces modifications.

## Refonte de l’écran Agenda — 30 décembre 2026

À la demande de l'utilisateur, l'écran Agenda a été harmonisé avec Aujourd'hui et Espaces, sur la base de la maquette validée :
- Marque Memento en haut, accès aux modèles d'événements et profil conservés.
- Titre Agenda et sous-titre « Organise tes journées sereinement ».
- Illustration de calendrier en React Native (calendrier, cases cochées, feuillage abstrait), sans asset image externe.
- Carte mensuelle blanche, bordure bleu pâle, boutons de navigation plus doux.
- Cartes d'événements enrichies d'un pictogramme par type : école/vacances, fête française, événement personnel.
- Couleurs de catégories conservées et tâches associées / édition / suppression inchangées.

Commit : `0b0d8fb`. Aucun build Expo lancé après cette modification. Vérifier visuellement et tester les interactions dans Expo Go ou un build ultérieur uniquement si l'utilisateur le demande.

## Revue de build — 30 décembre 2026

Le build preview Android `3a1bb7f9-3884-4d5f-a2ab-5c846e4d7697` a échoué pendant `EAGER_BUNDLE` (Metro), pas pendant Gradle ou la signature. Cause précise dans les logs : syntaxe TypeScript invalide dans `src/database.ts:275`, car la requête SQL `CASE source WHEN 'personal'...` était entourée d'apostrophes JS simples sans échapper les apostrophes SQL.

Correction poussée dans le commit `ad7e678` : chaînes SQL de `getEventsForDay` et `getEventsForMonth` passées en chaînes JS à guillemets doubles, afin de conserver les littéraux SQL simples et le tri attendu (personnel, français, scolaire). Le nouveau build preview Android a été relancé : `fc5ae88f-6573-4673-bf05-d498a93ea2c6`. Vérifier son statut et ses logs avant d'annoncer le résultat.

## Correctif Agenda — sélection d’un jour hors mois (30 décembre 2026)

L'utilisateur a constaté que le même 1er janvier affichait un nombre d'événements différent selon la vue (mois de décembre ou janvier). Cause identifiée : la grille affiche les jours du mois précédent/suivant, mais le tap sur un jour adjacent ne changeait que `selectedDate`, pas `month`. `getEventsForMonth` charge les événements selon le mois affiché ; la sélection du 1er janvier depuis la grille de décembre conservait donc les données de décembre et manquait les événements du 1er janvier.

Correction dans `app/(tabs)/agenda.tsx` : au tap d'un jour dont `inMonth === false`, on met aussi `month` au mois de la date sélectionnée. Le refresh recharge alors les événements du bon mois. Commit : `a0f6403`. Pas de build lancé pour ce correctif.

## Priorités des tâches — 30 décembre 2026

Fonctionnalité demandée :
- Priorité automatique : une tâche liée à un événement est prioritaire le jour où la date de début de l'événement correspond au jour affiché.
- Priorité manuelle : checkbox « Prioritaire » dans la fiche de tâche.
- Les tâches prioritaires ouvertes apparaissent en rouge et en tête de la liste Aujourd'hui. Les tâches terminées restent après les tâches ouvertes.

Implémentation poussée :
- `src/database.ts` : ajout de `tasks.is_priority` avec migration additive (défaut 0), index, fonction `setTaskPriority`, champs priorité dans `getTaskById`, calcul de `auto_priority` et tri dans `getTasksForToday`.
- `app/task/[id].tsx` : case à cocher « Prioritaire », sauvegardée avec la tâche.
- `app/(tabs)/index.tsx` : cartes et titres rouges, fanion sur les tâches prioritaires.

Commits : `dadb450`, `1207e43`, `c22db71`. Aucun build Expo lancé. Vérifier compilation et migration sur le prochain test/build demandé.

## Refonte de l'écran Bonjour en deux étapes — 31 décembre 2026

Demande : améliorer l'écran Bonjour et le diviser en deux écrans/étapes.

Implémentation dans `app/bonjour.tsx` (commit `62a3f81`, puis ajustement typographique) :
- Étape 1 « Bonjour ! » : date, indicateur 1/2, progression, bilan d'hier avec statistiques terminées/à reporter, liste des tâches d'hier et message positif. CTA « Découvrir ma journée ».
- Étape 2 « En route ! » : indicateur 2/2, tâches reportées avec animation, aperçu des tâches du jour (4 premières + indication du reste), aperçu de l'agenda (3 premiers événements), mantra, boutons Retour et C'est parti.
- Palette harmonisée au bleu doux de Memento (#247FA8, fonds bleu pâle), cartes et hiérarchie visuelle modernisées.
- Le report des tâches et l'ouverture du cycle Bonjour restent dans le useEffect initial ; changer d'étape ne relance pas le report.

Pas de build lancé pour cette modification. À vérifier : navigation étape 1/2, données d'hier, report, agenda, mantra, retour puis entrée dans Aujourd'hui.

## Délai d’apparition des tâches récurrentes — 1er janvier 2027

Demande : pouvoir régler combien de jours avant la date de chaque événement récurrent une tâche associée doit apparaître dans Aujourd’hui.

Implémentation poussée :
- `src/database.ts` : ajout de `lead_days` aux modèles de tâches récurrentes avec migration SQLite additive ; ajout de `updateRecurringEventTaskTemplateLeadDays` ; création des tâches avec une date de début calculée à partir de la date de l’occurrence moins le délai, plafonnée à aujourd’hui si la date calculée est déjà passée.
- `app/event-series/[id].tsx` : réglage du délai à la création d’une tâche commune ; chaque tâche existante dispose de boutons -/+ pour régler de 0 à 365 jours avant l’événement. Les tâches ouvertes des occurrences à venir sont mises à jour lors du changement. Les tâches terminées ne sont pas modifiées.
- Valeur par défaut : 0 jour (le jour de l’événement).

Commits : `4750de3` (base de données), `780ec45` (interface). Aucun build lancé. À vérifier : migration sur appareil, apparition à J-N, changement de délai sur tâches déjà créées et non terminées, récurrences passées.
