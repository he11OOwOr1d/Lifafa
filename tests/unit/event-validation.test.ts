import { describe, expect, it } from 'vitest'
import {
  localInstant,
  validateEvent,
  nextPublishedEvent,
  type WeddingEvent,
} from '@/lib/event-validation'
const draft = { name: 'Mehendi', date: '', startTime: '', startTimeTbc: true, venue: {} }
describe('event validation', () => {
  it('allows incomplete drafts but requires dates and a time choice to publish', () => {
    expect(validateEvent(draft, 'Asia/Kolkata', 'DRAFT').startAt).toBeNull()
    expect(() => validateEvent(draft, 'Asia/Kolkata', 'PUBLISHED')).toThrow('Add a date')
    expect(() =>
      validateEvent(
        { ...draft, date: '2027-02-14', startTimeTbc: false },
        'Asia/Kolkata',
        'PUBLISHED',
      ),
    ).toThrow('Add a start time')
    expect(
      validateEvent({ ...draft, date: '2027-02-14' }, 'Asia/Kolkata', 'PUBLISHED').startAt,
    ).toBeNull()
  })
  it('stores instants in the wedding time zone and supports overnight ceremonies', () => {
    const result = validateEvent(
      {
        ...draft,
        date: '2027-02-14',
        startTime: '23:30',
        startTimeTbc: false,
        endDate: '2027-02-15',
        endTime: '02:00',
      },
      'Asia/Kolkata',
      'PUBLISHED',
    )
    expect(result.startAt?.toISOString()).toBe('2027-02-14T18:00:00.000Z')
    expect(result.endAt?.toISOString()).toBe('2027-02-14T20:30:00.000Z')
  })
  it('rejects impossible dates, missing end fields, reversed ranges and unsafe links', () => {
    expect(() => localInstant('2027-02-30', '10:00', 'Asia/Kolkata')).toThrow()
    expect(() => localInstant('2027-02-14', '25:00', 'Asia/Kolkata')).toThrow()
    expect(() => validateEvent({ ...draft, endTime: '14:00' }, 'Asia/Kolkata', 'DRAFT')).toThrow(
      'both',
    )
    expect(() =>
      validateEvent(
        {
          ...draft,
          date: '2027-02-14',
          startTimeTbc: false,
          startTime: '14:00',
          endDate: '2027-02-14',
          endTime: '13:00',
        },
        'Asia/Kolkata',
        'DRAFT',
      ),
    ).toThrow('after')
    expect(() =>
      validateEvent(
        { ...draft, venue: { mapUrl: 'javascript:alert(1)' } },
        'Asia/Kolkata',
        'DRAFT',
      ),
    ).toThrow('map link')
    expect(() =>
      validateEvent({ ...draft, name: 'a'.repeat(121) }, 'Asia/Kolkata', 'DRAFT'),
    ).toThrow()
  })
  it('rejects nonexistent DST times', () => {
    expect(() => localInstant('2027-03-14', '02:30', 'America/New_York')).toThrow('does not exist')
    expect(localInstant('2027-03-14', '03:30', 'America/New_York').toISOString()).toBe(
      '2027-03-14T07:30:00.000Z',
    )
  })
  it('selects only upcoming published events including today with time TBC', () => {
    const event = {
      ...draft,
      id: 'a',
      date: '2027-02-14',
      state: 'PUBLISHED',
      startAt: null,
    } as WeddingEvent
    const now = new Date('2027-02-13T20:00Z')
    expect(
      nextPublishedEvent(
        [
          { ...event, state: 'DRAFT' },
          { ...event, id: 'b', startAt: '2027-02-13T18:00:00Z' },
          event,
        ],
        'Asia/Kolkata',
        now,
      )?.id,
    ).toBe('a')
    expect(nextPublishedEvent([{ ...event, state: 'CANCELLED' }], 'Asia/Kolkata', now)).toBeNull()
  })
})
