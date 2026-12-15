/**
 * Point d'entrée du banc d'essai : les types publics restent stables et cette
 * façade assemble le cas d'utilisation avec son stockage en mémoire.
 */
import { createBookingApplication } from './application/booking-core.ts'
import type { BookingCore, BookingCoreDeps } from './application/contracts.ts'
import { InMemoryBookingRepository } from './infrastructure/in-memory-booking-repository.ts'

export type {
  BookingCore,
  BookingCoreDeps,
} from './application/contracts.ts'
export type {
  BookingErrorCode,
  BookingView,
  EventInfo,
} from './domain/booking.ts'

export function createBookingCore(deps: BookingCoreDeps): BookingCore {
  return createBookingApplication({
    ...deps,
    bookings: new InMemoryBookingRepository(),
  })
}
