import { describe, it, expect } from 'vitest'
import { parseCsv, previewCsv, csvCell, familiesCsv } from '@/lib/families/csv'
import type { Family } from '@/lib/family-validation'
describe('family CSV', () => {
  it('parses BOM, quoted commas, escaped quotes, CRLF, and embedded newlines', () => {
    expect(parseCsv('\uFEFFa,b\r\n"Sharma, family","Said ""hello""\nThen left"')).toEqual([
      ['a', 'b'],
      ['Sharma, family', 'Said "hello"\nThen left'],
    ])
  })
  it('rejects malformed quoting, invalid headers, oversized input, and excessive rows', () => {
    expect(() => parseCsv('a\n"not closed')).toThrow()
    expect(() => previewCsv('name,phone\nA,+919876543210')).toThrow()
    expect(() => parseCsv('a'.repeat(1048577))).toThrow('1 MB')
    expect(() =>
      previewCsv(
        'familyName,contactName,phone\n' + Array(1001).fill('A,B,+919876543210').join('\n'),
      ),
    ).toThrow('1,000')
  })
  it('provides row errors and flags normalized duplicates within the file', () => {
    const rows = previewCsv(
      'familyName,contactName,phone,email,tags,notes\nA,Neha,+91 98765 43210,n@example.com,Relatives|Friends,Private\nB,Dev,+919876543210,,,\nC,Raj,invalid,,,',
    )
    expect(rows[0]?.input?.tags).toEqual(['Relatives', 'Friends'])
    expect(rows[1]?.warnings[0]).toContain('row 2')
    expect(rows[2]?.input).toBeNull()
    expect(rows[2]?.errors).toHaveLength(1)
  })
  it('neutralizes spreadsheet formulas and excludes internal notes and tokens from exports', () => {
    expect(csvCell(' =SUM(1,2)')).toBe('"\' =SUM(1,2)"')
    expect(csvCell('+919876543210')).toContain("'+91")
    const text = familiesCsv(
      [
        {
          id: '1',
          familyName: '=HYPERLINK("bad")',
          contactName: 'Neha',
          phone: '+919876543210',
          email: 'n@example.com',
          tags: ['Friends'],
          eventIds: ['e'],
          notes: 'DO NOT EXPORT',
          state: 'ACTIVE',
        } as Family,
      ],
      [{ id: 'e', name: 'Haldi', state: 'DRAFT' }],
    )
    expect(text).not.toContain('DO NOT EXPORT')
    expect(text).not.toContain('token')
    expect(text).toContain('Haldi')
    expect(text).toContain("'=HYPERLINK")
  })
})
