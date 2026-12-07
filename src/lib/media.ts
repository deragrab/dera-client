import { useEffect, useState } from 'react'

/**
 * Screen shapes the hero serves a video for. Cloudinary makes each version from the one upload,
 * cropping with automatic gravity (g_auto) so the subject stays in frame.
 */
export type HeroShape = 'portrait' | 'tablet' | 'wide'

/**
 * Hero video versions, made by Cloudinary right after upload (eager). KEEP IN SYNC with
 * backend/src/services/media.ts: the URL must match exactly to get the ready-made version.
 */
export const HERO_VIDEO: Record<HeroShape, string> = {
  wide: 'ar_16:9,c_fill,g_auto,w_1920/q_auto,f_mp4', // laptops and desktops, 1920×1080
  tablet: 'ar_4:5,c_fill,g_auto,w_1200/q_auto,f_mp4', // upright tablets, square-ish windows
  portrait: 'ar_9:16,c_fill,g_auto,w_1080/q_auto,f_mp4', // phones held upright, 1080×1920
}
/** Posters (images) are cut on the fly, which Cloudinary handles for any size. */
const POSTER: Record<HeroShape, string> = {
  wide: 'ar_16:9,c_fill,g_auto,w_1920/q_auto,f_auto',
  tablet: 'ar_4:5,c_fill,g_auto,w_1200/q_auto,f_auto',
  portrait: 'ar_9:16,c_fill,g_auto,w_1080/q_auto,f_auto',
}

/** Picks the shape for the current window and updates when the phone rotates or the window resizes. */
export function useHeroShape(): HeroShape {
  const get = (): HeroShape => {
    if (typeof window === 'undefined') return 'wide'
    const ratio = window.innerWidth / window.innerHeight
    return ratio < 0.75 ? 'portrait' : ratio < 1.15 ? 'tablet' : 'wide'
  }
  const [shape, setShape] = useState(get)
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>
    const on = () => {
      clearTimeout(t)
      t = setTimeout(() => setShape(get()), 200) // wait for the resize to settle
    }
    window.addEventListener('resize', on)
    return () => {
      clearTimeout(t)
      window.removeEventListener('resize', on)
    }
  }, [])
  return shape
}

const CLOUDINARY = /res\.cloudinary\.com\/[^/]+\/(video|image)\/upload\//

/** The plain original: strips the old q_auto,f_auto prefix that earlier versions saved. */
export const originalMediaUrl = (url: string | undefined) => url?.replace('/upload/q_auto,f_auto/', '/upload/')

/**
 * The version of a Cloudinary hero video or poster for a screen shape. Videos point at the
 * ready-made versions (no file extension, format comes from f_mp4). Links from anywhere else are unchanged.
 */
export function shapedMediaUrl(url: string | undefined, shape: HeroShape): string | undefined {
  const m = url?.match(CLOUDINARY)
  if (!url || !m) return url
  const [head, rest] = originalMediaUrl(url)!.split('/upload/')
  if (m[1] === 'video' && !/\.(jpe?g|png|webp)$/i.test(rest)) {
    return `${head}/upload/${HERO_VIDEO[shape]}/${rest.replace(/\.[a-z0-9]+$/i, '')}`
  }
  // A poster taken from a video (so_2 = the frame at 2s) keeps its start offset first.
  const offset = rest.match(/^so_\d+(\.\d+)?\//)?.[0] ?? ''
  return `${head}/upload/${offset}${POSTER[shape]}/${rest.slice(offset.length)}`
}
