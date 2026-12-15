# Decisions de la seance 2

## Protections contre la survente

Nous avons choisi de recalculer les places confirmees a chaque reservation a partir des reservations en memoire, puis de modifier le stockage sans autre attente asynchrone. Cela evite qu'une reservation simultanee observe l'ancien nombre de places pendant qu'une autre reservation est en cours.

## Priorite des erreurs d'annulation

Nous avons choisi de verifier d'abord que la reservation existe et appartient a l'utilisateur, puis si elle est deja annulee avant le delai de 24 heures. Cela garantit qu'un utilisateur ne decouvre pas une autre reservation que la sienne et qu'une seconde annulation reste stablement identifiee comme deja annulee.
