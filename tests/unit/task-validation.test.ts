import { describe, it, expect } from 'vitest'
import {
  validateTask,
  taskSummary,
  filterTasks,
  emptyTaskFilters,
  assigneeLabel,
  type WeddingTask,
} from '@/lib/task-validation'
const task: WeddingTask = {
  id: '1',
  title: 'Confirm Mehendi artist',
  description: '',
  category: 'Artists',
  eventId: '',
  assigneeUserId: 'a',
  dueDate: '2027-02-14',
  dueTime: '10:00',
  priority: 'HIGH',
  status: 'TODO',
  version: 0,
  dueAt: '2027-02-14T04:30:00.000Z',
  completedAt: null,
  createdAt: '2027-01-01T00:00:00Z',
  updatedAt: '2027-01-01T00:00:00Z',
}
describe('task validation and summaries', () => {
  it('requires a title, valid status, priority, and relation IDs', () => {
    for (const input of [
      { title: '' },
      { title: 'Task', status: 'OTHER' },
      { title: 'Task', priority: 'Urgent' },
      { title: 'Task', eventId: 'foreign' },
      { title: 'a'.repeat(161) },
    ])
      expect(() => validateTask(input, 'Asia/Kolkata')).toThrow()
  })
  it('allows unscheduled tasks and defaults to medium priority and to do', () => {
    expect(validateTask({ title: ' Book venue ' }, 'Asia/Kolkata')).toMatchObject({
      title: 'Book venue',
      priority: 'MEDIUM',
      status: 'TODO',
      dueAt: null,
    })
  })
  it('uses the wedding time zone and end of day for date-only tasks', () => {
    expect(
      validateTask({ title: 'Venue', dueDate: '2027-02-14' }, 'Asia/Kolkata').dueAt?.toISOString(),
    ).toBe('2027-02-14T18:29:00.000Z')
    expect(
      validateTask(
        { title: 'Venue', dueDate: '2027-02-14', dueTime: '10:00' },
        'Asia/Kolkata',
      ).dueAt?.toISOString(),
    ).toBe(task.dueAt)
    expect(() => validateTask({ title: 'Venue', dueTime: '10:00' }, 'Asia/Kolkata')).toThrow(
      'due date',
    )
    expect(() => validateTask({ title: 'Venue', dueDate: '2027-02-30' }, 'Asia/Kolkata')).toThrow()
  })
  it('computes due today at the local midnight boundary and excludes completed overdue tasks', () => {
    expect(
      taskSummary(
        [task, { ...task, id: '2', status: 'DONE' }],
        'Asia/Kolkata',
        new Date('2027-02-13T20:00Z'),
      ),
    ).toEqual({ dueToday: 1, overdue: 0, completed: 1, open: 1 })
    expect(
      taskSummary(
        [task, { ...task, id: '2', status: 'DONE' }],
        'Asia/Kolkata',
        new Date('2027-02-14T05:00Z'),
      ).overdue,
    ).toBe(1)
  })
  it('combines title, assignment, event and overdue filters without treating search as regex', () => {
    const tasks = [
      task,
      { ...task, id: '2', title: 'Transfers', status: 'DONE' as const },
      { ...task, id: '3', title: 'Confirm venue', assigneeUserId: '' },
    ]
    expect(
      filterTasks(
        tasks,
        { ...emptyTaskFilters, search: 'MEHENDI', mine: true, overdueOnly: true },
        'a',
        new Date('2027-02-15'),
      ),
    ).toEqual([task])
    expect(
      filterTasks(tasks, { ...emptyTaskFilters, assignee: 'none' }, 'a', new Date()),
    ).toHaveLength(1)
    expect(filterTasks(tasks, { ...emptyTaskFilters, search: '.*' }, 'a', new Date())).toHaveLength(
      0,
    )
    expect(
      filterTasks(
        tasks,
        { ...emptyTaskFilters, dueToday: true },
        'a',
        new Date('2027-02-14T05:00Z'),
      ),
    ).toHaveLength(2)
  })
  it('distinguishes unassigned and former members', () => {
    expect(assigneeLabel('', [])).toBe('Unassigned')
    expect(assigneeLabel('a', [{ userId: 'a', name: 'Neha', active: false }])).toBe(
      'Neha (Former member)',
    )
  })
})
