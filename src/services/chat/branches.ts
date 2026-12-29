import type { AssistantMessage, Message, Session } from './types.js'
import { normalizeLegacyBlockType } from '../tools/types.js'

/**
 * تطبيع الجلسة عند التحميل من التخزين:
 *   1. بناء شجرة الفروع إن غاب rootMessageId.
 *   2. ترحيل بيانات ما قبل إزالة نظام الوكيل: أسماء البطاقات القديمة
 *      (agent_step/agent_stage/research_step) تُحوَّل إلى أسمائها الجديدة
 *      (tool_step/process_stage/research_progress)، وحقول وضع الوكيل
 *      (mode/plan/agentId/resumedAfterInterruption) تُحذف من الجلسة،
 *      فتعرض الجلسات القديمة سليمة بلا أي مسار وكيل حي.
 */
const normalizeLegacyAssistantBlocks = (message: Message): Message => {
  if (message.role !== 'assistant') {
    return message
  }
  let hadLegacy = false
  const blocks = message.blocks.map((block) => {
    const normalized = normalizeLegacyBlockType(block as { type: string })
    if (normalized !== (block as unknown)) {
      hadLegacy = true
    }
    return normalized
  })
  if (!hadLegacy) {
    return message
  }
  return { ...message, blocks: blocks as typeof message.blocks }
}

export const normalizeSession = (session: Session): Session => {
  const base: Session = {
    ...session,
    messages: session.messages.map(normalizeLegacyAssistantBlocks),
  }
  const legacy = base as Session & { mode?: string; plan?: boolean; agentId?: string }
  const hasLegacyFields = legacy.mode !== undefined || legacy.plan !== undefined || legacy.agentId !== undefined
  const cleaned = hasLegacyFields
    ? (() => {
        const { mode: _m, plan: _p, agentId: _a, ...rest } = legacy
        return rest as Session
      })()
    : base
  return cleaned.rootMessageId !== undefined
    ? cleaned
    : {
        ...cleaned,
        rootMessageId: cleaned.messages[0]?.id ?? null,
        messages: cleaned.messages.map((message, index, messages) => ({
          ...message,
          parentId: messages[index - 1]?.id ?? null,
          selectedChildId: messages[index + 1]?.id,
        })),
      }
}

/* Derived views are cached per session object. Streaming creates one new
   session object per flush; priming the cache for that object in updateReply
   would otherwise have only moved the O(all branches) scan from the render
   phase to the cache fill. Updating one reply keeps the path structure and
   message-version structure identical, so the new session inherits the cache
   with just the changed reply element replaced. */
const visibleCache = new WeakMap<Session, Message[]>()
const versionsCache = new WeakMap<Session, ReadonlyMap<string, MessageVersions>>()

export const getVisibleMessages = (session: Session): Message[] => {
  const cached = visibleCache.get(session)
  if (cached) {
    return cached
  }
  if (session.rootMessageId === undefined) {
    visibleCache.set(session, session.messages)
    return session.messages
  }
  const byId = new Map(session.messages.map((message) => [message.id, message]))
  const path: Message[] = []
  let id = session.rootMessageId
  while (id) {
    const message = byId.get(id)
    if (!message) {
      break
    }
    path.push(message)
    byId.delete(id)
    id = message.selectedChildId ?? null
  }
  visibleCache.set(session, path)
  return path
}

/** Carry derived caches from the previous session object to a reply-only update. */
export const primeReplyUpdateCaches = (
  previous: Session,
  next: Session,
  updatedReply?: AssistantMessage
): void => {
  const previousVisible = visibleCache.get(previous)
  if (previousVisible) {
    // updateReply replaces exactly one message object; every other message in
    // the visible path keeps its identity. O(visible path), not O(all branches).
    let replaced = false
    const nextVisible = updatedReply
      ? previousVisible.map((message) => {
          if (message.id !== updatedReply.id) {
            return message
          }
          replaced = true
          return updatedReply
        })
      : previousVisible
    visibleCache.set(next, replaced ? nextVisible : previousVisible)
  }
  const previousVersions = versionsCache.get(previous)
  if (
    previousVersions &&
    previous.rootMessageId === next.rootMessageId &&
    previous.messages.length === next.messages.length
  ) {
    versionsCache.set(next, previousVersions)
  }
}

export type MessageVersions = { ids: string[]; index: number }

export const buildMessageVersions = (
  session: Session,
  previous: ReadonlyMap<string, MessageVersions>
): ReadonlyMap<string, MessageVersions> => {
  const cached = versionsCache.get(session)
  if (cached && cached === previous) {
    return cached
  }
  const groups = new Map<string | null | undefined, string[]>()
  for (const message of session.messages) {
    const key = session.rootMessageId === undefined ? message.id : message.parentId
    const ids = groups.get(key)
    if (ids) {
      ids.push(message.id)
    } else {
      groups.set(key, [message.id])
    }
  }

  const versions = new Map<string, MessageVersions>()
  let unchanged = previous.size === session.messages.length
  for (const ids of groups.values()) {
    const cachedIds = previous.get(ids[0])?.ids
    const stableIds =
      cachedIds?.length === ids.length && ids.every((id, index) => id === cachedIds[index])
        ? cachedIds
        : ids
    ids.forEach((id, index) => {
      const cached = previous.get(id)
      const version =
        cached?.ids === stableIds && cached.index === index ? cached : { ids: stableIds, index }
      versions.set(id, version)
      if (version !== cached) {
        unchanged = false
      }
    })
  }
  const result = unchanged ? previous : versions
  versionsCache.set(session, result)
  return result
}

export const appendBranch = (
  original: Session,
  parentId: string | null,
  messages: Message[]
): Session => {
  const session = normalizeSession(original)
  const first = messages[0]
  if (!first) {
    return session
  }
  return {
    ...session,
    rootMessageId: parentId === null ? first.id : session.rootMessageId,
    messages: [
      ...session.messages.map((message) =>
        message.id === parentId ? { ...message, selectedChildId: first.id } : message
      ),
      ...messages.map((message, index) => ({
        ...message,
        parentId: messages[index - 1]?.id ?? parentId,
        selectedChildId: messages[index + 1]?.id,
      })),
    ],
  }
}

export const selectVersion = (original: Session, messageId: string): Session => {
  const session = normalizeSession(original)
  const message = session.messages.find((item) => item.id === messageId)
  if (!message || !getVisibleMessages(session).some((item) => item.parentId === message.parentId)) {
    return original
  }
  return {
    ...session,
    rootMessageId: message.parentId === null ? message.id : session.rootMessageId,
    messages: session.messages.map((item) =>
      item.id === message.parentId ? { ...item, selectedChildId: message.id } : item
    ),
  }
}
