import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DashboardOverview } from '@/components/dashboard/dashboard-overview'

describe('DashboardOverview', () => {
  it('renders the design copy for a fixture-backed dashboard', () => {
    render(<DashboardOverview role="ORGANISER" state="partial-error" />)
    expect(screen.getByText(/design preview/i)).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Welcome to your wedding workspace.',
    )
    expect(screen.getByText(/your role: manager/i)).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent(/could not synchronize rsvp totals/i)
  })
})
