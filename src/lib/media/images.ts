import sharp from 'sharp'
import {
  MediaError,
  PHOTO_MAX_BYTES,
  PHOTO_DISPLAY_MAX,
  PHOTO_THUMB_MAX,
} from '@/lib/media-validation'
export async function normalizePhoto(bytes: Buffer) {
  if (!bytes.length || bytes.length > PHOTO_MAX_BYTES)
    throw new MediaError('Choose a photo no larger than 10 MB.', 422)
  const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
    png = bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
    webp = bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP'
  if (!jpeg && !png && !webp)
    throw new MediaError('This file is not a supported JPEG, PNG, or WebP photo.', 422)
  try {
    const image = sharp(bytes, { limitInputPixels: 40000000, failOn: 'warning', animated: true }),
      meta = await image.metadata()
    if (!['jpeg', 'png', 'webp'].includes(meta.format || '') || (meta.pages || 1) !== 1)
      throw new MediaError('Animated or unsupported photos cannot be uploaded.', 422)
    const display = await image
      .rotate()
      .resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true })
    const thumbnail = await sharp(display.data)
      .resize({ width: 480, height: 480, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 72 })
      .toBuffer()
    if (display.data.length > PHOTO_DISPLAY_MAX || thumbnail.length > PHOTO_THUMB_MAX)
      throw new MediaError(
        'This photo could not be optimized safely. Please choose a smaller photo.',
        422,
      )
    return {
      display: display.data,
      thumbnail,
      width: display.info.width,
      height: display.info.height,
    }
  } catch (e) {
    if (e instanceof MediaError) throw e
    throw new MediaError(
      'This file could not be read as a valid photo. Please choose another image.',
      422,
    )
  }
}
