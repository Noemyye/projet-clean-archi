import type { Booking, BookingView, EventInfo } from '../domain/booking.ts'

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

export interface BookingRepository {
  findById(bookingId: string): Booking | null
  confirmedPlaces(eventId: string): number
  confirmedPlacesForUser(eventId: string, userId: string): number
  save(booking: Booking): void
}

export interface BookingApplicationDeps extends BookingCoreDeps {
  bookings: BookingRepository
}
