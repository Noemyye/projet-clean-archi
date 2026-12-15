import {
  bookingError,
  cancelBooking,
  createBooking,
  ensureBookingIsOwned,
  ensureCapacity,
  ensureEventIsBookable,
  ensureUserBookingLimit,
  ensureValidQuantity,
  toBookingView,
} from '../domain/booking.ts'
import type { BookingApplicationDeps, BookingCore } from './contracts.ts'

export function createBookingApplication(deps: BookingApplicationDeps): BookingCore {
  return {
    async reserve({ eventId, userId, quantity }) {
      ensureValidQuantity(quantity)

      const event = await deps.findEvent(eventId)
      if (!event) {
        throw bookingError('event-not-found')
      }

      const now = deps.now()
      ensureEventIsBookable(event, now)
      ensureCapacity(deps.bookings.confirmedPlaces(eventId), quantity, event.capacity)
      ensureUserBookingLimit(
        deps.bookings.confirmedPlacesForUser(eventId, userId),
        quantity,
        event.capacity,
      )

      const booking = createBooking(event, { id: deps.nextId(), userId, quantity }, now)
      deps.bookings.save(booking)
      return toBookingView(booking)
    },

    async cancel({ bookingId, userId }) {
      const booking = ensureBookingIsOwned(deps.bookings.findById(bookingId), userId)
      cancelBooking(booking, deps.now())
      deps.bookings.save(booking)
      return toBookingView(booking)
    },

    async get({ bookingId, userId }) {
      const booking = ensureBookingIsOwned(deps.bookings.findById(bookingId), userId)
      return toBookingView(booking)
    },
  }
}
