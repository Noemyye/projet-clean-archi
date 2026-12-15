# ADR 001 – Architecture cible de TicketHub

## Statut
Proposé

## Contexte
TicketHub doit permettre aux organisateurs de créer et publier des événements, et aux clients de consulter le catalogue, de réserver de 1 à 10 places et d'annuler jusqu'à 24 h avant l'événement. L'incident du prototype a montré une survente lors de réservations simultanées. Un billet doit être envoyé par e-mail après confirmation, sans que la panne temporaire du service d'e-mail invalide la réservation. L'organisateur doit aussi pouvoir exporter les réservations.

Les places disponibles doivent donc être vérifiées et réservées de façon atomique. L'envoi du billet, lui, peut être effectué après la réponse au client.

## Options envisagées

1. **Communication entièrement synchrone par API REST.** Simple à démarrer, à déboguer et sans broker. Écartée : la réservation dépendrait de la disponibilité du service de notification si l'envoi du billet fait partie de la requête.
2. **Communication entièrement asynchrone par broker.** Découple les services et facilite les reprises, mais rend les opérations de consultation et de réservation inutilement éventuelles et complexifie les réponses immédiates au client.
3. **Communication mixte.** REST pour les opérations qui demandent une réponse immédiate; messages pour les traitements postérieurs. Cette option équilibre cohérence immédiate des réservations et tolérance aux pannes de notification.

## Décision
Nous choisissons une architecture mixte. Le service Événements gère le catalogue et la publication; le service Réservations gère les réservations, annulations et exports. Les clients et organisateurs les appellent par REST. Le service Réservations applique la capacité dans une transaction atomique en base de données afin d'empêcher la survente.

Après confirmation, le service Réservations publie `ReservationConfirmee` au moyen d'un broker. Le service Notifications consomme ce message, génère le billet et envoie l'e-mail; il réessaie en cas d'échec temporaire. L'enregistrement de la réservation et du message à publier doit être fiabilisé, par exemple avec une transactional outbox. Une annulation peut également publier `ReservationAnnulee` si d'autres traitements en ont besoin.

## Conséquences
- ✅ Une panne temporaire d'e-mail ne bloque pas la confirmation de réservation; les notifications peuvent être reprises.
- ✅ La réservation reste cohérente grâce à une vérification atomique de la capacité.
- ❌ Le broker, l'outbox et les consommateurs ajoutent de l'infrastructure et du code à maintenir.
- ⚠️ Les messages peuvent être livrés plusieurs fois : le consommateur doit être idempotent et les erreurs surveillées.
- ⚠️ Nous réévaluerons cette décision si le coût d'exploitation du broker dépasse le bénéfice du découplage.
