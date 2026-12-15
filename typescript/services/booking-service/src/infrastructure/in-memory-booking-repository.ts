import type { Booking } from '../domain/booking.ts'
import type { BookingRepository } from '../application/contracts.ts'

export class InMemoryBookingRepository implements BookingRepository {
  private readonly bookings = new Map<string, Booking>()

  findById(bookingId: string): Booking | null {
    return this.bookings.get(bookingId) ?? null
  }

  confirmedPlaces(eventId: string): number {
    let total = 0
    for (const booking of this.bookings.values()) {
      if (booking.eventId === eventId && booking.status === 'CONFIRMED') {
        total += booking.quantity
      }
    }
    return total
  }

  confirmedPlacesForUser(eventId: string, userId: string): number {
    let total = 0
    for (const booking of this.bookings.values()) {
      if (
        booking.eventId === eventId
        && booking.userId === userId
        && booking.status === 'CONFIRMED'
      ) {
        total += booking.quantity
      }
    }
    return total
  }

  save(booking: Booking): void {
    this.bookings.set(booking.id, booking)
  }
}
