import { describe, it, expect } from 'vitest'
import {
  validateFamily,
  contactMatches,
  familySummary,
  filterFamilies,
  emptyFamilyFilters,
  type Family,
} from '@/lib/family-validation'
const base = {
  familyName: 'The Sharma Family',
  contactName: 'Neha',
  phone: '+91 (98765) 43210',
  email: 'NEHA@EXAMPLE.COM',
  tags: ['Relatives', 'Relatives'],
  eventIds: [],
  notes: '',
}
describe('family records', () => {
  it('normalizes international contacts and deduplicates tags', () => {
    expect(validateFamily(base)).toMatchObject({
      phone: '+919876543210',
      email: 'neha@example.com',
      tags: ['Relatives'],
    })
    expect(validateFamily({ ...base, phone: '+1 202-555-0199' }).phone).toBe('+12025550199')
  })
  it('requires family, contact, valid international phone and bounded data', () => {
    for (const input of [
      { familyName: '' },
      { contactName: '' },
      { phone: '9876543210' },
      { phone: '+123' },
      { email: 'invalid' },
      { tags: Array(13).fill('tag') },
      { eventIds: ['foreign'] },
      { notes: 'x'.repeat(2001) },
    ])
      expect(() => validateFamily({ ...base, ...input })).toThrow()
  })
  it('warns on shared phone or email without self-matching', () => {
    const input = validateFamily(base),
      rows = [
        { id: 'a', familyName: 'A', contactName: 'A', phone: input.phone, email: '' },
        { id: 'b', familyName: 'B', contactName: 'B', phone: '+12025550199', email: input.email },
      ]
    expect(contactMatches(input, rows)).toHaveLength(2)
    expect(contactMatches(input, rows, 'a')).toHaveLength(1)
  })
  it('counts active households separately from archives and filters without attendance assumptions', () => {
    const input = validateFamily(base),
      rows = [
        { ...input, id: 'a', state: 'ACTIVE' },
        { ...input, id: 'b', state: 'ARCHIVED' },
        { ...input, id: 'c', state: 'ACTIVE', eventIds: ['event'] },
      ] as Family[]
    expect(familySummary(rows)).toEqual({ active: 2, archived: 1, unassigned: 1 })
    expect(filterFamilies(rows, { ...emptyFamilyFilters, unassigned: true })).toHaveLength(1)
    expect(
      filterFamilies(rows, { ...emptyFamilyFilters, search: 'NEHA', eventId: 'event' }),
    ).toHaveLength(1)
    expect(filterFamilies(rows, { ...emptyFamilyFilters, search: '--' })).toHaveLength(0)
  })
})
