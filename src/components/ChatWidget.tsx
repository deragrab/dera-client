import { AnimatePresence, motion } from 'framer-motion'
import { MessageCircle, Send, X } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useWhatsApp } from '../lib/hooks'
import { chatConversationId, getSocket } from '../lib/socket'
import { useUi } from '../lib/stores'

interface Msg {
  from: 'customer' | 'agent' | 'bot'
  text: string
  agentName?: string
}

const quick: Record<string, string> = {
  "Where's my order?": "Send your order number (it starts with DR-). You can also follow it live on the Track an order page.",
  'Help with sizing': 'Tees and hoodies run oversized. For a closer fit, size down. Cargos, pants and jorts follow your waist in inches. Tell me your usual size and I can suggest one.',
  'Delivery times': 'Lagos: 1 to 2 days. Rest of Nigeria: 2 to 5 days. International: 5 to 10 days by DHL. Orders paid before 2pm are dispatched the same day.',
  Returns: 'You can return unworn pieces within 14 days. Start a return from your account. In Lagos a rider collects it.',
}

export function ChatWidget() {
  const { chatOpen, set } = useUi()
  const wa = useWhatsApp()
  const [msgs, setMsgs] = useState<Msg[]>([{ from: 'bot', text: 'Hi, this is Dera support. Ask about an order, sizing or delivery.' }])
  const [typing, setTyping] = useState(false)
  const [input, setInput] = useState('')
  const end = useRef<HTMLDivElement>(null)
  const convId = useRef(chatConversationId())

  // Live mode: join this customer's room, load history, listen for agent replies.
  useEffect(() => {
    const socket = getSocket()
    if (!socket || !chatOpen) return
    socket.emit('chat:join', convId.current, (history: Msg[]) => history.length && setMsgs((m) => [m[0], ...history]))
    const onMsg = (m: Msg) => {
      setTyping(false)
      setMsgs((prev) => [...prev, m])
    }
    const onTyping = (p: { from: string }) => p.from === 'agent' && setTyping(true)
    socket.on('chat:message', onMsg)
    socket.on('chat:typing', onTyping)
    return () => {
      socket.off('chat:message', onMsg)
      socket.off('chat:typing', onTyping)
    }
  }, [chatOpen])

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [msgs, typing])

  const send = (text: string) => {
    const t = text.trim()
    if (!t) return
    setInput('')
    const socket = getSocket()
    if (socket) {
      socket.emit('chat:message', { conversationId: convId.current, text: t })
      return
    }
    // Demo mode: canned answers
    setMsgs((m) => [...m, { from: 'customer', text: t }])
    setTyping(true)
    window.setTimeout(() => {
      setTyping(false)
      setMsgs((m) => [...m, { from: 'bot', text: quick[t] ?? 'Thanks. Someone from the team will reply here in a few minutes. For a faster answer, continue on WhatsApp.' }])
    }, 1100)
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    send(input)
  }

  return (
    <>
      <motion.button
        onClick={() => set({ chatOpen: !chatOpen })}
        whileTap={{ scale: 0.92 }}
        className="fixed bottom-20 right-4 z-40 grid size-14 place-items-center rounded-full bg-espresso text-cream shadow-xl ring-2 ring-cream/60 md:bottom-6 md:right-6"
        aria-label={chatOpen ? 'Close support chat' : 'Open support chat'}
        aria-expanded={chatOpen}
      >
        {chatOpen ? <X className="size-6" /> : <MessageCircle className="size-6" />}
      </motion.button>

      <AnimatePresence>
        {chatOpen && (
          <motion.div
            role="dialog"
            aria-label="Dera support chat"
            initial={{ opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.97 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-x-3 bottom-36 z-40 flex max-h-[min(560px,70svh)] origin-bottom-right flex-col overflow-hidden rounded-[24px] bg-cream shadow-2xl ring-1 ring-ink/10 md:inset-x-auto md:bottom-24 md:right-6 md:w-[380px]"
          >
            <div className="bg-espresso px-5 py-4 text-cream">
              <p className="font-semibold">Dera support</p>
              <p className="text-[13px] text-cream/65">Usually replies in a few minutes, 9am to 9pm WAT</p>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
              {msgs.map((m, i) => (
                <div key={i} className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-[14px] leading-relaxed ${m.from === 'customer' ? 'ml-auto rounded-br-md bg-espresso text-cream' : 'rounded-bl-md bg-cream-dim'}`}>
                  {m.agentName && <p className="mb-0.5 text-[12px] font-semibold text-ink/60">{m.agentName}</p>}
                  {m.text}
                </div>
              ))}
              {typing && (
                <div className="flex w-16 gap-1 rounded-2xl rounded-bl-md bg-cream-dim px-4 py-3" aria-label="Dera is typing">
                  {[0, 1, 2].map((d) => (
                    <motion.span key={d} className="size-1.5 rounded-full bg-ink/40" animate={{ y: [0, -4, 0] }} transition={{ repeat: Infinity, duration: 0.9, delay: d * 0.15 }} />
                  ))}
                </div>
              )}
              {msgs.length === 1 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {Object.keys(quick).map((q) => (
                    <button key={q} onClick={() => send(q)} className="rounded-full border border-espresso/25 px-3 py-1.5 text-[13px] font-medium text-espresso hover:bg-espresso/5">
                      {q}
                    </button>
                  ))}
                </div>
              )}
              <div ref={end} />
            </div>
            <form onSubmit={submit} className="flex items-center gap-2 border-t border-ink/10 p-3">
              <label htmlFor="chat-input" className="sr-only">Message</label>
              <input id="chat-input" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Write a message" className="flex-1 rounded-full bg-cream-dim px-4 py-2.5 text-[15px] focus:outline-none focus:ring-2 focus:ring-mocha" />
              <button className="grid size-10 place-items-center rounded-full bg-espresso text-cream" aria-label="Send">
                <Send className="size-4" />
              </button>
            </form>
            <a href={wa('Hi Dera, I need help with')} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-2 bg-palm/10 py-2.5 text-[13px] font-semibold text-palm">
              <MessageCircle className="size-4" />
              Continue on WhatsApp
            </a>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
