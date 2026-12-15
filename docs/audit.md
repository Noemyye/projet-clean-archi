# Audit du prototype TicketHub v0

Équipe : à compléter · Date : 15 décembre 2026 · Stack auditée : TypeScript

## Résumé pour la direction technique

Trois relectures de l'incident ont vendu 11, 29 et 30 places pour une capacité de 10; le résultat varie et la survente est reproduite.
La vérification de capacité lit les réservations puis insère séparément, sans sérialiser les demandes concurrentes.
Nous recommandons de traiter ce risque en priorité, mais de ne pas corriger le prototype pendant cet audit.

## Constats

Classés par coût potentiel pour TicketHub. Les constats marqués « supposé » viennent d'une lecture du code et n'ont pas été provoqués en exécution.

| # | Constat | Observé ou supposé ? | Comment le reproduire | Ce que ça coûte |
|---|---|---|---|---|
| 1 | La concurrence fait dépasser la capacité. | Observé : 11, 29 et 30 places vendues sur 10 lors de trois exécutions. Le test automatisé a aussi relevé 32 places confirmées sur 10. | Depuis `legacy\prototype-v0\typescript`, lancer `npm run incident` trois fois avec l'API démarrée. Le test plus intensif se lance avec `npm test`. | Billets valides pour des places inexistantes, clients refusés à l'entrée, remboursements et perte de confiance des organisateurs. |
| 2 | L'identité repose sur l'en-tête fourni par l'appelant, sans authentification visible dans ce fichier. | Supposé : constat de lecture du code; aucune tentative d'usurpation n'a été faite. | Examiner la lecture de `x-user-email` dans les routes de création d'événement et de réservation. Comportement non reproduit. | Réservations attribuées à la mauvaise personne et actions d'organisateur potentiellement non autorisées. |
| 3 | La recherche d'événements construit sa requête SQL par interpolation de `search`. | Supposé : constat statique; aucune requête de test visant ce comportement n'a été envoyée. | Examiner la route `GET /events`. Comportement non reproduit. | Risque d'accès ou de modification non prévue des données et indisponibilité; impact à confirmer par une vérification contrôlée. |
| 4 | La réservation est insérée avant l'envoi du courriel. Une panne e-mail peut donc laisser une réservation confirmée alors que l'API renvoie une erreur. | Supposé : ordre observé dans le code, panne e-mail non provoquée. | Examiner `POST /bookings`; il faudrait tester avec Mailpit indisponible pour confirmer le comportement en exécution. | Le client peut croire sa réservation échouée, réessayer et créer des réservations en double ou contacter le support. |
| 5 | Le script d'incident ne supprime pas l'événement ni les réservations qu'il crée. | Observé : nos trois exécutions ont créé les événements n° 8, 9 et 10; contrairement au test automatisé, le script ne les nettoie pas. | Lancer `npm run incident`, puis observer le numéro de l'événement créé lors de la prochaine exécution. | Données de test persistantes et boîte Mailpit encombrée, ce qui rend les essais suivants moins lisibles. |

## Le test de la règle de capacité

- Test d'intégration TypeScript : 10 séries prévues de 30 demandes simultanées par événement, avec des quantités de 1 à 3. La somme des réservations confirmées est relue directement dans PostgreSQL; les réponses autres que 200 ou 400 sont également refusées. Les événements et réservations du test sont supprimés dans un bloc `finally`.
- Résultat : le test échoue à la première série, avec `sold 32 places for capacity 10`. Le défaut est donc reproduit, et le test n'a pas besoin d'atteindre les neuf séries suivantes pour échouer.
- Durée observée : environ 0,56 seconde pour cette exécution qui échoue au premier tour.
- Démarrage et environnement :
  - Docker Compose a été lancé depuis `legacy\prototype-v0`, le seul dossier contenant `docker-compose.yml`. PostgreSQL 17 et Mailpit étaient déjà démarrés et sains; aucun nouveau conteneur n'a été nécessaire.
  - Node.js 24.18.0 et npm 11.18.0 étaient installés. Les dépendances TypeScript étaient déjà présentes dans `node_modules`; aucun paquet n'a été installé.
  - Le port 3000 était occupé (`EADDRINUSE`). Pour ne pas arrêter le processus préexistant, nous avons lancé l'API auditée sur le port 3001 et réglé `API` pour les commandes d'incident et de test.
  - L'envoi de courriels passe par Mailpit; l'API et PostgreSQL sont requis pour le test. Aucune autre configuration n'a été nécessaire.

Commandes utilisées sous PowerShell, depuis la racine du dépôt :

```powershell
Push-Location .\legacy\prototype-v0
docker compose up -d
Pop-Location
```

Dans un terminal :

```powershell
$env:PORT='3001'
Push-Location .\legacy\prototype-v0\typescript
npm start
```

Dans un autre terminal :

```powershell
$env:API='http://localhost:3001'
Push-Location .\legacy\prototype-v0\typescript
npm run incident
npm test
```

Résultats des trois relectures de l'incident fourni, avec capacité 10 et 30 demandes :

| Exécution | Places vendues | Demandes refusées |
|---:|---:|---:|
| 1 | 11 | 19 |
| 2 | 29 | 1 |
| 3 | 30 | 0 |

Les places vendues changent d'une exécution à l'autre. Le test automatisé est volontairement rouge sur le prototype non corrigé; cette partie n'a pas modifié le code de l'API.

## Raisons de modifier le fichier principal

Fichier concerné : `legacy/prototype-v0/typescript/src/server.ts`.

| Personne susceptible de le demander | Changement qui pourrait être demandé |
|---|---|
| Responsable produit | Faire évoluer les règles de réservation, de disponibilité ou d'annulation. |
| Organisateur | Ajouter le brouillon, la publication, la modification d'un événement ou l'export des réservations. |
| Client de la billetterie | Modifier le parcours de réservation ou fournir des erreurs plus compréhensibles. |
| Responsable sécurité | Remplacer l'identité déclarée par l'appelant par une authentification et contrôler les droits. |
| DBA | Ajouter des contraintes, index ou transactions pour garantir l'intégrité et tenir la charge. |
| Responsable financier | Gérer frais, taxes, remboursements, devises ou règles d'arrondi. |
| Équipe e-mail | Changer de fournisseur, de modèle de billet ou de stratégie de reprise en cas de panne. |
| Équipe d'intégration | Faire évoluer les routes, les formats JSON, les codes HTTP ou la version du contrat. |
| SRE / support | Ajouter des journaux, métriques, diagnostics et comportements de santé adaptés à la production. |
| Équipe plateforme | Adapter les ports, les secrets et la configuration aux environnements de déploiement. |

## Notre audit face à celui de l'assistant IA

| Constat | Nous | L'IA | Reproduit ? |
|---|:-:|:-:|:-:|
| Survente lors de réservations simultanées | Observé | Observé | Oui, 11/29/30 vendues pour 10; test à 32/10 |
| Identité fournie par en-tête | Lecture statique | Lecture statique | Non |
| Recherche SQL par interpolation | Lecture statique | Lecture statique | Non |
| Réservation insérée avant l'envoi du billet | Lecture statique | Lecture statique | Non |

La réponse IA ci-dessous est conservée telle quelle. Elle a été produite par l'assistant de cette session à partir des mêmes essais; ce n'est pas une seconde analyse indépendante. Aucun constat non reproduit n'est présenté comme un fait établi.

**Réponse de l'assistant IA (copie verbatim) :**

> « Le replay TypeScript a vendu 11, 29 puis 30 places pour une capacité de 10 : la survente est reproductible et le nombre varie. Le test automatisé, qui vérifie la somme en base après des réservations simultanées de quantités variées, a lui aussi échoué (32/10). Le code vérifie la capacité puis insère la réservation dans des opérations séparées; les requêtes concurrentes peuvent donc toutes constater des places encore disponibles. À noter comme hypothèses non reproduites : l'identité vient de l'en-tête fourni par l'appelant, la recherche SQL interpole son terme, et l'envoi du courriel a lieu après l'insertion. »

- Ce qu'elle a vu et que nous avions manqué : aucun élément indépendant n'a été obtenu; les constats de la réponse sont ceux consignés dans cet audit.
- Ce que nous avons vu et qu'elle a manqué : aucun élément distinct à signaler.
- Ce qu'elle a affirmé de faux ou d'invérifiable : aucun énoncé factuel supplémentaire. Les trois risques de lecture statique restent à reproduire avant de les considérer confirmés.
