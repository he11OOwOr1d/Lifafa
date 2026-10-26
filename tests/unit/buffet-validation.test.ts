import { describe, it, expect } from 'vitest'
import { validateBuffet, guestBuffet, moveItem } from '@/lib/buffet-validation'
const sid = '000000000000000000000001',
  did = '000000000000000000000002'
const menu = {
  sections: [{ id: sid, title: ' Welcome drinks ', dishes: [{ id: did, name: ' Jaljeera ' }] }],
}
describe('buffet validation and guest projection', () => {
  it('trims text while preserving explicit section and dish order', () => {
    expect(validateBuffet(menu)).toEqual({
      sections: [{ id: sid, title: 'Welcome drinks', dishes: [{ id: did, name: 'Jaljeera' }] }],
    })
  })
  it('rejects empty titles, dish names, and empty sections', () => {
    expect(() => validateBuffet({ sections: [{ ...menu.sections[0], title: ' ' }] })).toThrow(
      'section title',
    )
    expect(() =>
      validateBuffet({ sections: [{ ...menu.sections[0], dishes: [{ id: did, name: '' }] }] }),
    ).toThrow('dish name')
    expect(() => validateBuffet({ sections: [{ ...menu.sections[0], dishes: [] }] })).toThrow(
      '1 and 50',
    )
  })
  it('enforces bounds and unique section/dish IDs', () => {
    expect(() => validateBuffet({ sections: Array(21).fill(menu.sections[0]) })).toThrow('1 and 20')
    expect(() =>
      validateBuffet({
        sections: [{ ...menu.sections[0], dishes: Array(51).fill({ id: did, name: 'Dish' }) }],
      }),
    ).toThrow('1 and 50')
    expect(() =>
      validateBuffet({ sections: [{ ...menu.sections[0], dishes: [{ id: sid, name: 'Dish' }] }] }),
    ).toThrow('unique')
    expect(() =>
      validateBuffet({ sections: [{ ...menu.sections[0], title: 'x'.repeat(121) }] }),
    ).toThrow('120')
  })
  it('omits disabled/empty menus and strips all private metadata and IDs', () => {
    expect(
      guestBuffet({
        enabled: false,
        sections: [{ title: 'Hidden', dishes: [{ name: 'Hidden dish' }] }],
      }),
    ).toBeUndefined()
    expect(guestBuffet({ enabled: true, sections: [] })).toBeUndefined()
    expect(
      guestBuffet({
        enabled: true,
        notes: 'PRIVATE',
        sections: [
          {
            _id: sid,
            title: 'Drinks',
            internal: 'SECRET',
            dishes: [{ _id: did, name: 'Jaljeera', price: 500 }],
          },
        ],
      }),
    ).toEqual({ sections: [{ title: 'Drinks', dishes: ['Jaljeera'] }] })
  })
  it('reorders without mutation and leaves boundary moves unchanged', () => {
    const items = ['a', 'b', 'c']
    expect(moveItem(items, 1, -1)).toEqual(['b', 'a', 'c'])
    expect(moveItem(items, 1, 1)).toEqual(['a', 'c', 'b'])
    expect(items).toEqual(['a', 'b', 'c'])
    expect(moveItem(items, 0, -1)).toBe(items)
  })
})
