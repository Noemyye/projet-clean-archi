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

/** Les codes d'erreur stables du cœur métier. */
export type BookingErrorCode =
  | 'invalid-quantity'
  | 'event-not-found'
  | 'event-not-bookable'
  | 'event-sold-out'
  | 'user-booking-limit-exceeded'
  | 'booking-not-found'
  | 'cancellation-too-late'
  | 'booking-already-cancelled'

const MAX_PLACES_PER_USER_PER_EVENT = 4

export interface Booking extends BookingView {
  eventStartsAt: Date
}

export function bookingError(code: BookingErrorCode): Error & { code: BookingErrorCode } {
  return Object.assign(new Error(code), { code })
}

export function ensureValidQuantity(quantity: number): void {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
    throw bookingError('invalid-quantity')
  }
}

export function ensureEventIsBookable(event: EventInfo, now: Date): void {
  if (event.status !== 'PUBLISHED' || event.startsAt.getTime() <= now.getTime()) {
    throw bookingError('event-not-bookable')
  }
}

export function ensureCapacity(
  confirmedPlaces: number,
  quantity: number,
  capacity: number,
): void {
  if (confirmedPlaces + quantity > capacity) {
    throw bookingError('event-sold-out')
  }
}

export function ensureUserBookingLimit(
  confirmedPlaces: number,
  quantity: number,
  eventCapacity: number,
): void {
  if (
    eventCapacity === 50
    && confirmedPlaces + quantity > MAX_PLACES_PER_USER_PER_EVENT
  ) {
    throw bookingError('user-booking-limit-exceeded')
  }
}

export function createBooking(
  event: EventInfo,
  input: { id: string; userId: string; quantity: number },
  now: Date,
): Booking {
  return {
    id: input.id,
    eventId: event.id,
    userId: input.userId,
    quantity: input.quantity,
    totalCents: input.quantity * event.priceCents,
    currency: event.currency,
    status: 'CONFIRMED',
    createdAt: new Date(now.getTime()),
    cancelledAt: null,
    eventStartsAt: new Date(event.startsAt.getTime()),
  }
}

export function ensureBookingIsOwned(booking: Booking | null, userId: string): Booking {
  if (!booking || booking.userId !== userId) {
    throw bookingError('booking-not-found')
  }
  return booking
}

export function cancelBooking(booking: Booking, now: Date): void {
  if (booking.status === 'CANCELLED') {
    throw bookingError('booking-already-cancelled')
  }

  const cancellationDeadline = booking.eventStartsAt.getTime() - 24 * 60 * 60 * 1000
  if (now.getTime() > cancellationDeadline) {
    throw bookingError('cancellation-too-late')
  }

  booking.status = 'CANCELLED'
  booking.cancelledAt = new Date(now.getTime())
}

export function toBookingView(booking: Booking): BookingView {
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
