ADR 001 – Architecture de communication des services
 
Statut
 
Proposé
 
Contexte
 
TicketHub est une plateforme de réservation de places pour des événements. Elle doit permettre aux organisateurs de créer et publier des événements, et aux clients de consulter le catalogue, de réserver entre 1 et 10 places et d'annuler leur réservation jusqu'à 24 heures avant l'événement.
 
L'un des enjeux principaux est d'empêcher la vente de plus de places que la capacité disponible, notamment lorsque plusieurs clients essaient de réserver simultanément.
 
Lorsqu'une réservation est confirmée, un billet doit être généré et envoyé au client par e-mail.
 
L'envoi du billet ne doit cependant pas bloquer ou annuler une réservation déjà confirmée si le service de notification ou le fournisseur d'e-mails est temporairement indisponible.
 
Il faut donc choisir un mode de communication entre les différents services de TicketHub qui permette de garantir la cohérence des réservations tout en assurant la fiabilité des notifications.
 
Options envisagées
 
Option 1 – Communication entièrement synchrone
 
Les services communiquent directement entre eux à l'aide d'appels API REST.
 
Par exemple, lorsqu'un client effectue une réservation :
 
Le client envoie une demande au service de réservation.
Le service vérifie la disponibilité des places dans la base de données.
Il confirme la réservation si le nombre de places demandé est disponible.
Il appelle directement le service de notification pour demander l'envoi du billet.
Le client reçoit la confirmation une fois le traitement terminé.
Avantages :
 
Architecture simple à comprendre et à développer.
Réponse immédiate des services appelés.
Plus facile à suivre et à déboguer au début du projet.
Pas besoin de mettre en place un broker de messages.
Inconvénients :
 
Le service de réservation dépend directement de la disponibilité du service de notification.
Si le service de notification ou le fournisseur d'e-mails est indisponible, l'envoi du billet échoue ou prend du retard.
Les délais de réponse peuvent augmenter lorsque plusieurs services doivent être contactés successivement.
Il faut gérer les délais d'attente et les erreurs des appels entre services.
 
Option 2 – Communication asynchrone avec un broker
 
Les services communiquent indirectement grâce à un broker de messages, qui permet de transmettre et de conserver temporairement les messages jusqu'à leur traitement.
 
Par exemple, lorsqu'un client effectue une réservation :
 
Le client envoie une demande au service de réservation.
Le service vérifie la disponibilité des places et confirme la réservation dans sa base de données.
Une fois la réservation confirmée, un événement ReservationConfirmee est publié dans le broker.
Le service de notification récupère cet événement lorsqu'il est disponible.
Il génère le billet et demande son envoi par e-mail.
Si l'envoi échoue, le message peut être traité à nouveau selon une politique de nouvelles tentatives.
Avantages :
 
Le service de réservation n'attend pas l'envoi du billet pour terminer son traitement.
Les services sont moins dépendants les uns des autres.
Les messages peuvent rester en attente si le service de notification est temporairement indisponible.
Les erreurs d'envoi peuvent être gérées avec des tentatives automatiques.
Cette solution facilite l'évolution de la plateforme et l'ajout de nouveaux traitements déclenchés par une réservation.
Inconvénients :
 
Mise en place et maintenance plus complexes.
Nécessite un broker de messages supplémentaire.
Le traitement des notifications n'est pas forcément immédiat.
Il faut gérer les messages en double, les erreurs de traitement et les messages qui restent bloqués.
Le suivi des échanges entre services est plus difficile qu'avec des appels directs.
 
Décision
 
Nous choisissons une architecture de communication mixte, combinant des échanges synchrones par API REST et des échanges asynchrones via un broker de messages.
 
Les échanges synchrones seront utilisés pour les opérations qui nécessitent une réponse immédiate :
 
Consultation du catalogue des événements.
Création, modification et publication d'un événement.
Vérification de la disponibilité des places.
Création et annulation d'une réservation.
Export des réservations par un organisateur.
Les échanges asynchrones seront utilisés pour les traitements qui peuvent être effectués après la réponse principale :
 
Transmission de l'événement ReservationConfirmee au service de notification.
Génération du billet et envoi de l'e-mail de confirmation.
Transmission de l'événement ReservationAnnulee pour les éventuels traitements associés.
Le service de réservation reste responsable de la gestion des places disponibles. La vérification et la diminution du stock doivent être réalisées de manière atomique dans une transaction en base de données afin d'empêcher les surréservations, même lorsque plusieurs clients réservent simultanément.
 
La publication du message de confirmation doit être fiabilisée, par exemple avec le modèle Transactional Outbox : l'enregistrement de la réservation et celui de l'événement à publier sont effectués dans la même transaction. Cela évite de confirmer une réservation sans conserver le message destiné au service de notification.
 
Conséquences
 
✅ La réservation peut être confirmée sans attendre l'envoi du billet par e-mail.
✅ Une indisponibilité temporaire du service de notification ne bloque pas directement les réservations.
✅ Les messages en attente peuvent être traités lorsque le service de notification redevient disponible.
✅ La communication synchrone permet de garder une réponse immédiate pour les opérations importantes, notamment la réservation et la vérification des disponibilités.
❌ L'architecture est plus complexe à développer et à maintenir qu'une communication entièrement synchrone.
❌ L'ajout d'un broker implique une infrastructure supplémentaire à déployer, surveiller et sécuriser.
⚠️ Il faudra surveiller les messages en attente, les erreurs de traitement et les tentatives d'envoi des e-mails.
⚠️ Le service de notification devra être conçu pour éviter d'envoyer plusieurs fois le même billet lorsqu'un message est reçu en double.
⚠️ Il faudra définir une stratégie de nouvelles tentatives et prévoir une gestion des messages qui échouent définitivement.
⚠️ Cette décision pourra être réévaluée si le volume de messages devient trop important ou si la maintenance du broker devient disproportionnée par rapport aux besoins du projet.
 