export const PHOTO_MAX_BYTES = 10 * 1024 * 1024
export const PHOTO_DISPLAY_MAX = 3 * 1024 * 1024
export const PHOTO_THUMB_MAX = 200 * 1024
export const PHOTO_RESERVATION = PHOTO_DISPLAY_MAX + PHOTO_THUMB_MAX
export const WEDDING_PHOTO_LIMIT = 2 * 1024 * 1024 * 1024
export type AlbumInput = {
  title: string
  description: string
  eventId: string
  visibility: 'PUBLIC_WITHIN_WEDDING' | 'UNLISTED'
}
export type Album = AlbumInput & {
  id: string
  state: 'DRAFT' | 'PUBLISHED' | 'DISABLED'
  version: number
  position: number
  photoCount: number
  usedBytes: number
  coverPhotoId: string | null
  eventName: string
}
export type Photo = {
  id: string
  width: number
  height: number
  displayName: string
  bytes: number
}
export type MediaWorkspace = {
  albums: Album[]
  events: { id: string; name: string; state: string }[]
  readOnly: boolean
  usedBytes: number
  reservedBytes: number
  limitBytes: number
}
export type MediaAccess = {
  scope: 'manager' | 'view' | 'invitation' | 'upload'
  token?: string
  albumId?: string
}
export type GuestMedia = {
  title: string
  contactName: string
  contactPhone: string
  albums: Album[]
  uploadClosed?: boolean
}
export class MediaError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message)
  }
}
export function mediaId(value: unknown, label = 'identifier'): string {
  if (typeof value !== 'string' || !/^[a-f0-9]{24}$/i.test(value))
    throw new MediaError(`Invalid ${label}.`)
  return value.toLowerCase()
}
export function text(value: unknown, max: number, label: string) {
  if (typeof value !== 'string' || value.length > max)
    throw new MediaError(`Use at most ${max} characters for ${label}.`)
  return value.trim()
}
export function validateAlbum(value: unknown): AlbumInput {
  const b = (value || {}) as Record<string, unknown>,
    title = text(b['title'], 120, 'album title')
  if (!title) throw new MediaError('Give your album a title.')
  if (!['PUBLIC_WITHIN_WEDDING', 'UNLISTED'].includes(b['visibility'] as string))
    throw new MediaError('Choose an album visibility.')
  return {
    title,
    description: text(b['description'] ?? '', 1000, 'description'),
    eventId: b['eventId'] ? mediaId(b['eventId'], 'event') : '',
    visibility: b['visibility'] as AlbumInput['visibility'],
  }
}
export function validateUpload(value: unknown) {
  const b = (value || {}) as Record<string, unknown>,
    id = mediaId(b['uploadId'], 'upload'),
    size = b['size']
  if (!Number.isSafeInteger(size) || (size as number) < 1 || (size as number) > PHOTO_MAX_BYTES)
    throw new MediaError('Choose a photo no larger than 10 MB.', 422)
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(b['contentType'] as string))
    throw new MediaError(
      'Choose a JPEG, PNG, or WebP photo. HEIC and videos are not supported.',
      422,
    )
  if (b['permission'] !== true)
    throw new MediaError('Confirm that you have permission to share these photos.')
  return {
    id,
    size: size as number,
    contentType: b['contentType'] as string,
    displayName: text(b['displayName'] ?? '', 80, 'display name'),
  }
}
export function formatBytes(n: number) {
  return n >= 1024 ** 3
    ? `${(n / 1024 ** 3).toFixed(1)} GB`
    : n >= 1024 ** 2
      ? `${(n / 1024 ** 2).toFixed(1)} MB`
      : `${Math.ceil(n / 1024)} KB`
}
