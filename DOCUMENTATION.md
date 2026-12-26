# Mon quotidien — Documentation complète

> Documentation fonctionnelle et technique basée sur le code présent sur la branche `main` au 26 décembre 2026. Les limites connues sont indiquées à la fin.

## 1. Présentation

**Mon quotidien** est une application mobile personnelle de gestion des tâches et de l'agenda. Elle aide à organiser la journée, suivre les tâches accomplies, préparer le lendemain et conserver un historique local.

L'application est développée avec **React Native**, **Expo SDK 54**, **Expo Router** et **SQLite**. Les données sont stockées sur l'appareil : il n'y a actuellement ni compte utilisateur, ni serveur applicatif, ni synchronisation cloud.

- Nom : Mon quotidien
- Identifiant Android : `fr.monquotidien.app`
- Identifiant iOS : `fr.monquotidien.app`
- Version déclarée : `0.3.0`
- Navigation : Expo Router
- Base locale : `mon-quotidien.db`

## 2. Fonctionnalités utilisateur

### 2.1 Écran « Aujourd'hui »

L'écran principal présente la journée courante :
- Date du jour, formatée en français.
- Mantra quotidien.
- Progression des tâches terminées (compteur et barre de progression).
- Liste des tâches du jour.
- Ajout rapide d'une tâche.
- Action pour cocher ou décocher une tâche.
- Accès au détail d'une tâche en touchant son intitulé.
- Suppression d'une tâche.
- Bouton **Bonne nuit** pour clôturer la journée.

Les tâches sont triées avec les tâches non terminées en premier, puis les tâches terminées. Une tâche peut exister sans événement associé. Les listes de tâches ne sont pas encore disponibles.

### 2.2 Détail et modification d'une tâche

Depuis Aujourd'hui ou l'agenda, toucher le titre d'une tâche ouvre son écran de détail.

Il permet de :
- Modifier le nom de la tâche.
- Ajouter plusieurs rappels indépendants.
- Définir une date et une heure pour chaque rappel.
- Supprimer un rappel.
- Enregistrer les changements.
- Supprimer la tâche.

Les dates des rappels sont saisies au format `AAAA-MM-JJ` et les heures au format `HH:MM`. Les rappels doivent être dans le futur au moment de l'enregistrement.

Les rappels sont des notifications locales programmées sur le téléphone. Si l'autorisation de notification est refusée, les rappels peuvent être conservés dans la base, mais aucune alerte système ne pourra être affichée.

Les rappels sont indépendants de la date d'un événement. L'association à une liste est affichée comme fonctionnalité à venir ; elle n'est pas encore implémentée.

### 2.3 Agenda

L'onglet **Agenda** propose une vue mensuelle :
- Navigation entre les mois et sélection d'un jour.
- Indicateurs visuels sur les jours qui contiennent des événements.
- Affichage des événements couvrant le jour sélectionné.
- Création d'événements personnels avec un titre et une heure facultative.
- Ajout de tâches liées à un événement.
- Validation / dévalidation des tâches associées.
- Suppression des événements personnels.

Les événements sont classés par source :
- **Fêtes françaises** : jours fériés et fêtes traditionnelles calculés et enregistrés localement.
- **Mes événements** : événements personnels créés dans l'application.
- **Vacances scolaires** : périodes affichées selon la zone scolaire sélectionnée.

Les événements qui couvrent plusieurs jours sont pris en compte sur chaque jour compris entre leur date de début et leur date de fin. Les événements français sont générés à l'initialisation pour l'année courante, l'année précédente et les cinq années suivantes.

### 2.4 Rituel « Bonjour »

Le rituel Bonjour est le point d'entrée d'une nouvelle journée.

Il peut être affiché :
- automatiquement lorsque l'application est ouverte pour la première fois d'une journée, si le cycle de cette journée n'a pas encore été initialisé ;
- en appuyant sur une notification quotidienne Bonjour ;
- manuellement depuis le menu profil en maintenant l'entrée **Notifications** pendant environ six secondes.

Lors de l'ouverture du Bonjour, l'application :
1. Recherche les tâches non terminées des jours précédents qui ne sont pas liées à un événement.
2. Les déplace vers la date du jour dans une transaction SQLite.
3. Enregistre que Bonjour a déjà été effectué pour cette date et mémorise le nombre de tâches reportées.
4. Charge les tâches et événements du jour.
5. Affiche le mantra quotidien.
6. Présente une animation d'apparition et la liste des tâches reportées.

Le report est conçu pour ne s'effectuer qu'une fois par date. Ouvrir à nouveau Bonjour le même jour ne doit pas reporter une deuxième fois les mêmes tâches.

Le bouton **C'est parti !** ferme le rituel et revient à l'application.

**Règle essentielle :** seules les tâches non terminées sans événement associé sont reportées automatiquement. Les tâches terminées ne sont pas reportées. Les tâches associées à un événement sont exclues du report automatique.

### 2.5 Rituel « Bonne nuit »

Le bouton rouge **Bonne nuit** est disponible en bas de l'écran Aujourd'hui. Le rituel peut également être ouvert en appuyant sur une notification Bonne nuit.

À son ouverture, l'application :
1. Marque le cycle du jour comme verrouillé dans SQLite.
2. Affiche le nombre de tâches terminées sur le nombre total.
3. Affiche la liste des tâches du jour et leur état.
4. Affiche les événements du jour.
5. Présente un aperçu du lendemain, avec les tâches déjà prévues, les événements prévus et les tâches non terminées à reporter.
6. Affiche un état de verrouillage.
7. Permet de fermer l'écran et de revenir à l'application.

Bonne nuit **ne déplace pas les tâches**. Le déplacement des tâches non terminées est réservé à l'ouverture du Bonjour du jour suivant.

Lorsque le jour est verrouillé, les opérations de création, modification, suppression et changement d'état des tâches de cette journée sont refusées par les fonctions de persistance. Le verrouillage reste enregistré même si l'application est fermée ou redémarrée.

Le prochain Bonjour ouvre le nouveau cycle et déverrouille le jour courant. Il ne modifie pas rétroactivement les tâches du jour précédent.

### 2.6 Notifications

L'écran **Notifications** est accessible depuis le menu profil.

#### Rituels quotidiens

Deux notifications quotidiennes peuvent être activées séparément :
- **Bonjour** : heure configurable, valeur initiale proposée à 08:00.
- **Bonne nuit** : heure configurable, valeur initiale proposée à 21:30.

Les horaires utilisent le format `HH:MM`. Le bouton **Enregistrer les horaires** annule les anciennes programmations connues puis programme les nouvelles notifications quotidiennes. Le contenu de la notification identifie le rituel et son type permet d'ouvrir le bon écran lorsque l'utilisateur appuie dessus.

Les notifications nécessitent l'autorisation du système d'exploitation. Si cette autorisation n'est pas accordée, la programmation peut échouer et l'application affiche un avertissement.

#### Autres préférences affichées

L'écran présente aussi trois interrupteurs :
- Rappels de tâches.
- Rappels des événements.
- Tâches non terminées.

Ces préférences sont stockées localement. À ce stade, le fonctionnement effectif documenté et implémenté concerne les rappels individuels de tâches et les rituels quotidiens. La programmation automatique de rappels d'événements et de notifications de tâches non terminées reste à compléter.

### 2.7 Paramètres

L'écran **Paramètres** permet de choisir la zone de vacances scolaires :
- Zone A
- Zone B
- Zone C

Le choix est enregistré localement. Lorsqu'il change, les événements scolaires précédemment générés sont supprimés puis recréés pour la zone choisie. Le paramètre par défaut est la zone C.

### 2.8 Menu profil

Le bouton profil, visible sur les écrans principaux, ouvre un panneau latéral contenant :
- **Notifications** : accès aux préférences et horaires des notifications.
- **Paramètres** : accès à la zone scolaire.
- Version affichée : V0.3.0.

Un appui long d'environ six secondes sur **Notifications** ouvre Bonjour manuellement.

## 3. Règles métier

### 3.1 Cycle quotidien

Chaque date possède un enregistrement dans la table `daily_cycles` avec notamment :
- `greeted` : indique si Bonjour a déjà été ouvert pour cette date ;
- `locked` : indique si la journée est clôturée ;
- `rollover_count` : nombre de tâches déplacées lors du Bonjour ;
- `locked_at` : date et heure de clôture.

Le jour est représenté par une clé locale au format `AAAA-MM-JJ`.

### 3.2 Report des tâches

Le report est réalisé dans une transaction SQLite : sélection des tâches non terminées, exclusion des tâches liées à un événement, mise à jour de leur date vers le jour courant, puis enregistrement du cycle comme accueilli.

Le report n'est pas une copie : la tâche existante est déplacée, ce qui évite les doublons.

### 3.3 Verrouillage

Le verrouillage est enregistré en base et vérifié par les fonctions de modification des tâches. Une journée clôturée n'est réouverte qu'au Bonjour du jour suivant (ou du jour courant si son cycle était déjà verrouillé et que Bonjour est réouvert).

### 3.4 Stockage local

Toutes les données fonctionnelles sont conservées sur l'appareil dans SQLite. La désinstallation de l'application ou l'effacement de ses données peut entraîner la perte des données locales. Aucun mécanisme de sauvegarde ou de synchronisation cloud n'est actuellement fourni.

## 4. Architecture technique

### 4.1 Technologies principales

| Domaine | Technologie |
|---|---|
| Application mobile | React Native 0.81 |
| Framework | Expo SDK 54 |
| Navigation | Expo Router 6 |
| Base de données | expo-sqlite 16 |
| Notifications | expo-notifications 0.32 |
| Icônes | @expo/vector-icons |
| Langage | TypeScript 5.9 |
| Runtime UI | React 19.1 |

### 4.2 Organisation des fichiers

```text
app/
  _layout.tsx              Initialisation globale, SQLite et navigation des notifications
  index.tsx                Redirection vers les onglets
  bonjour.tsx              Rituel du matin
  bonnenuit.tsx            Bilan et clôture de la journée
  notifications.tsx        Réglages des notifications
  settings.tsx             Paramètres de l'application
  task/
    [id].tsx               Détail et édition d'une tâche
  (tabs)/
    _layout.tsx            Navigation par onglets
    index.tsx              Écran Aujourd'hui
    agenda.tsx              Calendrier et événements

src/
  database.ts              Schéma SQLite, migrations et opérations métier
  notifications.ts         Programmation et annulation des notifications locales
  settings.ts              Préférences persistées
  mantras.ts               Collection et sélection du mantra quotidien
  components/
    ProfileMenu.tsx        Bouton profil et panneau latéral
```

### 4.3 Initialisation

Le composant racine installe les fournisseurs Safe Area et SQLite. La base `mon-quotidien.db` est ouverte via `SQLiteProvider`, qui exécute `migrateDbIfNeeded` à l'initialisation.

Les migrations créent les tables et index nécessaires, ajoutent les colonnes manquantes sur les anciennes bases et génèrent les événements français.

Le gestionnaire de navigation écoute les réponses aux notifications. Les données `type: "bonjour"` et `type: "bonnenuit"` ouvrent les routes correspondantes, y compris lorsqu'une réponse de notification est récupérée au démarrage.

### 4.4 Modèle de données

#### Table `tasks`

| Colonne | Rôle |
|---|---|
| `id` | Identifiant unique |
| `title` | Intitulé |
| `day` | Date de la tâche (`AAAA-MM-JJ`) |
| `done` | État terminé / non terminé |
| `created_at` | Date de création |
| `completed_at` | Date de réalisation, nullable |
| `event_id` | Événement associé, nullable |

#### Table `task_reminders`

| Colonne | Rôle |
|---|---|
| `id` | Identifiant du rappel |
| `task_id` | Tâche concernée |
| `datetime` | Date et heure locales du rappel |
| `notification_id` | Identifiant de notification système, nullable |

#### Table `calendar_events`

Contient le titre, la date, la source, la catégorie, une clé d'identification des événements générés, les heures éventuelles et une date de fin éventuelle.

#### Table `app_settings`

Stockage clé / valeur des préférences : zone scolaire, préférences de notifications et horaires des rituels.

#### Table `daily_cycles`

Stockage de l'état quotidien : Bonjour effectué, journée verrouillée, nombre de tâches reportées et date de verrouillage.

## 5. Installation et développement

### Prérequis

- Node.js compatible avec la configuration EAS (Node 22.x).
- npm.
- Accès au dépôt Git.
- Pour les notifications natives, une application native construite avec le plugin Expo Notifications et les permissions Android/iOS.

### Installation locale

À la racine du dépôt :

```bash
npm install
npx expo start
```

Pour lancer les commandes de plateforme :

```bash
npx expo start --android
npx expo start --ios
npx expo start --web
```

Les notifications natives et certains comportements système doivent être vérifiés sur un build natif réel ; Expo Go n'est pas une preuve suffisante de validation de toutes les fonctions natives.

### Profils EAS

La configuration actuelle définit trois profils :

| Profil | Usage | Sortie Android |
|---|---|---|
| `development` | Client de développement interne | Client natif de développement |
| `preview` | Distribution interne pour test | APK |
| `production` | Publication | AAB |

Exemple de build Android de test :

```bash
eas build --platform android --profile preview
```

Build de production :

```bash
eas build --platform android --profile production
```

Aucun déploiement sur un store n'est effectué par ces commandes seules.

## 6. Limites et évolutions identifiées

Fonctions non disponibles ou à compléter :
- Listes de tâches et association d'une tâche à une liste.
- Synchronisation multi-appareils et sauvegarde cloud.
- Rappels automatiques d'événements.
- Notifications automatiques pour les tâches non terminées.
- Gestion avancée des récurrences de tâches et d'événements.
- Tests automatisés des cycles Bonjour / Bonne nuit.
- Validation complète des notifications et du verrouillage sur appareils Android et iOS.

### Points de vigilance avant une version stable

- Vérifier les permissions de notifications et les canaux Android sur un appareil réel.
- Vérifier les cas de changement de fuseau horaire et de passage heure d'été / heure d'hiver.
- Vérifier les tâches liées à un événement lors du changement de jour : elles sont volontairement exclues du report global.
- Vérifier qu'une fermeture Bonne nuit bloque toutes les voies d'édition, y compris les écrans Agenda et Détail.
- Vérifier les scénarios d'ouverture de notification lorsque l'application est arrêtée, en arrière-plan ou déjà ouverte.
- Le code actuel de l'écran Bonjour doit être compilé et validé : la version présente sur `main` utilise `setMovedTasks` sans déclaration de setter correspondante dans le composant. Corriger ce point avant de considérer le build comme validé.

## 7. Scénarios de test recommandés

1. Créer une tâche aujourd'hui, fermer et relancer l'application : la tâche doit rester présente.
2. Cocher une tâche puis décocher : son état doit être actualisé.
3. Créer une tâche pour hier en base de test, ouvrir Bonjour : la tâche non terminée doit être déplacée aujourd'hui.
4. Ouvrir Bonjour une deuxième fois le même jour : aucune tâche supplémentaire ne doit être déplacée.
5. Marquer une journée comme Bonne nuit : toute modification des tâches de cette journée doit être refusée.
6. Ouvrir Bonjour le jour suivant : les tâches non terminées doivent être reportées et la nouvelle journée doit être modifiable.
7. Ajouter plusieurs rappels à une tâche : vérifier chaque notification à l'heure prévue.
8. Supprimer une tâche avec rappels : vérifier que les notifications associées sont annulées.
9. Programmer Bonjour et Bonne nuit : vérifier les deux notifications et leur navigation respective.
10. Créer un événement multi-jours : vérifier qu'il apparaît sur chaque date couverte.
11. Changer la zone scolaire : vérifier que les périodes affichées correspondent à la nouvelle zone.

## 8. Références du dépôt

- Dépôt : https://github.com/QuentinBrillard/Todo-Quoditien
- Branche documentée : `main`
- Configuration Expo : `app.json`
- Configuration EAS : `eas.json`
- Dépendances : `package.json`

---

**Statut de cette documentation :** elle décrit les comportements visibles dans le code source, pas une recette de validation fonctionnelle. Les points indiqués comme à tester ou à compléter ne doivent pas être considérés comme certifiés sur appareil.
