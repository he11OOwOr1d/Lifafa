import { describe, expect, it } from 'vitest'
import { weddingCountdown, weddingDateLabel } from '@/lib/dashboard-summary'
describe('wedding date summary', () => {
  it('uses the wedding timezone rather than the server calendar day', () => {
    expect(
      weddingCountdown('2026-10-26', 'Asia/Kolkata', new Date('2026-10-24T20:00:00Z')),
    ).toEqual({ value: '1', label: 'day to your wedding' })
  })
  it('handles today, past dates, and an undecided date honestly', () => {
    const now = new Date('2026-10-25T09:00:00Z')
    expect(weddingCountdown('2026-10-25', 'Asia/Kolkata', now).value).toBe('Today')
    expect(weddingCountdown('2026-10-24', 'Asia/Kolkata', now).label).toBe('day since your wedding')
    expect(weddingCountdown(null).value).toBe('—')
    expect(weddingDateLabel(null)).toBe('Date to be decided')
  })
})
