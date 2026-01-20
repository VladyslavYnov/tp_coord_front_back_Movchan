# Coordination frontend / backend fait par Movchan Vladyslav

## Les metadata de hasura sont importées via Hasure settings et pas CLI.
Le ficher se trouve à la racine du projet et il porte le nom : hasura_metadata_2026_01_20_10_40_57_235.json


## Contenu du repository
Ce repository est constitué d'une application fullstack :
- Base de donnée **Postgresql** accessible sur le port `5440`
- Backend **Flask** accessible sur le port `5005`
- Frontend **Next JS** accessible sur le port `3000`

Le backend utilise l'ORM SQLAlchemy et possède trois modèles :
- User
- Company
- Product

Le frontend permet le CRUD du modèle *Product*

## Fonctionnalités

### Frontend (Next.js - localhost:3000)

L'application frontend offre les fonctionnalités suivantes :

#### Authentification
- **Inscription** : Création de compte utilisateur avec email, nom d'utilisateur, mot de passe et optionnellement un ID de compagnie
- **Connexion** : Authentification avec nom d'utilisateur et mot de passe
- **Gestion de session** : Authentification persistante avec stockage local (localStorage)
- **Déconnexion** : Bouton de déconnexion disponible dans l'interface

#### Gestion des produits
- **Création** : Ajout de nouveaux produits avec nom, commentaire, quantité et ID de compagnie
- **Lecture** : Affichage de la liste des produits avec leurs informations (nom, commentaire, quantité, entreprise)
- **Modification** : Édition des produits existants
- **Suppression** : Suppression de produits

#### Deux modes d'API
- **Mode REST API** : Utilisation des endpoints REST du backend Flask pour les opérations CRUD
- **Mode GraphQL** : Utilisation de GraphQL avec Hasura pour :
  - Requêtes de produits filtrés par entreprise
  - **Subscriptions en temps réel** : Mises à jour automatiques des produits et informations de l'entreprise
  - Indicateur de statut de connexion (connecté/en cours de connexion/déconnecté)

#### Interface utilisateur
- Interface moderne et responsive avec Tailwind CSS
- Basculement facile entre les modes REST et GraphQL
- Affichage des informations de l'utilisateur connecté
- Gestion des erreurs avec messages clairs

### Backend (Flask - localhost:5005)

- API REST complète pour les modèles User, Company et Product
- Authentification JWT (JSON Web Tokens)
- Documentation Swagger disponible
- ORM SQLAlchemy pour la gestion de la base de données

## Prérequis
La stack nécessite `docker` et `docker compose` pour fonctionner.

## Lancement de la stack
Veuillez réaliser les étapes suivantes pour executer la stack :
- **Backend** : Créez un fichier `.env` à partir du `.env-template` et complétez le avec les informations nécessaires.
- **Frontend** : Créez un fichier `.env.local` à partir du `.env-template` et complétez le avec les informations nécessaires.

Pour lancer la stack, executez la commande suivante :  
`docker compose watch`

Au lancement, le service `db_migration_tp_coord_front_back` s'occupera d'appliquer les migrations de base de données managées par `SQLAlchemy`.

## Utilisation

### Accès au Frontend (localhost:3000)

1. **Lancement de l'application** : Une fois la stack démarrée avec `docker compose watch`, le frontend est accessible à l'adresse :
   ```
   http://localhost:3000
   ```

2. **Première connexion** :
   - À l'ouverture de `http://localhost:3000`, vous verrez un formulaire de connexion
   - Si vous n'avez pas encore de compte, cliquez sur "S'inscrire" ou "Register"
   - Remplissez le formulaire d'inscription :
     - Nom d'utilisateur
     - Email
     - Mot de passe
     - ID de compagnie (optionnel)
   - Après l'inscription, vous serez automatiquement connecté

3. **Connexion avec un compte existant** :
   - Entrez votre nom d'utilisateur et mot de passe
   - Cliquez sur "Se connecter" ou "Login"

4. **Utilisation de l'application** :
   - Une fois connecté, vous accédez à l'interface de gestion des produits
   - Vous pouvez basculer entre les modes **REST API** et **GraphQL** via les boutons en haut de la page
   - Le mode GraphQL affiche les données en temps réel avec un indicateur de statut de connexion
   - Utilisez les boutons "Déconnexion" pour vous déconnecter

### Accès au Backend (localhost:5005)

Après le lancement, accèdez au backend flask à l'URL suivante pour vous créer un compte :  
http://localhost:5005/register

Vous pourrez ensuite aller sur http://localhost:5005/login pour vous connecter.

L'API swagger est disponible à l'URL suivante :  
http://localhost:5005/apidocs