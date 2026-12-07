import { useId } from 'react'
import { shapeOf, useTaxonomy } from '../lib/taxonomy'
import type { Garment, Product } from '../lib/types'

/**
 * Flat garment drawings used until product photography is uploaded.
 * Drawn on a 200×240 canvas. `lines` are seams, pockets and ribbing.
 */
const shapes: Record<Garment, { body: string; extra?: string; lines?: string }> = {
  tee: {
    body: 'M58 44 L84 30 Q100 44 116 30 L142 44 L176 76 L154 100 L142 90 L142 212 L58 212 L58 90 L46 100 L24 76 Z',
    lines: 'M84 30 Q100 52 116 30 M58 204 H142',
  },
  armless: {
    body: 'M70 34 L86 28 Q100 44 114 28 L130 34 Q132 66 148 82 L148 212 L52 212 L52 82 Q68 66 70 34 Z',
    lines: 'M86 28 Q100 52 114 28 M70 34 Q70 70 52 84 M130 34 Q130 70 148 84 M52 204 H148',
  },
  hoodie: {
    body: 'M56 60 L80 46 Q100 38 120 46 L144 60 L180 150 L160 158 L144 110 L144 196 L56 196 L56 110 L40 158 L20 150 Z',
    extra: 'M76 50 Q100 8 124 50 Q100 66 76 50 Z',
    lines: 'M72 142 h56 v30 h-56 Z M94 62 v28 M106 62 v28 M56 184 H144 M154 146 l14 -5 M46 146 l-14 -5',
  },
  cargo: {
    body: 'M62 24 L138 24 L150 216 L110 216 L100 94 L90 216 L50 216 Z',
    lines: 'M62 38 H138 M78 38 Q82 66 64 74 M122 38 Q118 66 136 74 M50 118 h24 v34 h-26 M50 118 h24 v8 h-24 M150 118 h-24 v34 h26 M150 118 h-24 v8 h24 M100 38 v32',
  },
  jogger: {
    body: 'M66 24 L134 24 L144 186 Q144 200 132 200 L114 200 L100 92 L86 200 L68 200 Q56 200 56 186 Z',
    lines: 'M66 40 H134 M96 40 v14 M104 40 v14 M57 184 H88 M112 184 H143 M78 40 Q82 64 66 70 M122 40 Q118 64 134 70',
  },
  pants: {
    body: 'M64 24 L136 24 L146 216 L108 216 L100 94 L92 216 L54 216 Z',
    lines: 'M64 38 H136 M100 38 v34 M80 38 Q84 62 66 68 M120 38 Q116 62 134 68 M78 96 L72 214 M122 96 L128 214',
  },
  jorts: {
    body: 'M54 52 L146 52 L158 178 L108 182 L100 118 L92 182 L42 178 Z',
    lines: 'M54 66 H146 M70 66 Q74 90 56 96 M130 66 Q126 90 144 96 M100 66 v30 M44 170 L92 174 M108 174 L156 170 M48 178 l2 6 M60 179 l1 6 M72 180 l1 6 M84 181 l1 6 M116 181 l-1 6 M128 180 l-1 6 M140 179 l-1 6 M152 178 l-2 6',
  },
}

export function GarmentArt({ garment, fill, className }: { garment: Garment | string; fill: string; className?: string }) {
  const uid = useId().replace(/:/g, '')
  const s = shapes[garment as Garment] ?? shapes.tee
  const outline = isDark(fill) ? 'rgba(245,239,230,0.22)' : 'rgba(31,22,17,0.28)'
  return (
    <svg viewBox="0 0 200 240" className={className} aria-hidden="true">
      <defs>
        <filter id={`s${uid}`} x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="10" stdDeviation="9" floodColor="#1f1611" floodOpacity="0.2" />
        </filter>
        <linearGradient id={`g${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.08" />
          <stop offset="1" stopColor="#000000" stopOpacity="0.08" />
        </linearGradient>
      </defs>
      <g filter={`url(#s${uid})`}>
        {s.extra && <path d={s.extra} fill={fill} />}
        <path d={s.body} fill={fill} />
      </g>
      {s.extra && <path d={s.extra} fill={`url(#g${uid})`} />}
      <path d={s.body} fill={`url(#g${uid})`} />
      <g fill="none" stroke={outline} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
        {s.extra && <path d={s.extra} />}
        <path d={s.body} />
        {s.lines && <path d={s.lines} />}
      </g>
    </svg>
  )
}

function isDark(hex: string) {
  const h = hex.replace('#', '')
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.35
}

/**
 * Product picture. Uses the Cloudinary image for the chosen colour when one exists,
 * otherwise draws the garment in that colour on the product's tile colour.
 * view 0 = front, 1 = close-up of the fabric, 2 = on a plain cream ground.
 */
export function ProductImage({ product, colourIndex = 0, view = 0, className = '', sizes }: { product: Product; colourIndex?: number; view?: number; className?: string; sizes?: string }) {
  const taxonomy = useTaxonomy()
  const colour = product.colours[colourIndex] ?? product.colours[0]
  const img = colour?.images?.[view]
  if (img) return <img src={img} alt={`${product.name} in ${colour.name}`} sizes={sizes} loading="lazy" className={`h-full w-full object-cover ${className}`} />

  const fill = colour?.hex ?? product.art?.fill ?? '#3b2a20'
  let bg = view === 2 ? '#ebe3d6' : (product.art?.bg ?? '#ebe3d6')
  if (isDark(fill) === isDark(bg)) bg = isDark(fill) ? '#e6dccb' : '#3b2a20'
  return (
    <div role="img" aria-label={`${product.name} in ${colour?.name ?? ''}`} className={`relative h-full w-full overflow-hidden ${className}`} style={{ background: bg }}>
      <div className={`absolute inset-0 grid place-items-center ${view === 1 ? 'translate-y-[10%] scale-[2.2]' : 'p-[12%]'}`}>
        <GarmentArt garment={shapeOf(taxonomy, product)} fill={fill} className="h-full w-full" />
      </div>
    </div>
  )
}

const sceneThemes = {
  espresso: { base: '#3b2a20', bloomA: '#6f5443', bloomB: '#a8876b', glint: 'rgba(232,196,150,0.35)', word: '#f5efe6', wordOpacity: 0.06, garment: 'hoodie' as Garment, garmentFill: '#e6dccb' },
  dusk: { base: '#1a120c', bloomA: '#4a3324', bloomB: '#9a6a43', glint: 'rgba(201,140,80,0.45)', word: '#c9b29a', wordOpacity: 0.07, garment: 'cargo' as Garment, garmentFill: '#5d5a3c' },
  cream: { base: '#efe6d8', bloomA: '#ffffff', bloomB: '#d9c6ad', glint: 'rgba(255,255,255,0.7)', word: '#3b2a20', wordOpacity: 0.05, garment: 'jorts' as Garment, garmentFill: '#5a6b7f' },
}

/**
 * Animated placeholder used when a campaign slide has no video yet:
 * slow light blooms, a large faded wordmark and the slide's hero piece.
 */
export function CampaignScene({ theme, className = '' }: { theme: keyof typeof sceneThemes; className?: string }) {
  const t = sceneThemes[theme] ?? sceneThemes.espresso
  return (
    <div className={`grain overflow-clip ${className}`} style={{ background: t.base }} aria-hidden="true">
      <div className="absolute -inset-1/4" style={{ animation: 'bloom-a 16s var(--ease-cloth) infinite', background: `radial-gradient(40% 35% at 35% 40%, ${t.bloomA} 0%, transparent 70%)` }} />
      <div className="absolute -inset-1/4" style={{ animation: 'bloom-b 20s var(--ease-cloth) infinite', background: `radial-gradient(32% 32% at 68% 58%, ${t.bloomB} 0%, transparent 70%)`, opacity: 0.8 }} />
      <div className="absolute -inset-1/4 mix-blend-screen" style={{ animation: 'bloom-a 24s var(--ease-cloth) infinite reverse', background: `radial-gradient(14% 14% at 74% 28%, ${t.glint} 0%, transparent 70%)` }} />
      <p
        className="font-condensed absolute -bottom-[6%] left-[-2%] select-none whitespace-nowrap text-[48vw] font-extrabold leading-none tracking-[-0.04em]"
        style={{ color: t.word, opacity: t.wordOpacity, animation: 'drift-x 60s linear infinite alternate' }}
      >
        DERA DERA
      </p>
      <div className="absolute bottom-[12%] right-[7%] hidden h-[72%] w-[38%] md:block" style={{ animation: 'float 9s ease-in-out infinite' }}>
        <GarmentArt garment={t.garment} fill={t.garmentFill} className="h-full w-full" />
      </div>
      <div
        className="absolute inset-0"
        style={{ background: theme === 'cream' ? 'linear-gradient(90deg, rgba(245,239,230,0.85) 0%, rgba(245,239,230,0.2) 55%, transparent 100%)' : 'linear-gradient(90deg, rgba(36,24,15,0.75) 0%, rgba(36,24,15,0.15) 60%, transparent 100%)' }}
      />
    </div>
  )
}
