import { expect, it } from 'vitest'
import { createBookingCore, type EventInfo } from '../src/facade.ts'

const startsAt = new Date('2030-06-11T08:00:00.000Z')

function event(id: string): EventInfo {
  return {
    id,
    title: 'Concert',
    startsAt,
    capacity: 50,
    priceCents: 2500,
    currency: 'EUR',
    status: 'PUBLISHED',
    organizerId: 'org-1',
  }
}

function setup() {
  let id = 0
  const events = new Map([
    ['event-1', event('event-1')],
    ['event-2', event('event-2')],
  ])
  const core = createBookingCore({
    now: () => new Date('2030-06-01T08:00:00.000Z'),
    nextId: () => `booking-${++id}`,
    findEvent: async (eventId) => events.get(eventId) ?? null,
  })

  return {
    core,
    reserve: (userId: string, quantity: number, eventId = 'event-1') =>
      core.reserve({ eventId, userId, userEmail: `${userId}@example.com`, quantity }),
  }
}

it('limits a user to four confirmed places per event across reservations', async () => {
  const { reserve } = setup()

  await reserve('alice', 3)
  await expect(reserve('alice', 2)).rejects.toMatchObject({
    code: 'user-booking-limit-exceeded',
  })
  expect((await reserve('alice', 1)).quantity).toBe(1)

  expect((await reserve('bob', 4)).quantity).toBe(4)
  expect((await reserve('alice', 4, 'event-2')).quantity).toBe(4)
})

it('does not count cancelled reservations toward the user limit', async () => {
  const { core, reserve } = setup()
  const first = await reserve('alice', 4)

  await expect(reserve('alice', 1)).rejects.toMatchObject({
    code: 'user-booking-limit-exceeded',
  })
  await core.cancel({ bookingId: first.id, userId: 'alice' })
  expect((await reserve('alice', 4)).quantity).toBe(4)
})
