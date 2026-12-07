import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowDown, ArrowUp, ImagePlus, Plus, Upload, Video } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { CampaignScene } from '../../components/art'
import type { CampaignSlide } from '../../lib/types'
import { DEMO } from '../../lib/api'
import { adminApi, type CampaignInput } from '../api'
import { optimisedVideoUrl, posterFromVideo } from '../upload'
import { Button, Card, Drawer, Field, inputCls, PageHead, Toggle } from '../ui'
import { useStaffAuth } from '../../lib/stores'

type Slide = CampaignSlide & { active?: boolean }
const blank: CampaignInput = { title: '', eyebrow: '', subtitle: '', videoUrl: '', posterUrl: '', ctaLabel: 'Shop now', ctaHref: '/shop', theme: 'espresso', active: true }

function Thumb({ s }: { s: Partial<Slide> }) {
  return (
    <div className="relative aspect-video overflow-hidden rounded-xl bg-espresso-deep">
      {s.videoUrl ? <video src={s.videoUrl} poster={s.posterUrl || undefined} muted playsInline autoPlay loop className="h-full w-full object-cover" /> : <CampaignScene theme={s.theme ?? 'espresso'} className="absolute inset-0" />}
      <div className={`absolute inset-x-0 bottom-0 p-4 ${s.theme === 'cream' && !s.videoUrl ? 'text-ink' : 'text-cream'}`}>
        <p className="text-[11px] opacity-80">{s.eyebrow}</p>
        <p className="font-condensed text-[22px] font-extrabold leading-none">{s.title || 'Slide title'}</p>
      </div>
      {!s.videoUrl && <span className="absolute right-2 top-2 rounded-full bg-cream/90 px-2 py-0.5 text-[11px] font-semibold text-ink">No video yet</span>}
    </div>
  )
}

const MAX_MB = 200

/** Reads duration and size of a local video file so we can warn before uploading. */
function probe(file: File): Promise<{ seconds: number; width: number; height: number }> {
  return new Promise((resolve) => {
    const v = document.createElement('video')
    v.preload = 'metadata'
    v.onloadedmetadata = () => {
      resolve({ seconds: v.duration, width: v.videoWidth, height: v.videoHeight })
      URL.revokeObjectURL(v.src)
    }
    v.onerror = () => resolve({ seconds: 0, width: 0, height: 0 })
    v.src = URL.createObjectURL(file)
  })
}

function Progress({ pct, label }: { pct: number; label: string }) {
  return (
    <div aria-live="polite">
      <div className="flex justify-between text-[12px] text-ink/60">
        <span>{label}</span>
        <span className="tabular">{pct}%</span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-ink/10">
        <div className="h-full rounded-full bg-espresso transition-[width]" style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

function MediaFields({ f, set }: { f: CampaignInput; set: <K extends keyof CampaignInput>(k: K, v: CampaignInput[K]) => void }) {
  const [videoPct, setVideoPct] = useState<number | null>(null)
  const [posterPct, setPosterPct] = useState<number | null>(null)
  const [notes, setNotes] = useState<string[]>([])
  const [error, setError] = useState('')
  const isCloudinary = !!f.videoUrl?.includes('res.cloudinary.com')

  const uploadVideo = async (file: File) => {
    setError('')
    setNotes([])
    if (!file.type.startsWith('video/')) return setError('Choose a video file, like an MP4 or MOV.')
    if (file.size > MAX_MB * 1024 * 1024) return setError(`This file is ${Math.round(file.size / 1048576)} MB. Export it under ${MAX_MB} MB (1080p, H.264) and try again.`)
    const meta = await probe(file)
    const n: string[] = []
    if (meta.seconds > 20) n.push(`It runs ${Math.round(meta.seconds)} seconds. The slide waits for the video to end, so 6 to 15 seconds keeps the slideshow moving.`)
    if (meta.width && Math.max(meta.width, meta.height) < 1280) n.push(`It is ${meta.width}×${meta.height}. It may look soft on large screens; 1920×1080 (or 1080×1920 vertical) is best.`)
    if (meta.width && meta.height > meta.width * 1.1)
      n.push('It is a vertical video. It fills phones perfectly, but on laptops and desktops it is enlarged and the top and bottom are cropped, so it can look softer there. A landscape (16:9) version looks best on big screens.')
    if (meta.width > 1920 || meta.height > 1920) n.push(`It is ${meta.width}×${meta.height}. That's fine: visitors get a 1920×1080 version (and smaller ones for phones and tablets), never this original.`)
    if (file.size > 100 * 1024 * 1024) n.push(`It is ${Math.round(file.size / 1048576)} MB. Cloudinary's free plan only accepts videos up to 100 MB, so this may be rejected unless you're on a paid plan.`)
    setNotes(n)
    try {
      setVideoPct(0)
      const url = await adminApi.upload(file, 'campaigns', setVideoPct)
      set('videoUrl', optimisedVideoUrl(url))
      if (meta.width && meta.height) set('videoAspect', Math.round((meta.width / meta.height) * 1000) / 1000)
      if (url.includes('res.cloudinary.com'))
        setNotes((prev) => [...prev, 'Uploaded. Cloudinary is now making the 1920×1080, tablet and phone versions, which takes a few minutes for a long or large file. Until they are ready, the homepage plays the original.'])
      if (!f.posterUrl || f.posterUrl.includes('/so_')) set('posterUrl', posterFromVideo(url))
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setVideoPct(null)
    }
  }

  const uploadPoster = async (file: File) => {
    setError('')
    if (!file.type.startsWith('image/')) return setError('Choose an image file, like a JPG or PNG.')
    try {
      setPosterPct(0)
      set('posterUrl', await adminApi.upload(file, 'campaigns', setPosterPct))
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setPosterPct(null)
    }
  }

  return (
    <div className="space-y-4 sm:col-span-2">
      <Card className="space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[14px] font-semibold">Campaign video</p>
            <p className="text-[12px] text-ink/55">MP4 or MOV, up to {MAX_MB} MB. It plays muted, so cut it to work without sound.</p>
          </div>
          <label className={`inline-flex cursor-pointer items-center gap-2 rounded-full bg-espresso px-4 py-2.5 text-[14px] font-semibold text-cream hover:bg-espresso-deep ${videoPct !== null ? 'pointer-events-none opacity-60' : ''}`}>
            <Upload className="size-4" />
            {f.videoUrl ? 'Replace video' : 'Upload video'}
            <input type="file" accept="video/mp4,video/quicktime,video/webm" className="sr-only" onChange={(e) => e.target.files?.[0] && uploadVideo(e.target.files[0])} disabled={videoPct !== null} />
          </label>
        </div>
        {videoPct !== null && <Progress pct={videoPct} label="Uploading video to Cloudinary" />}
        {notes.map((n) => (
          <p key={n} className="rounded-lg bg-[#f5e3c4] px-3 py-2 text-[12px] text-[#7a4a12]">{n}</p>
        ))}
        {f.videoUrl && (
          <div className="flex items-center justify-between gap-3 text-[12px]">
            <span className="truncate text-ink/60">{f.videoUrl.startsWith('blob:') ? 'Video from your computer (demo preview only)' : f.videoUrl}</span>
            <button type="button" onClick={() => (set('videoUrl', ''), set('videoAspect', null))} className="shrink-0 font-semibold underline underline-offset-2">Remove</button>
          </div>
        )}
      </Card>

      <Card className="space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[14px] font-semibold">Poster image</p>
            <p className="text-[12px] text-ink/55">Shown while the video loads and on slow connections.</p>
          </div>
          <label className={`inline-flex cursor-pointer items-center gap-2 rounded-full border border-ink/15 px-4 py-2.5 text-[14px] font-semibold hover:border-ink/40 ${posterPct !== null ? 'pointer-events-none opacity-60' : ''}`}>
            <ImagePlus className="size-4" />
            Upload poster
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => e.target.files?.[0] && uploadPoster(e.target.files[0])} />
          </label>
        </div>
        {posterPct !== null && <Progress pct={posterPct} label="Uploading poster" />}
        {isCloudinary && (
          <div className="flex flex-wrap items-center gap-2 text-[13px]">
            <span className="text-ink/60">Or use a frame from the video at</span>
            {[0, 1, 2, 3, 5].map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => set('posterUrl', posterFromVideo(f.videoUrl!, sec))}
                className={`tabular rounded-full px-2.5 py-1 font-semibold ${f.posterUrl === posterFromVideo(f.videoUrl!, sec) ? 'bg-espresso text-cream' : 'border border-ink/15'}`}
              >
                {sec}s
              </button>
            ))}
          </div>
        )}
        {f.posterUrl && <img src={f.posterUrl} alt="Poster preview" className="h-24 rounded-lg object-cover" />}
      </Card>

      {error && <p className="text-[13px] font-medium text-[#b42318]">{error}</p>}
      {DEMO && <p className="text-[12px] text-ink/55">Demo: uploads stay on this computer and play in this preview only. With the backend and Cloudinary keys set, they upload for real.</p>}

      <details className="text-[13px]">
        <summary className="cursor-pointer font-semibold text-ink/70">Paste links instead</summary>
        <div className="mt-3 grid gap-3">
          <Field label="Video URL" htmlFor="cv">
            <input id="cv" value={f.videoUrl ?? ''} onChange={(e) => (set('videoUrl', e.target.value), set('videoAspect', null))} placeholder="https://res.cloudinary.com/…/campaign.mp4" className={inputCls} />
          </Field>
          <Field label="Poster URL" htmlFor="cp">
            <input id="cp" value={f.posterUrl ?? ''} onChange={(e) => set('posterUrl', e.target.value)} placeholder="https://" className={inputCls} />
          </Field>
        </div>
      </details>
    </div>
  )
}

function SlideForm({ slide, onDone }: { slide: Slide | null; onDone: () => void }) {
  const qc = useQueryClient()
  const [f, setF] = useState<CampaignInput>(() => (slide ? { ...blank, ...slide } : blank))
  const [err, setErr] = useState('')
  const [confirm, setConfirm] = useState(false)
  // Support can hide a slide (switch off "Show on the homepage"); deleting for good is for admins.
  const isAdmin = useStaffAuth((x) => x.user?.role === 'admin')
  const set = <K extends keyof CampaignInput>(k: K, v: CampaignInput[K]) => setF((x) => ({ ...x, [k]: v }))
  const done = () => {
    qc.invalidateQueries({ queryKey: ['admin', 'campaigns'] })
    qc.invalidateQueries({ queryKey: ['hero'] })
    onDone()
  }
  const save = useMutation({ mutationFn: () => adminApi.saveCampaign(slide?._id ?? null, f), onSuccess: done, onError: (e) => setErr((e as Error).message) })
  const del = useMutation({ mutationFn: () => adminApi.deleteCampaign(slide!._id), onSuccess: done })
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (f.title.trim().length < 2) return setErr('Give the slide a title.')
    if (!f.ctaHref.startsWith('/')) return setErr('The button link must be a page on the store, starting with /.')
    if (f.videoUrl && !/^(https?:|blob:)/.test(f.videoUrl)) return setErr('The video link must start with https://')
    setErr('')
    save.mutate()
  }
  return (
    <form onSubmit={submit} className="space-y-5 p-6" noValidate>
      <Thumb s={f} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Small line above the title" htmlFor="ce"><input id="ce" value={f.eyebrow ?? ''} onChange={(e) => set('eyebrow', e.target.value)} placeholder="Drop 04, opens Friday" className={inputCls} /></Field>
        <Field label="Title" htmlFor="ct"><input id="ct" value={f.title} onChange={(e) => set('title', e.target.value)} placeholder="Third Mainland." className={inputCls} /></Field>
        <Field label="Supporting line" htmlFor="cs" className="sm:col-span-2"><input id="cs" value={f.subtitle ?? ''} onChange={(e) => set('subtitle', e.target.value)} className={inputCls} /></Field>
        <MediaFields f={f} set={set} />
        <Field label="Button text" htmlFor="cl"><input id="cl" value={f.ctaLabel} onChange={(e) => set('ctaLabel', e.target.value)} className={inputCls} /></Field>
        <Field label="Button link" htmlFor="ch"><input id="ch" value={f.ctaHref} onChange={(e) => set('ctaHref', e.target.value)} placeholder="/shop/bottoms" className={inputCls} /></Field>
        <Field label="Text colour" htmlFor="cth" hint="Light text suits dark footage, dark text suits bright footage.">
          <select id="cth" value={f.theme} onChange={(e) => set('theme', e.target.value as CampaignSlide['theme'])} className={inputCls}>
            <option value="espresso">Light text, espresso placeholder</option>
            <option value="dusk">Light text, dusk placeholder</option>
            <option value="cream">Dark text, cream placeholder</option>
          </select>
        </Field>
        <div className="flex items-end pb-2"><Toggle checked={f.active !== false} onChange={(v) => set('active', v)} label="Show on the homepage" /></div>
      </div>
      {err && <p className="text-[13px] font-medium text-[#b42318]">{err}</p>}
      <div className="flex flex-wrap items-center gap-3 border-t border-ink/10 pt-5">
        <Button disabled={save.isPending} className="px-6 py-3">{save.isPending ? 'Saving…' : slide ? 'Save slide' : 'Add slide'}</Button>
        <Button type="button" variant="quiet" onClick={onDone}>Cancel</Button>
        {slide && isAdmin && (
          <span className="ml-auto">
            {confirm ? (
              <span className="flex items-center gap-2 text-[13px]">
                Delete this slide for good?
                <Button type="button" variant="danger" onClick={() => del.mutate()}>Delete</Button>
                <Button type="button" variant="quiet" onClick={() => setConfirm(false)}>Keep</Button>
              </span>
            ) : (
              <Button type="button" variant="quiet" onClick={() => setConfirm(true)}>Delete slide</Button>
            )}
          </span>
        )}
      </div>
    </form>
  )
}

export default function Campaigns() {
  const qc = useQueryClient()
  const { data: slides = [] } = useQuery({ queryKey: ['admin', 'campaigns'], queryFn: adminApi.campaigns })
  const [edit, setEdit] = useState<Slide | 'new' | null>(null)
  const move = useMutation({
    mutationFn: (ids: string[]) => adminApi.reorderCampaigns(ids),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'campaigns'] })
      qc.invalidateQueries({ queryKey: ['hero'] })
    },
  })
  const swap = (i: number, j: number) => {
    const ids = slides.map((s) => s._id)
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
    move.mutate(ids)
  }

  return (
    <div className="space-y-6">
      <PageHead title="Campaigns" body="The homepage hero slideshow. Each slide plays its campaign video, then moves to the next, in this order." actions={<Button onClick={() => setEdit('new')}><Plus className="size-4" /> Add slide</Button>} />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {slides.map((s, i) => (
          <Card key={s._id} className={`p-3 ${s.active === false ? 'opacity-60' : ''}`}>
            <button onClick={() => setEdit(s)} className="block w-full text-left" aria-label={`Edit ${s.title}`}>
              <Thumb s={s} />
            </button>
            <div className="mt-3 flex items-center justify-between gap-2 px-1">
              <div className="min-w-0">
                <p className="tabular text-[12px] text-ink/50">Slide {i + 1}{s.active === false ? ', hidden' : ''}</p>
                <p className="flex items-center gap-1.5 truncate text-[14px] font-semibold">
                  {s.videoUrl && <Video className="size-3.5 shrink-0 text-mocha" />}
                  {s.ctaLabel} → {s.ctaHref}
                </p>
              </div>
              <div className="flex shrink-0 gap-1">
                <Button variant="quiet" className="size-9 px-0!" disabled={i === 0 || move.isPending} onClick={() => swap(i, i - 1)} aria-label="Move earlier"><ArrowUp className="size-4" /></Button>
                <Button variant="quiet" className="size-9 px-0!" disabled={i === slides.length - 1 || move.isPending} onClick={() => swap(i, i + 1)} aria-label="Move later"><ArrowDown className="size-4" /></Button>
                <Button variant="ghost" onClick={() => setEdit(s)}>Edit</Button>
              </div>
            </div>
          </Card>
        ))}
      </div>
      <Drawer open={!!edit} onClose={() => setEdit(null)} title={edit === 'new' ? 'Add slide' : 'Edit slide'} wide>
        {edit && <SlideForm key={edit === 'new' ? 'new' : edit._id} slide={edit === 'new' ? null : edit} onDone={() => setEdit(null)} />}
      </Drawer>
    </div>
  )
}
