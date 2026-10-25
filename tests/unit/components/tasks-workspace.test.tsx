import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, it, expect, vi } from 'vitest'
import { TasksWorkspace } from '@/components/tasks/tasks-workspace'
import type { WeddingTask } from '@/lib/task-validation'
const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
const task: WeddingTask = {
  id: '012345678901234567890123',
  title: 'Confirm Mehendi artist',
  description: 'Call the studio',
  category: 'Artists',
  assigneeUserId: '',
  eventId: '',
  dueDate: '',
  dueTime: '',
  dueAt: null,
  priority: 'HIGH',
  status: 'TODO',
  version: 0,
  completedAt: null,
  createdAt: '2027-01-01T00:00Z',
  updatedAt: '2027-01-01T00:00Z',
}
const props = {
  members: [],
  events: [],
  timeZone: 'Asia/Kolkata',
  userId: 'a',
  initialNow: '2027-02-14T00:00Z',
}
beforeEach(() => {
  vi.clearAllMocks()
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open')
  }
})
describe('Tasks workspace', () => {
  it('creates a task from the empty state without sending notifications', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ task }) })
    vi.stubGlobal('fetch', fetchMock)
    render(<TasksWorkspace {...props} tasks={[]} />)
    await userEvent.click(screen.getByRole('button', { name: /Add your first task/ }))
    await userEvent.type(screen.getByLabelText('Task title *'), 'Confirm Mehendi artist')
    await userEvent.click(screen.getByRole('button', { name: 'Create task' }))
    await waitFor(() => expect(refresh).toHaveBeenCalled())
    expect(JSON.parse(fetchMock.mock.calls[0]![1].body)).toMatchObject({
      title: task.title,
      status: 'TODO',
      priority: 'MEDIUM',
    })
    expect(screen.getByRole('status')).toHaveTextContent('No notifications')
  })
  it('combines search and filters, and can clear the filtered-empty state', async () => {
    render(<TasksWorkspace {...props} tasks={[task]} />)
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search tasks' }), 'no match')
    expect(screen.getByRole('heading', { name: 'No matching tasks' })).toBeInTheDocument()
    await userEvent.click(screen.getAllByRole('button', { name: 'Clear filters' })[0]!)
    expect(screen.getByRole('button', { name: task.title })).toBeInTheDocument()
  })
  it('requires explicit confirmation before deleting', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ deleted: true }) })
    vi.stubGlobal('fetch', fetchMock)
    render(<TasksWorkspace {...props} tasks={[task]} />)
    await userEvent.click(screen.getByRole('button', { name: `Delete ${task.title}` }))
    expect(fetchMock).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Delete task' }))
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(fetchMock.mock.calls[0]![1].method).toBe('DELETE')
  })
  it('offers one-click completion and surfaces conflict errors', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 409,
        json: async () => ({ error: 'This task changed.' }),
      }),
    )
    render(<TasksWorkspace {...props} tasks={[task]} />)
    await userEvent.click(screen.getByRole('checkbox', { name: `Complete ${task.title}` }))
    expect(await screen.findByRole('alert')).toHaveTextContent('This task changed.')
    expect(refresh).toHaveBeenCalled()
  })
})
