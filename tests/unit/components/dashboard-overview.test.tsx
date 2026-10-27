import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { budgetTotals } from '@/lib/budget-validation'
import { DashboardOverview } from '@/components/dashboard/dashboard-overview'
const wedding = {
  title: 'Asha & Dev’s Wedding',
  brideName: 'Asha',
  groomName: 'Dev',
  weddingDate: null,
  city: '',
  role: 'ORGANISER' as const,
}
describe('DashboardOverview', () => {
  it('shows the saved wedding and real team without sample activity or metrics', () => {
    render(
      <DashboardOverview
        taskData={{ tasks: [], members: [], initialNow: '2027-01-01T00:00:00Z' }}
        budgetTotals={budgetTotals(null, [])}
        familyCounts={{ active: 0, archived: 0, unassigned: 0 }}
        invitationSummary={{
          published: false,
          readiness: { names: true, dateCity: false, publishedEvents: false },
        }}
        wedding={wedding}
        email="asha@example.com"
        name="Asha"
        members={[{ id: '1', email: 'asha@example.com', name: 'Asha', role: 'ORGANISER' }]}
        timing={{ value: '—', label: 'Choose your wedding date when you’re ready' }}
      />,
    )
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(wedding.title)
    expect(screen.getByText('Organiser · You')).toBeInTheDocument()
    expect(screen.getByText('City to be decided')).toBeInTheDocument()
    expect(screen.queryByText('Coming soon')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Manage photo albums →' })).toHaveAttribute(
      'href',
      '/app/photos',
    )
    expect(
      screen.queryByText(/142|₹18,00,000|Rajmahal|Shagun Secured|Priya Sharma|Design preview/),
    ).toBeNull()
    expect(screen.getByRole('link', { name: /Add your first event/ })).toHaveAttribute(
      'href',
      '/app/events',
    )
    expect(screen.getByRole('heading', { name: 'Your organising team' })).toBeInTheDocument()
  })
})
