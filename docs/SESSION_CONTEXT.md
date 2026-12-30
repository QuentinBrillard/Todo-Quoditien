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

L'utilisateur a signalé :
> Les vacances et les évènements français apparaissent en dernier dans aujourd'hui et dans l'agenda.

Le code actuel charge :
- Aujourd'hui via `getEventsForDay` dans `src/database.ts`, SQL actuel : `ORDER BY start_time, title`.
- Agenda via `getEventsForMonth` dans `src/database.ts`, SQL actuel : `ORDER BY date, start_time, title`.
- `app/(tabs)/agenda.tsx` filtre ensuite les événements du jour sélectionné via `selectedEvents`.

L'assistant a demandé à l'utilisateur quel ordre il souhaite :
- événements personnels d'abord, puis vacances scolaires et événements français ;
- ou vacances et événements français d'abord, puis événements personnels.

**L'utilisateur n'a pas encore répondu à cette question.** Ne pas inventer le nouvel ordre. Reprendre en lui demandant cette préférence, ou attendre sa réponse. Puis implémenter un tri cohérent dans les deux écrans, idéalement centralisé dans les requêtes SQL ou un comparateur commun, en distinguant clairement les sources/types existants (`source`, `category`) après inspection des valeurs réellement utilisées dans `src/database.ts`.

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
