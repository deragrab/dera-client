import { io, type Socket } from 'socket.io-client'
import { API_URL, DEMO } from './api'
import { useAuth, useStaffAuth } from './stores'

const sockets: Partial<Record<'shopper' | 'staff', Socket>> = {}

/**
 * Socket.IO connection for live order tracking and support chat. Null in demo mode.
 * The store uses the shopper's session; the admin inbox passes 'staff' to connect as an agent.
 */
export function getSocket(as: 'shopper' | 'staff' = 'shopper'): Socket | null {
  if (DEMO || !API_URL) return null
  const token = (as === 'staff' ? useStaffAuth : useAuth).getState().token ?? ''
  const current = sockets[as]
  if (current && (current.auth as { token?: string }).token === token) return current
  current?.disconnect() // signed in or out since it connected
  return (sockets[as] = io(API_URL, { auth: { token }, transports: ['websocket'] }))
}

export function chatConversationId() {
  const user = useAuth.getState().user
  if (user) return `user-${user.id}`
  try {
    let id = localStorage.getItem('dera-chat-id')
    if (!id) {
      id = `guest-${crypto.randomUUID()}`
      localStorage.setItem('dera-chat-id', id)
    }
    return id
  } catch {
    return `guest-${Math.random().toString(36).slice(2)}${Date.now()}`
  }
}
