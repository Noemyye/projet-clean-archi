/**
 * Façade du cœur métier de la réservation (séance 2).
 *
 * C'est le SEUL point d'entrée qu'utilise le banc d'essai (`npm run banc`).
 * Les types ci-dessous sont le contrat commun à toutes les équipes : ne les changez pas.
 * Tout le reste (fichiers, classes, fonctions, stockage en mémoire…) est à vous.
 *
 * Contrat détaillé : contrat/facade-coeur-metier.md (à la racine du dépôt d'exercices).
 */

/** Ce que le catalogue sait d'un événement. */
export interface EventInfo {
  id: string
  title: string
  startsAt: Date
  capacity: number
  priceCents: number
  currency: string
  status: 'DRAFT' | 'PUBLISHED' | 'CANCELLED'
  organizerId: string
}

/** Ce que le cœur renvoie pour une réservation. */
export interface BookingView {
  id: string
  eventId: string
  userId: string
  quantity: number
  totalCents: number
  currency: string
  status: 'CONFIRMED' | 'CANCELLED'
  createdAt: Date
  cancelledAt: Date | null
}

/** Les codes d'erreur stables : une règle violée lève une erreur dont la propriété `code` vaut l'un d'eux. */
export type BookingErrorCode =
  | 'invalid-quantity'
  | 'event-not-found'
  | 'event-not-bookable'
  | 'event-sold-out'
  | 'booking-not-found'
  | 'cancellation-too-late'
  | 'booking-already-cancelled'

/** Ce que le banc (et demain, l'application) fournit au cœur. */
export interface BookingCoreDeps {
  /** L'heure courante. */
  now: () => Date
  /** Un identifiant neuf à chaque appel. */
  nextId: () => string
  /** Le catalogue : l'événement, ou `null` s'il n'existe pas. */
  findEvent: (eventId: string) => Promise<EventInfo | null>
}

export interface BookingCore {
  reserve(cmd: { eventId: string; userId: string; userEmail: string; quantity: number }): Promise<BookingView>
  cancel(cmd: { bookingId: string; userId: string }): Promise<BookingView>
  get(query: { bookingId: string; userId: string }): Promise<BookingView>
}

export function createBookingCore(deps: BookingCoreDeps): BookingCore {
  const bookings = new Map<string, BookingView & { eventStartsAt: Date }>()

  function error(code: BookingErrorCode): Error & { code: BookingErrorCode } {
    return Object.assign(new Error(code), { code })
  }

  function cloneBooking(
    booking: BookingView & { eventStartsAt: Date },
  ): BookingView {
    return {
      id: booking.id,
      eventId: booking.eventId,
      userId: booking.userId,
      quantity: booking.quantity,
      totalCents: booking.totalCents,
      currency: booking.currency,
      status: booking.status,
      createdAt: new Date(booking.createdAt.getTime()),
      cancelledAt: booking.cancelledAt ? new Date(booking.cancelledAt.getTime()) : null,
    }
  }

  function confirmedPlaces(eventId: string): number {
    let total = 0
    for (const booking of bookings.values()) {
      if (booking.eventId === eventId && booking.status === 'CONFIRMED') {
        total += booking.quantity
      }
    }
    return total
  }

  return {
    async reserve({ eventId, userId, quantity }) {
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
        throw error('invalid-quantity')
      }

      const event = await deps.findEvent(eventId)
      if (!event) {
        throw error('event-not-found')
      }

      const now = deps.now()
      if (
        event.status !== 'PUBLISHED'
        || event.startsAt.getTime() <= now.getTime()
      ) {
        throw error('event-not-bookable')
      }

      // After the asynchronous catalogue lookup, this check and mutation run
      // without an await, so simultaneous calls cannot both consume the same
      // remaining places.
      if (confirmedPlaces(eventId) + quantity > event.capacity) {
        throw error('event-sold-out')
      }

      const id = deps.nextId()
      const booking: BookingView & { eventStartsAt: Date } = {
        id,
        eventId,
        userId,
        quantity,
        totalCents: quantity * event.priceCents,
        currency: event.currency,
        status: 'CONFIRMED',
        createdAt: new Date(now.getTime()),
        cancelledAt: null,
        eventStartsAt: new Date(event.startsAt.getTime()),
      }
      bookings.set(id, booking)
      return cloneBooking(booking)
    },

    async cancel({ bookingId, userId }) {
      const booking = bookings.get(bookingId)
      if (!booking || booking.userId !== userId) {
        throw error('booking-not-found')
      }
      if (booking.status === 'CANCELLED') {
        throw error('booking-already-cancelled')
      }

      const now = deps.now()
      const cancellationDeadline = booking.eventStartsAt.getTime() - 24 * 60 * 60 * 1000
      if (now.getTime() > cancellationDeadline) {
        throw error('cancellation-too-late')
      }

      booking.status = 'CANCELLED'
      booking.cancelledAt = new Date(now.getTime())
      return cloneBooking(booking)
    },

    async get({ bookingId, userId }) {
      const booking = bookings.get(bookingId)
      if (!booking || booking.userId !== userId) {
        throw error('booking-not-found')
      }
      return cloneBooking(booking)
    },
  }
}
