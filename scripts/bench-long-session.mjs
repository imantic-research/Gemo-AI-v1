#!/usr/bin/env node
/**
 * Reproducible before/after benchmark for a long chat session.
 *
 * It measures the exact work the old code repeated per streaming flush and
 * per frame, using the real project modules for the new path and faithful
 * copies of the old algorithms for the baseline:
 *   1. visible-message path + message-version map (old: rescan all messages
 *      twice; new: primed caches, O(1) read)
 *   2. SessionView question-card extraction (old: full buildReplyView;
 *      new: answerMarkdownOf + interactiveCardsOf)
 *   3. persistence payload + clone cost per 60s stream (old: whole session
 *      every 500ms; new: one reply snapshot every 500ms)
 *   4. mounted messages while scrolling a 1000-message conversation
 *      (old: unbounded growth; new: bounded window)
 *
 * Run: node scripts/bench-long-session.mjs
 */
import { performance } from 'node:perf_hooks'

globalThis.localStorage ??= {
  store: new Map(),
  getItem(key) {
    return this.store.get(key) ?? null
  },
  setItem(key, value) {
    this.store.set(key, String(value))
  },
  removeItem(key) {
    this.store.delete(key)
  },
  clear() {
    this.store.clear()
  },
}
globalThis.__API_ORIGIN__ ??= 'http://127.0.0.1:1'

const { buildAndGet } = await import('./unit-build.mjs')
const { view, branches, interactive, messageWindow } = await buildAndGet()

const FLUSHES = 120
const ROUNDS = 600
const EXTRA_BRANCHES = 400

const answerBody = (index) =>
  `Answer ${index}.\n\n` +
  `This is a realistic multi-paragraph answer with an explanation, a short list and code.\n\n` +
  `- point one about the request\n- point two about the result\n- point three about the next step\n\n` +
  '```ts\n' +
  `export const answer${index} = (input: string) => input.trim().toUpperCase()\n` +
  '```\n\n' +
  `${'Additional context sentence. '.repeat(12)}`

const makeLongSession = () => {
  const messages = []
  let previous = null
  for (let index = 0; index < ROUNDS; index += 1) {
    const user = {
      id: `u${index}`,
      role: 'user',
      content: `Question ${index}: ${'explain the details '.repeat(4)}`,
      files: [],
      createdAt: index * 10,
      parentId: previous,
      selectedChildId: `a${index}`,
    }
    const assistant = {
      id: `a${index}`,
      role: 'assistant',
      createdAt: index * 10 + 1,
      model: 'test-model',
      prefix: true,
      status: 'done',
      blocks: [{ type: 'text', text: answerBody(index) }],
      parentId: user.id,
      selectedChildId: index < ROUNDS - 1 ? `u${index + 1}` : null,
    }
    messages.push(user, assistant)
    previous = assistant.id
  }
  // Off-path branches: invisible, but the old path builder still scanned them.
  for (let index = 0; index < EXTRA_BRANCHES; index += 1) {
    const parent = messages[(index * 2) % (ROUNDS * 2)]
    messages.push({
      id: `branch${index}`,
      role: 'assistant',
      createdAt: 0,
      model: 'test-model',
      prefix: true,
      status: 'done',
      blocks: [{ type: 'text', text: `Alternate answer ${index}. ${'detail '.repeat(80)}` }],
      parentId: parent.id,
      selectedChildId: null,
    })
  }
  return {
    id: 'bench-long-session',
    title: 'Long session benchmark',
    createdAt: 0,
    updatedAt: 1,
    rootMessageId: 'u0',
    messages,
  }
}

/* Old getVisibleMessages: Map over every message + path walk, no cache. */
const oldGetVisibleMessages = (session) => {
  if (session.rootMessageId === undefined) {
    return session.messages
  }
  const byId = new Map(session.messages.map((message) => [message.id, message]))
  const path = []
  let id = session.rootMessageId
  while (id) {
    const message = byId.get(id)
    if (!message) break
    path.push(message)
    byId.delete(id)
    id = message.selectedChildId ?? null
  }
  return path
}

const session = makeLongSession()
const visiblePath = branches.getVisibleMessages(session)
const lastIndex = visiblePath.length - 1
const lastReply = visiblePath[lastIndex]

const results = {
  scenario: {
    rounds: ROUNDS,
    visibleMessages: visiblePath.length,
    totalMessagesWithBranches: session.messages.length,
    sessionJsonBytes: JSON.stringify(session).length,
    streamingFlushes: FLUSHES,
  },
}

/* 1. Derived path + versions per streaming flush --------------------------- */
{
  let previous = session
  let streamed = lastReply
  // Old path: fresh session per flush, no priming, old path scan + version scan.
  let oldMs = 0
  for (let frame = 0; frame < FLUSHES; frame += 1) {
    const updated = {
      ...streamed,
      blocks: [{ type: 'text', text: `${answerBody(ROUNDS - 1)} ${'x'.repeat(frame)}` }],
    }
    const next = {
      ...previous,
      messages: previous.messages.map((message) =>
        message.id === updated.id ? updated : message
      ),
    }
    const started = performance.now()
    oldGetVisibleMessages(next)
    branches.buildMessageVersions(next, new Map())
    oldMs += performance.now() - started
    previous = next
    streamed = updated
  }

  // New path: initial cache warm, then prime + cache reads each flush.
  let previousNew = session
  let streamedNew = lastReply
  let versions = branches.buildMessageVersions(previousNew, new Map())
  branches.getVisibleMessages(previousNew)
  let newMs = 0
  for (let frame = 0; frame < FLUSHES; frame += 1) {
    const updated = {
      ...streamedNew,
      blocks: [{ type: 'text', text: `${answerBody(ROUNDS - 1)} ${'x'.repeat(frame)}` }],
    }
    const next = {
      ...previousNew,
      messages: previousNew.messages.map((message) =>
        message.id === updated.id ? updated : message
      ),
    }
    const started = performance.now()
    branches.primeReplyUpdateCaches(previousNew, next, updated)
    branches.getVisibleMessages(next)
    versions = branches.buildMessageVersions(next, versions)
    newMs += performance.now() - started
    previousNew = next
    streamedNew = updated
  }
  results.derivedPerFlush = {
    oldTotalMs: +oldMs.toFixed(2),
    oldAvgMs: +(oldMs / FLUSHES).toFixed(3),
    newTotalMs: +newMs.toFixed(2),
    newAvgMs: +(newMs / FLUSHES).toFixed(3),
    speedup: +(oldMs / Math.max(newMs, 0.0001)).toFixed(1),
  }
}

/* 2. SessionView question-card extraction per flush ------------------------ */
{
  const longReply = {
    ...lastReply,
    blocks: [
      {
        type: 'text',
        text:
          'Long answer with code fences and citations.\n\n' +
          `${'Paragraph text with **markdown** and `inline code`.\n\n'.repeat(40)}` +
          '```ts\nconst a = 1\nconst b = 2\n```\n',
        citations: [],
      },
    ],
  }
  const startedOld = performance.now()
  for (let frame = 0; frame < FLUSHES; frame += 1) {
    const answer = view.buildReplyView(longReply, true).answer?.markdown ?? ''
    interactive.interactiveCardsOf(answer)
  }
  const oldMs = performance.now() - startedOld
  const startedNew = performance.now()
  for (let frame = 0; frame < FLUSHES; frame += 1) {
    interactive.interactiveCardsOf(view.answerMarkdownOf(longReply))
  }
  const newMs = performance.now() - startedNew
  results.cardsPerFlush = {
    oldAvgMs: +(oldMs / FLUSHES).toFixed(3),
    newAvgMs: +(newMs / FLUSHES).toFixed(3),
    speedup: +(oldMs / Math.max(newMs, 0.0001)).toFixed(1),
  }
}

/* 3. Persistence payload per 60s stream ------------------------------------ */
{
  const measure = (value, iterations = 20) => {
    const started = performance.now()
    let bytes = 0
    for (let index = 0; index < iterations; index += 1) {
      const clone = structuredClone(value)
      bytes = JSON.stringify(clone).length
    }
    return { ms: (performance.now() - started) / iterations, bytes }
  }
  const full = measure(session)
  const snapshot = measure(lastReply)
  results.persistence = {
    oldWriteBytes: full.bytes,
    newWriteBytes: snapshot.bytes,
    bytesReduction: +(full.bytes / Math.max(snapshot.bytes, 1)).toFixed(1),
    oldCloneMs: +full.ms.toFixed(3),
    newCloneMs: +snapshot.ms.toFixed(3),
    oldBytesPer60sStream: full.bytes * FLUSHES,
    newBytesPer60sStream: snapshot.bytes * FLUSHES,
  }
}

/* 4. Mounted messages while scrolling a 1000-message conversation ---------- */
{
  const total = 1000
  // Old: window scaled up by 40 at a time until every message was mounted.
  let oldWindow = 60
  while (oldWindow < total) oldWindow += 40
  oldWindow = Math.min(oldWindow, total)
  // New: bidirectional bounded window walked from tail to top and back.
  let window = messageWindow.initialMessageWindow(total)
  let maxMounted = window.end - window.start
  for (let step = 0; step < 60; step += 1) {
    window = messageWindow.shiftMessageWindowUp(window, total)
    maxMounted = Math.max(maxMounted, window.end - window.start)
  }
  let guard = 0
  while (window.end < total && guard < 100) {
    window = messageWindow.shiftMessageWindowDown(window, total)
    maxMounted = Math.max(maxMounted, window.end - window.start)
    guard += 1
  }
  results.window = {
    longestConversationMessages: total,
    oldMountedAtTop: oldWindow,
    newMountedMax: maxMounted,
    mountedReduction: +(oldWindow / Math.max(maxMounted, 1)).toFixed(1),
  }
}

console.log(JSON.stringify(results, null, 2))
