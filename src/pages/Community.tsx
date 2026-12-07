import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'framer-motion'
import { Heart, X } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { GarmentArt } from '../components/art'
import { api, DEMO } from '../lib/api'
import { useTitle } from '../lib/hooks'
import { useAuth } from '../lib/stores'
import type { CommunityPost } from '../lib/types'

function ShareSheet({ onClose }: { onClose: () => void }) {
  const user = useAuth((s) => s.user)
  return (
    <motion.div className="fixed inset-0 z-50 flex items-end justify-center md:items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="absolute inset-0 bg-espresso-deep/50" onClick={onClose} />
      <motion.div role="dialog" aria-label="Share your fit" initial={{ y: 30 }} animate={{ y: 0 }} exit={{ y: 30 }} className="relative w-full max-w-[480px] rounded-t-[28px] bg-cream p-6 md:rounded-[28px] md:p-8">
        <button onClick={onClose} aria-label="Close" className="absolute right-4 top-4 grid size-10 place-items-center">
          <X className="size-5" />
        </button>
        <h2 className="font-condensed text-[34px] font-extrabold leading-none">Share your fit</h2>
        {!user ? (
          <>
            <p className="mt-3 text-ink/70">Sign in so we can credit you and tell you when your fit is featured.</p>
            <Link to="/account?next=/community" className="mt-6 inline-block rounded-full bg-espresso px-6 py-3.5 font-semibold text-cream">Sign in</Link>
          </>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              onClose()
            }}
            className="mt-5 space-y-4"
          >
            <label className="grid h-40 cursor-pointer place-items-center rounded-2xl border-2 border-dashed border-ink/20 text-center text-[15px] text-ink/60 hover:border-ink/40">
              <input type="file" accept="image/*" className="sr-only" />
              Choose a photo
            </label>
            <div>
              <label htmlFor="cap" className="mb-1.5 block text-[14px] font-medium">Caption (optional)</label>
              <input id="cap" maxLength={280} className="w-full rounded-xl border border-ink/15 bg-cream px-4 py-3 text-[16px] focus:border-espresso focus:outline-none" />
            </div>
            <button className="w-full rounded-full bg-espresso py-4 font-semibold text-cream">Submit for review</button>
            <p className="text-[13px] text-ink/55">{DEMO ? 'Demo: photos upload to Cloudinary when the backend is connected.' : 'The team reviews new fits, usually within a day.'}</p>
          </form>
        )}
      </motion.div>
    </motion.div>
  )
}

function PostCard({ post }: { post: CommunityPost }) {
  const user = useAuth((s) => s.user)
  const qc = useQueryClient()
  const [liked, setLiked] = useState(post.liked)
  const like = useMutation({ mutationFn: () => api.likePost(post._id), onSettled: () => !DEMO && qc.invalidateQueries({ queryKey: ['community'] }) })
  return (
    <article>
      <div className="relative aspect-[3/4] overflow-hidden rounded-[22px]" style={{ background: post.art?.bg ?? '#ebe3d6' }}>
        {post.imageUrl ? (
          <img src={post.imageUrl} alt={`${post.handle}'s outfit`} loading="lazy" className="h-full w-full object-cover" />
        ) : (
          post.art && (
            <GarmentArt garment={post.art.garment} fill={post.art.fill} className="absolute inset-[14%] h-[72%] w-[72%]" />
          )
        )}
        <button
          onClick={() => {
            if (!user) return
            setLiked(!liked)
            like.mutate()
          }}
          title={user ? undefined : 'Sign in to like fits'}
          aria-pressed={liked}
          aria-label={`Like ${post.handle}'s fit`}
          className="absolute right-3 top-3 flex items-center gap-1.5 rounded-full bg-cream/90 px-3 py-2 text-[13px] font-semibold backdrop-blur"
        >
          <Heart className={`size-4 ${liked ? 'fill-[#d92d20] text-[#d92d20]' : ''}`} />
          <span className="tabular">{post.likeCount + (liked && !post.liked ? 1 : 0)}</span>
        </button>
      </div>
      <p className="mt-3 font-semibold">{post.handle}</p>
      <p className="text-[14px] text-ink/60">
        {post.place}
        {post.products[0] && (
          <>
            , wearing the{' '}
            <Link to={`/product/${post.products[0].slug}`} className="underline underline-offset-2">
              {post.products[0].name.charAt(0).toLowerCase() + post.products[0].name.slice(1)}
            </Link>
          </>
        )}
      </p>
      {post.caption && <p className="mt-1 text-[14px]">{post.caption}</p>}
    </article>
  )
}

export default function Community() {
  useTitle('Community')
  const { data: posts = [], isLoading } = useQuery({ queryKey: ['community'], queryFn: api.community })
  const [share, setShare] = useState(false)
  return (
    <div className="mx-auto max-w-[1400px] px-5 pb-24 pt-10 md:px-8 md:pt-14">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <h1 className="font-condensed text-[clamp(44px,6vw,88px)] font-extrabold leading-[0.9] tracking-[-0.02em]">Worn in Lagos, and beyond</h1>
          <p className="mt-4 max-w-[52ch] text-[17px] text-ink/70">Fits from people who wear Dera, from Surulere to Peckham. Share yours and we feature one every week on the homepage.</p>
        </div>
        <button onClick={() => setShare(true)} className="rounded-full bg-espresso px-6 py-3.5 text-[15px] font-semibold text-cream">Share your fit</button>
      </div>
      <div className="mt-12 grid grid-cols-2 gap-x-4 gap-y-10 md:gap-x-6 lg:grid-cols-3 xl:grid-cols-4">
        {isLoading
          ? Array.from({ length: 8 }).map((_, i) => <div key={i} className="aspect-[3/4] animate-pulse rounded-[22px] bg-cream-dim" />)
          : posts.map((p) => <PostCard key={p._id} post={p} />)}
      </div>
      <AnimatePresence>{share && <ShareSheet onClose={() => setShare(false)} />}</AnimatePresence>
    </div>
  )
}
