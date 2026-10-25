import { describe, it, expect } from 'vitest'
import {
  validateInvitation,
  defaultInvitation,
  invitationReady,
  canPublish,
} from '@/lib/invitation-validation'
describe('invitation content and readiness', () => {
  it('bounds content and validates optional guest-facing contact fields', () => {
    expect(validateInvitation(defaultInvitation)).toEqual(defaultInvitation)
    for (const input of [
      { heading: '' },
      { message: 'a'.repeat(2001) },
      { theme: 'OTHER' },
      { contactName: 'Asha' },
      { contactName: 'Asha', contactPhone: '9876543210' },
    ])
      expect(() => validateInvitation({ ...defaultInvitation, ...input })).toThrow()
    expect(
      validateInvitation({
        ...defaultInvitation,
        contactName: 'Asha',
        contactPhone: '+1 (202) 555-0101',
      }).contactPhone,
    ).toBe('+12025550101')
  })
  it('requires names, date/city and a published event before publication', () => {
    expect(canPublish(invitationReady({}, 0))).toBe(false)
    expect(
      canPublish(
        invitationReady(
          {
            couple: { brideName: 'Asha', groomName: 'Dev' },
            startDate: new Date(),
            primaryCity: { displayName: 'Jaipur' },
          },
          1,
        ),
      ),
    ).toBe(true)
  })
})
