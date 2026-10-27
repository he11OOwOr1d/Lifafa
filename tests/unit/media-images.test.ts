// @vitest-environment node
import { describe, it, expect } from 'vitest'
import sharp from 'sharp'
import { normalizePhoto } from '@/lib/media/images'
describe('photo normalization', () => {
  it('strips EXIF/GPS and generates bounded WebP display and thumbnail variants', async () => {
    const source = await sharp({
      create: { width: 3000, height: 1600, channels: 3, background: '#b58952' },
    })
      .jpeg()
      .withMetadata({ exif: { IFD0: { Artist: 'PRIVATE AUTHOR' }, IFD3: { GPSLatitudeRef: 'N' } } })
      .toBuffer()
    const result = await normalizePhoto(source),
      display = await sharp(result.display).metadata(),
      thumb = await sharp(result.thumbnail).metadata()
    expect(display.format).toBe('webp')
    expect(display.width).toBe(2400)
    expect(display.exif).toBeUndefined()
    expect(display.xmp).toBeUndefined()
    expect(thumb.width).toBe(480)
    expect(result.display.length).toBeLessThan(3 * 1024 * 1024)
    expect(result.thumbnail.length).toBeLessThan(200 * 1024)
  })
  it('rejects SVG, HEIC-shaped input, truncated photos and animation', async () => {
    await expect(normalizePhoto(Buffer.from('<svg/>'))).rejects.toMatchObject({ status: 422 })
    await expect(normalizePhoto(Buffer.from('....ftypheic'))).rejects.toMatchObject({ status: 422 })
    await expect(normalizePhoto(Buffer.from([255, 216, 255, 0]))).rejects.toMatchObject({
      status: 422,
    })
    const gif = Buffer.from(
      'R0lGODlhAQABAIAAAP///wAAACH5BAAAAAAALAAAAAABAAEAAAICRAEAOw==',
      'base64',
    )
    await expect(normalizePhoto(gif)).rejects.toMatchObject({ status: 422 })
  })
})
