import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
const mocks = vi.hoisted(() => ({ request: vi.fn(), id: 0 }))
vi.mock('@/components/media/client', () => ({
  mediaRequest: mocks.request,
  clientId: () => String(++mocks.id).padStart(24, '0'),
  MediaRequestError: class extends Error {
    status = 503
  },
}))
import { UploadPanel } from '@/components/media/upload-panel'
beforeEach(() => {
  vi.clearAllMocks()
  mocks.id = 0
  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    value: vi.fn(() => `blob:photo-${mocks.id}`),
  })
  Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() })
})
afterEach(() => vi.unstubAllGlobals())
describe('photo upload batches', () => {
  it('requires explicit permission and rejects unsupported files before network calls', async () => {
    render(
      <UploadPanel
        access={{ scope: 'upload', token: 'test', albumId: 'album' }}
        onDone={vi.fn()}
      />,
    )
    fireEvent.change(screen.getByLabelText('Choose photos'), {
      target: { files: [new File(['x'], 'video.mov', { type: 'video/quicktime' })] },
    })
    expect(screen.getByRole('alert')).toHaveTextContent('Unsupported format')
    expect(screen.getByRole('button', { name: 'Upload photos' })).toBeDisabled()
    expect(mocks.request).not.toHaveBeenCalled()
  })
  it('enforces the 20-file batch bound without discarding the previous selection', () => {
    render(<UploadPanel access={{ scope: 'manager', albumId: 'album' }} onDone={vi.fn()} />)
    fireEvent.change(screen.getByLabelText('Choose photos'), {
      target: {
        files: Array.from(
          { length: 21 },
          (_, i) => new File(['x'], `${i}.png`, { type: 'image/png' }),
        ),
      },
    })
    expect(screen.getByRole('alert')).toHaveTextContent('up to 20 photos')
    expect(screen.queryByText('0.png')).not.toBeInTheDocument()
  })
  it('preserves partial success and retries only failed file identities', async () => {
    let second = 0
    mocks.request.mockImplementation(async (_access, body) => {
      if (body.uploadId.endsWith('1')) return { complete: true, photoId: 'one' }
      if (++second === 1) throw new Error('Connection interrupted')
      return { complete: true, photoId: 'two' }
    })
    render(<UploadPanel access={{ scope: 'manager', albumId: 'album' }} onDone={vi.fn()} />)
    fireEvent.change(screen.getByLabelText('Choose photos'), {
      target: {
        files: [
          new File(['1'], 'first.png', { type: 'image/png' }),
          new File(['2'], 'second.png', { type: 'image/png' }),
        ],
      },
    })
    await userEvent.click(screen.getByRole('checkbox'))
    await userEvent.click(screen.getByRole('button', { name: 'Upload photos' }))
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(
        '1 photo uploaded successfully · 1 need attention',
      ),
    )
    await userEvent.click(screen.getByRole('button', { name: 'Retry failed photos' }))
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('2 photos uploaded successfully'),
    )
    expect(mocks.request.mock.calls.map((c) => c[1].uploadId)).toEqual([
      '000000000000000000000001',
      '000000000000000000000002',
      '000000000000000000000002',
    ])
  })
})
