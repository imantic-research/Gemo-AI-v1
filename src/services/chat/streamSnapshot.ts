import type { AssistantMessage, Session } from './types.js'

/**
 * A streaming reply is saved on its own (one message), not as part of the
 * whole session. Long sessions can be megabytes and dozens of branches; the
 * old 500 ms full-session save cloned and wrote all of it per flush, and a slow
 * write queued more snapshots in memory. A per-reply snapshot is O(reply size)
 * and independent of session length.
 */
export type StreamSnapshot = {
  /** Same as the session id (also the IndexedDB key). */
  id: string
  message: AssistantMessage
  savedAt: number
}

/**
 * Merge a persisted streaming snapshot into a loaded session.
 *
 * Only a live (pending/streaming) reply can be completed by the snapshot; a
 * settled reply is authoritative and a stale snapshot never touches it. The
 * message identity (id + createdAt) must match so a snapshot cannot leak into
 * a regenerated reply. Branch pointers are always kept from the session.
 */
export const mergeStreamSnapshot = (session: Session, snapshot: StreamSnapshot | undefined): Session => {
  if (!snapshot || snapshot.id !== session.id) {
    return session
  }
  const { message } = snapshot
  if (message.role !== 'assistant') {
    return session
  }
  if (message.status !== 'pending' && message.status !== 'streaming') {
    return session
  }
  const index = session.messages.findIndex((item) => item.id === message.id)
  if (index === -1) {
    return session
  }
  const stored = session.messages[index]
  if (stored.role !== 'assistant' || stored.createdAt !== message.createdAt) {
    return session
  }
  if (stored.status !== 'pending' && stored.status !== 'streaming') {
    return session
  }
  const messages = [...session.messages]
  messages[index] = {
    ...message,
    parentId: stored.parentId,
    selectedChildId: stored.selectedChildId,
  }
  return { ...session, messages }
}

/** True when the session still holds a reply that a live snapshot can complete. */
export const hasLiveReply = (session: Session): boolean =>
  session.messages.some(
    (message) => message.role === 'assistant' && (message.status === 'pending' || message.status === 'streaming')
  )
