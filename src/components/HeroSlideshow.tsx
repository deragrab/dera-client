import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ChevronLeft, ChevronRight, MessageCircle, Pause, Play } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useWhatsApp } from '../lib/hooks'
import { useUi } from '../lib/stores'
import type { CampaignSlide } from '../lib/types'
import { CampaignScene } from './art'
import { useHeroShape } from '../lib/media'
import { HeroVideo } from './HeroVideo'

const SCENE_SECONDS = 7

/**
 * Homepage hero: a slideshow of campaign films.
 * - Each slide plays its video (muted, inline). Slides without a video yet show an animated scene.
 * - A slide advances when its progress bar finishes: the video's own length, or 7s for scenes.
 * - Pause/play, previous/next, swipe, and arrow keys. Pauses while the tab is hidden.
 * - Cloudinary videos play the version made for the screen's shape at upload (1920×1080 wide,
 *   4:5 tablet, 9:16 phone), cropped to keep the subject in frame. While a fresh upload's versions
 *   are still being made, or if one fails, the original plays instead. Always full screen.
 */
export function HeroSlideshow({ slides }: { slides: CampaignSlide[] }) {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [durations, setDurations] = useState<Record<string, number>>({})
  const [cycle, setCycle] = useState(0) // restarts the progress animation when the same slide replays
  const reduce = useReducedMotion()
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({})
  const shape = useHeroShape()
  const wa = useWhatsApp()
  const slide = slides[index]
  const light = slide.theme !== 'cream'
  const setUi = useUi((s) => s.set)

  useEffect(() => {
    setUi({ heroDark: light })
    return () => setUi({ heroDark: true })
  }, [light, setUi])

  const go = useCallback(
    (dir: 1 | -1) => {
      setIndex((i) => (i + dir + slides.length) % slides.length)
      setCycle((c) => c + 1)
    },
    [slides.length],
  )
  const goTo = (i: number) => {
    setIndex(i)
    setCycle((c) => c + 1)
  }

  // Play the active video from the start, pause the rest.
  useEffect(() => {
    Object.entries(videoRefs.current).forEach(([id, v]) => {
      if (!v) return
      if (id === slide._id) {
        v.currentTime = 0
        if (!paused) v.play().catch(() => undefined)
      } else v.pause()
    })
  }, [slide._id, cycle]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const v = videoRefs.current[slide._id]
    if (!v) return
    if (paused) v.pause()
    else v.play().catch(() => undefined)
  }, [paused, slide._id])

  useEffect(() => {
    const onVis = () => document.hidden && setPaused(true)
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  const seconds = slide.videoUrl ? (durations[slide._id] ?? 8) : SCENE_SECONDS
  const textColor = light ? 'text-cream' : 'text-ink'

  return (
    <section
      className="relative h-[calc(100svh-36px)] min-h-[600px] overflow-clip bg-espresso-deep"
      aria-roledescription="carousel"
      aria-label="Campaigns"
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') go(1)
        if (e.key === 'ArrowLeft') go(-1)
      }}
    >
      {/* Slides */}
      <motion.div
        className="absolute inset-0 overflow-clip"
        drag="x"
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.08}
        onDragEnd={(_, info) => {
          if (info.offset.x < -60) go(1)
          else if (info.offset.x > 60) go(-1)
        }}
      >
        <AnimatePresence initial={false}>
          <motion.div
            key={slide._id + cycle}
            className="absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
            aria-roledescription="slide"
            aria-label={`${index + 1} of ${slides.length}: ${slide.title}`}
          >
            <motion.div className="absolute inset-0" initial={{ scale: reduce ? 1 : 1.07 }} animate={{ scale: 1 }} transition={{ duration: seconds + 1.2, ease: 'linear' }}>
              {slide.videoUrl ? (
                <HeroVideo
                  url={slide.videoUrl}
                  poster={slide.posterUrl}
                  shape={shape}
                  aspect={slide.videoAspect ?? undefined}
                  videoRef={(el) => {
                    videoRefs.current[slide._id] = el
                  }}
                  onDuration={(d) => setDurations((m) => ({ ...m, [slide._id]: d }))}
                />
              ) : (
                <CampaignScene theme={slide.theme} className="absolute inset-0" />
              )}
            </motion.div>
            {slide.videoUrl && <div className="absolute inset-0 bg-gradient-to-r from-espresso-deep/70 via-espresso-deep/20 to-transparent" />}
          </motion.div>
        </AnimatePresence>
      </motion.div>

      {/* Copy */}
      <div className="pointer-events-none relative mx-auto flex h-full max-w-[1400px] flex-col justify-end px-5 pb-44 md:px-8 md:pb-32">
        <AnimatePresence mode="wait">
          <motion.div
            key={slide._id}
            className={`pointer-events-auto max-w-[640px] ${textColor}`}
            initial="hidden"
            animate="show"
            exit="exit"
            variants={{ hidden: {}, show: { transition: { staggerChildren: 0.08, delayChildren: 0.35 } }, exit: { opacity: 0, transition: { duration: 0.3 } } }}
          >
            {[
              <p key="e" className="text-[15px] opacity-80">{slide.eyebrow}</p>,
              <h1 key="t" className="font-condensed mt-3 text-[clamp(48px,7.5vw,112px)] font-extrabold leading-[0.9] tracking-[-0.02em]">{slide.title}</h1>,
              <p key="s" className="mt-5 max-w-[44ch] text-[17px] leading-relaxed opacity-85">{slide.subtitle}</p>,
              <div key="c" className="mt-8 flex flex-wrap gap-3">
                <Link to={slide.ctaHref} className={`rounded-full px-6 py-3.5 text-[15px] font-semibold transition-transform active:scale-[0.97] ${light ? 'bg-cream text-ink' : 'bg-espresso text-cream'}`}>
                  {slide.ctaLabel}
                </Link>
                <a href={wa(`Hi Dera, I saw "${slide.title}" and want to order.`)} target="_blank" rel="noreferrer" className={`flex items-center gap-2 rounded-full border px-6 py-3.5 text-[15px] font-semibold backdrop-blur-sm transition-colors ${light ? 'border-cream/40 hover:bg-cream/10' : 'border-ink/25 hover:bg-ink/5'}`}>
                  <MessageCircle className="size-[18px]" />
                  Order on WhatsApp
                </a>
              </div>,
            ].map((el, i) => (
              <motion.div key={i} variants={{ hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0, transition: { duration: 0.7, ease: [0.22, 1, 0.36, 1] } } }}>
                {el}
              </motion.div>
            ))}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Controls */}
      <div className={`absolute inset-x-0 bottom-0 ${textColor}`}>
        <div className="mx-auto flex max-w-[1400px] items-center gap-5 px-5 pb-20 pr-20 md:px-8 md:pb-8 md:pr-24">
          <div className="flex flex-1 gap-3">
            {slides.map((s, i) => (
              <button key={s._id} onClick={() => goTo(i)} className="group flex-1 py-3 text-left" aria-label={`Go to ${s.title}`} aria-current={i === index}>
                <span className={`block h-[2px] overflow-hidden rounded-full ${light ? 'bg-cream/25' : 'bg-ink/15'}`}>
                  {i < index && <span className={`block h-full ${light ? 'bg-cream' : 'bg-ink'}`} />}
                  {i === index && (
                    <span
                      key={cycle}
                      className={`block h-full origin-left ${light ? 'bg-cream' : 'bg-ink'}`}
                      style={{ animation: `progress ${seconds}s linear forwards`, animationPlayState: paused ? 'paused' : 'running' }}
                      onAnimationEnd={() => go(1)}
                    />
                  )}
                </span>
                <span className={`mt-2.5 hidden text-[13px] transition-opacity md:block ${i === index ? 'opacity-100' : 'opacity-55 group-hover:opacity-90'}`}>{s.eyebrow}</span>
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1">
            <button onClick={() => go(-1)} className="hidden size-10 md:grid place-items-center rounded-full hover:bg-current/10" aria-label="Previous campaign">
              <ChevronLeft className="size-5" />
            </button>
            <button onClick={() => setPaused((p) => !p)} className="grid size-10 place-items-center rounded-full hover:bg-current/10" aria-label={paused ? 'Play slideshow' : 'Pause slideshow'}>
              {paused ? <Play className="size-4" /> : <Pause className="size-4" />}
            </button>
            <button onClick={() => go(1)} className="hidden size-10 md:grid place-items-center rounded-full hover:bg-current/10" aria-label="Next campaign">
              <ChevronRight className="size-5" />
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
