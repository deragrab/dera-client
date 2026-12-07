import { useState } from 'react'
import { originalMediaUrl, shapedMediaUrl, type HeroShape } from '../lib/media'

/**
 * One hero video, always filling the hero edge to edge (cropped to fit the screen).
 * Plays the version Cloudinary made for the screen's shape, or the original while it's not ready.
 */
export function HeroVideo({
  url,
  poster,
  shape,
  aspect: knownAspect,
  videoRef,
  onDuration,
}: {
  url: string
  poster?: string
  shape: HeroShape
  /** Width ÷ height of the uploaded video, if the admin recorded it. */
  aspect?: number
  videoRef: (el: HTMLVideoElement | null) => void
  onDuration: (seconds: number) => void
}) {
  const [failed, setFailed] = useState(false) // the screen-shaped version isn't ready or failed → play the original
  const isCloudinary = url.includes('res.cloudinary.com')
  // A vertical upload uses the sharp 1080×1920 phone version on upright tablets too: the 4:5
  // tablet version would be a crop of it stretched wider than the original, so softer.
  const version: HeroShape = knownAspect !== undefined && knownAspect < 0.9 && shape === 'tablet' ? 'portrait' : shape
  const src = failed || !isCloudinary ? originalMediaUrl(url) : shapedMediaUrl(url, version)
  const posterSrc = poster && !failed && poster.includes('res.cloudinary.com') ? shapedMediaUrl(poster, version) : originalMediaUrl(poster)

  return (
    <div className="absolute inset-0">
      <video
        ref={videoRef}
        key={src}
        className="h-full w-full object-cover"
        src={src}
        poster={posterSrc || undefined}
        onError={() => !failed && isCloudinary && setFailed(true)}
        muted
        playsInline
        autoPlay
        preload="auto"
        onLoadedMetadata={(e) => {
          const v = e.currentTarget
          if (Number.isFinite(v.duration) && v.duration > 1) onDuration(v.duration)
        }}
      />
    </div>
  )
}
