import { describe, it, expect } from 'vitest'
import { validateAlbum, validateUpload, PHOTO_MAX_BYTES } from '@/lib/media-validation'
describe('album and upload input', () => {
  it('requires a title and scopes event identifiers', () => {
    expect(() => validateAlbum({ title: ' ', description: '', visibility: 'UNLISTED' })).toThrow(
      'title',
    )
    expect(
      validateAlbum({
        title: ' Haldi ',
        description: ' Memories ',
        eventId: '',
        visibility: 'UNLISTED',
      }),
    ).toEqual({ title: 'Haldi', description: 'Memories', eventId: '', visibility: 'UNLISTED' })
    expect(() =>
      validateAlbum({
        title: 'Haldi',
        description: '',
        eventId: 'foreign',
        visibility: 'UNLISTED',
      }),
    ).toThrow('event')
  })
  it('bounds upload size, format, identity and permission', () => {
    const input = {
      uploadId: '000000000000000000000001',
      size: 100,
      contentType: 'image/jpeg',
      displayName: ' Guest ',
      permission: true,
    }
    expect(validateUpload(input)).toMatchObject({ size: 100, displayName: 'Guest' })
    expect(() => validateUpload({ ...input, size: PHOTO_MAX_BYTES + 1 })).toThrow('10 MB')
    expect(() => validateUpload({ ...input, contentType: 'image/heic' })).toThrow('HEIC')
    expect(() => validateUpload({ ...input, permission: false })).toThrow('permission')
    expect(() => validateUpload({ ...input, uploadId: '../photo' })).toThrow('upload')
  })
})
