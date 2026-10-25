import { describe, expect, it } from 'vitest'
import { validateResponses, validateDeadline, rsvpTimeLabel } from '@/lib/rsvp-validation'
const response = {
  eventId: '000000000000000000000001',
  version: 0,
  response: 'ATTENDING',
  adults: 2,
  children: 1,
  message: ' Hello ',
  confirmLarge: false,
  confirmDecline: false,
}
describe('family RSVP validation', () => {
  it('accepts whole-family counts without automatically adding the contact', () => {
    expect(validateResponses({ responses: [response] })[0]).toMatchObject({
      adults: 2,
      children: 1,
      message: 'Hello',
    })
  })
  it.each([-1, 1.2, NaN, Infinity, '2', null])('rejects invalid count %s', (adults) => {
    expect(() => validateResponses({ responses: [{ ...response, adults }] })).toThrow(
      'whole numbers',
    )
  })
  it('requires at least one attendee and zero declined counts', () => {
    expect(() =>
      validateResponses({ responses: [{ ...response, adults: 0, children: 0 }] }),
    ).toThrow('at least one')
    expect(() => validateResponses({ responses: [{ ...response, response: 'DECLINED' }] })).toThrow(
      'zero',
    )
    expect(
      validateResponses({
        responses: [{ ...response, response: 'DECLINED', adults: 0, children: 0 }],
      }),
    ).toHaveLength(1)
  })
  it('confirms large counts without imposing a headcount cap', () => {
    expect(() => validateResponses({ responses: [{ ...response, adults: 15 }] })).toThrow('confirm')
    expect(
      validateResponses({ responses: [{ ...response, adults: 10001, confirmLarge: true }] }),
    ).toHaveLength(1)
  })
  it('rejects duplicate event submissions and oversized messages', () => {
    expect(() => validateResponses({ responses: [response, response] })).toThrow('only once')
    expect(() =>
      validateResponses({ responses: [{ ...response, message: 'x'.repeat(1001) }] }),
    ).toThrow('1,000')
  })
  it('requires explicit responses and valid versions', () => {
    expect(() => validateResponses({ responses: [{ ...response, response: 'AWAITING' }] })).toThrow(
      'Choose attending',
    )
    expect(() => validateResponses({ responses: [{ ...response, version: -1 }] })).toThrow('Reload')
  })
  it('accepts informational past dates but rejects impossible dates', () => {
    expect(validateDeadline('2000-01-01')).toBe('2000-01-01')
    expect(validateDeadline('')).toBe('')
    expect(() => validateDeadline('2027-02-30')).toThrow('valid RSVP deadline')
  })
})

it('formats response timestamps consistently in the wedding time zone', () => {
  expect(rsvpTimeLabel('2026-10-25T14:18:06.000Z', 'Asia/Kolkata')).toBe('25 Oct 2026, 19:48')
})
