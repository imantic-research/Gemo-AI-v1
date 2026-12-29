#!/usr/bin/env node
/**
 * Root tests for the provider/streaming chain and long-session architecture:
 *  - SSE BOM handling
 *  - OpenAI content arrays / refusal / finish aliases / malformed frames
 *  - Anthropic malformed frames
 *  - finish_reason tool_calls with no tool calls is a protocol failure
 *  - reasoning_content replay for reasoning-anchored continuation
 *  - toOpenAIMessages continuation payloads (reasoning-only prefix / recovery)
 *  - truncation of reasoning-only turns is continuable, not "empty"
 *  - live-reply snapshot merge
 *  - bounded bidirectional message window
 *  - derived reply-path/version caches stay correct and O(1) on cache hit
 *  - source contracts for streaming persistence (snapshot, not full session)
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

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

import { loadEngine } from './engine-build.mjs'

const engine = await loadEngine()
const { buildAndGet } = await import('../scripts/unit-build.mjs')
const {
  openaiRequest,
  streamPhases,
  branches,
  messageWindow,
  streamSnapshot,
  continuationSeam,
} = await buildAndGet()

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const read = (rel) => readFileSync(resolve(root, rel), 'utf8')
const collect = async (iterable) => {
  const events = []
  for await (const event of iterable) events.push(event)
  return events
}

const sseResponse = (frames, { bom = false } = {}) => {
  const encoder = new TextEncoder()
  const body = (bom ? '\uFEFF' : '') + frames.join('')
  return new Response(
    new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode(body))
        controller.close()
      },
    }),
    { status: 200, headers: { 'content-type': 'text/event-stream; charset=utf-8' } }
  )
}

const frame = (payload) => `data: ${typeof payload === 'string' ? payload : JSON.stringify(payload)}\n\n`

const openaiAdapter = (frames, options = {}) =>
  engine.createOpenAICompatibleAdapter({
    baseUrl: 'https://example.test/v1',
    apiKey: 'test-key',
    fetchImpl: async () => sseResponse(frames, options),
  })

const signal = () => new AbortController().signal

/* -------------------------------------------------------------------------- */
/* Parser / provider                                                          */
/* -------------------------------------------------------------------------- */

test('roots/sse: a leading UTF-8 BOM does not swallow the first frame', () => {
  const decoder = new engine.SseDecoder()
  const frames = decoder.pushText('\uFEFFdata: {"a":1}\n\ndata: {"b":2}\n\n')
  assert.deepEqual(frames.map((item) => item.data), ['{"a":1}', '{"b":2}'])
})

test('roots/openai: content as parts, refusal delta and finish aliases survive', async () => {
  const adapter = openaiAdapter([
    frame({ choices: [{ delta: { content: [{ type: 'text', text: 'Hel' }, { text: 'lo' }] } }] }),
    frame({ choices: [{ delta: { refusal: ' cannot help.' } }] }),
    frame({ choices: [{ delta: {}, finish_reason: 'completed' }] }),
    frame('[DONE]'),
  ])
  const events = await collect(adapter.stream({ model: 'm', messages: [], signal: signal() }))
  const text = events.filter((e) => e.type === 'text.delta').map((e) => e.text).join('')
  assert.equal(text, 'Hello cannot help.')
  assert.equal(events.find((e) => e.type === 'finish')?.reason, 'stop')
})

test('roots/openai: object content, bare string parts and padded DONE survive', async () => {
  assert.equal(engine.contentTextFromDelta({ text: 'obj' }), 'obj')
  assert.equal(engine.contentTextFromDelta([{ text: 'a' }, 'b', { content: 'c' }]), 'abc')
  const adapter = openaiAdapter([
    frame({ choices: [{ delta: { content: { text: 'Obj ' } } }] }),
    frame({ choices: [{ delta: { content: ['str', { text: 'ings' }] } }] }),
    frame({ choices: [{ delta: {}, finish_reason: 'max_output_tokens' }] }),
    frame('  [DONE]  '),
  ])
  const events = await collect(adapter.stream({ model: 'm', messages: [], signal: signal() }))
  assert.equal(events.filter((e) => e.type === 'text.delta').map((e) => e.text).join(''), 'Obj strings')
  assert.equal(events.find((e) => e.type === 'finish')?.reason, 'length')
})

test('roots/gemini+responses: malformed frames with no usable output are protocol errors', async () => {
  const broken = () =>
    sseResponse([frame('{broken')])
  const gemini = engine.createGeminiAdapter({
    baseUrl: 'https://example.test',
    apiKey: 'test-key',
    fetchImpl: async () => broken(),
  })
  await assert.rejects(
    () => collect(gemini.stream({ model: 'm', messages: [{ role: 'user', content: 'hi' }], signal: signal() })),
    (error) => error.code === 'protocol' && /unreadable frame/.test(error.message)
  )
  const responses = engine.createResponsesAdapter({
    baseUrl: 'https://example.test/v1',
    apiKey: 'test-key',
    fetchImpl: async () => broken(),
  })
  await assert.rejects(
    () => collect(responses.stream({ model: 'm', messages: [{ role: 'user', content: 'hi' }], signal: signal() })),
    (error) => error.code === 'protocol' && /unreadable frame/.test(error.message)
  )
})

test('roots/openai: BOM at stream start still yields the answer', async () => {
  const adapter = openaiAdapter(
    [
      frame({ choices: [{ delta: { content: 'BOM-safe' } }] }),
      frame({ choices: [{ delta: {}, finish_reason: 'stop' }] }),
      frame('[DONE]'),
    ],
    { bom: true }
  )
  const events = await collect(adapter.stream({ model: 'm', messages: [], signal: signal() }))
  assert.equal(events.filter((e) => e.type === 'text.delta').map((e) => e.text).join(''), 'BOM-safe')
})

test('roots/openai: unreadable frames with no usable output are a protocol error, not empty', async () => {
  const adapter = openaiAdapter([
    frame('{not json'),
    frame({ choices: [{ delta: {}, finish_reason: 'stop' }] }),
    frame('[DONE]'),
  ])
  await assert.rejects(
    () => collect(adapter.stream({ model: 'm', messages: [], signal: signal() })),
    (error) => error.code === 'protocol' && /unreadable frame/.test(error.message)
  )
})

test('roots/openai: a bad frame after real text never drops the partial answer', async () => {
  const adapter = openaiAdapter([
    frame({ choices: [{ delta: { content: 'Partial ' } }] }),
    frame('{broken frame'),
    frame({ choices: [{ delta: { content: 'answer' } }] }),
    frame({ choices: [{ delta: {}, finish_reason: 'stop' }] }),
    frame('[DONE]'),
  ])
  const events = await collect(adapter.stream({ model: 'm', messages: [], signal: signal() }))
  assert.equal(events.filter((e) => e.type === 'text.delta').map((e) => e.text).join(''), 'Partial answer')
  assert.equal(events.find((e) => e.type === 'finish')?.reason, 'stop')
})

test('roots/anthropic: malformed frames with no usable output are a protocol error', async () => {
  const adapter = engine.createAnthropicAdapter({
    baseUrl: 'https://example.test',
    apiKey: 'test-key',
    fetchImpl: async () =>
      new Response(
        new ReadableStream({
          start(controller) {
            const encoder = new TextEncoder()
            controller.enqueue(encoder.encode('event: ping\ndata: {broken\n\n'))
            controller.enqueue(
              encoder.encode(
                'event: message_delta\ndata: {"type":"message_delta","delta":{"stop_reason":"end_turn"}}\n\n'
              )
            )
            controller.close()
          },
        }),
        { status: 200, headers: { 'content-type': 'text/event-stream' } }
      ),
  })
  await assert.rejects(
    () => collect(adapter.stream({ model: 'm', messages: [], signal: signal() })),
    (error) => error.code === 'protocol' && /unreadable frame/.test(error.message)
  )
})

test('roots/engine: finish_reason tool_calls with zero calls fails the protocol', async () => {
  const adapter = openaiAdapter([
    frame({ choices: [{ delta: { content: 'thinking about a tool' } }] }),
    frame({ choices: [{ delta: {}, finish_reason: 'tool_calls' }] }),
    frame('[DONE]'),
  ])
  const events = await collect(
    engine.runChat({
      requestId: 'r1',
      adapter,
      model: 'm',
      messages: [{ role: 'user', content: 'hi' }],
      signal: signal(),
    })
  )
  const failure = events.find((event) => event.type === 'stream.failed')
  assert.ok(failure, 'protocol failure emitted')
  assert.equal(failure.code, 'protocol')
  assert.equal(events.some((event) => event.type === 'stream.completed'), false)
})

/* -------------------------------------------------------------------------- */
/* Reasoning-anchored continuation                                            */
/* -------------------------------------------------------------------------- */

test('roots/wire: assistant reasoning (no tool calls) is sent back as reasoning_content', async () => {
  let sent
  const adapter = engine.createOpenAICompatibleAdapter({
    baseUrl: 'https://example.test/v1',
    apiKey: 'test-key',
    fetchImpl: async (_url, init) => {
      sent = JSON.parse(init.body)
      return sseResponse([
        frame({ choices: [{ delta: { content: 'ok' } }] }),
        frame({ choices: [{ delta: {}, finish_reason: 'stop' }] }),
        frame('[DONE]'),
      ])
    },
  })
  await collect(
    adapter.stream({
      model: 'm',
      messages: [
        { role: 'user', content: 'question' },
        { role: 'assistant', content: '', reasoning: [{ text: 'my reasoning' }] },
        { role: 'user', content: 'continue' },
      ],
      signal: signal(),
    })
  )
  const assistant = sent.messages.find((message) => message.role === 'assistant')
  assert.equal(assistant.reasoning_content, 'my reasoning')
  assert.equal(assistant.content, '')
})

test('roots/request: reasoning-only prefix and recovery payload carry reasoning_content', () => {
  const question = { id: 'q', role: 'user', content: 'question', files: [], createdAt: 1 }
  const prefix = {
    id: 'a',
    role: 'assistant',
    createdAt: 2,
    model: 'm',
    prefix: true,
    status: 'done',
    blocks: [{ type: 'thinking', thinking: 'cut during thinking', startedAt: 1 }],
  }
  const continued = openaiRequest.toOpenAIMessages(
    'system',
    [],
    question,
    new Map(),
    prefix,
    null
  )
  const tail = continued.slice(-2)
  assert.equal(tail[0].role, 'assistant')
  assert.equal(tail[0].content, '')
  assert.equal(tail[0].reasoning_content, 'cut during thinking')
  assert.equal(tail[1].role, 'user')
  assert.match(tail[1].content, /Continue your previous answer/)

  const recovered = openaiRequest.toOpenAIMessages(
    'system',
    [],
    question,
    new Map(),
    undefined,
    null,
    undefined,
    undefined,
    undefined,
    undefined,
    {
      reasoning: 'reasoned but never answered',
      instruction: continuationSeam.EMPTY_ANSWER_RECOVERY_INSTRUCTION,
    }
  )
  const recoveryTail = recovered.slice(-2)
  assert.equal(recoveryTail[0].content, '')
  assert.equal(recoveryTail[0].reasoning_content, 'reasoned but never answered')
  assert.equal(recoveryTail[1].content, continuationSeam.EMPTY_ANSWER_RECOVERY_INSTRUCTION)
})

test('roots/auto-continue: reasoning-only truncation is continuable, pure emptiness is not', () => {
  const base = {
    status: 'done',
    stopReason: 'max_tokens',
    prefix: true,
    aborted: false,
    hasRenderable: false,
    depth: 0,
    canContinue: true,
  }
  assert.equal(streamPhases.shouldAutoContinue({ ...base, hasReasoning: true }), true)
  assert.equal(streamPhases.shouldAutoContinue({ ...base, hasReasoning: false }), false)
  assert.equal(streamPhases.shouldAutoContinue(base), false)

  const stream = read('src/services/chat/store/stream/index.ts')
  assert.ok(stream.includes('EMPTY_ANSWER_RECOVERY_INSTRUCTION'), 'empty recovery replays reasoning')
  assert.ok(stream.includes('hasReasoning: hasReasoning(ctx.reply)'), 'truncation decision sees reasoning')
  assert.ok(
    stream.includes('!autoContinue &&\n          !ctx.controller.signal.aborted &&\n          ctx.reply.stopReason !== \'refusal\''),
    'empty-response check cannot intercept a scheduled continuation'
  )
})

/* -------------------------------------------------------------------------- */
/* Long session: snapshots, window, derived caches                            */
/* -------------------------------------------------------------------------- */

const makeSession = (rounds, id = 's1') => {
  const messages = []
  let previous = null
  for (let index = 0; index < rounds; index += 1) {
    const user = {
      id: `u${index}`,
      role: 'user',
      content: `question ${index}`,
      files: [],
      createdAt: index * 10,
      parentId: previous,
      selectedChildId: `a${index}`,
    }
    const assistant = {
      id: `a${index}`,
      role: 'assistant',
      createdAt: index * 10 + 1,
      model: 'm',
      prefix: true,
      status: 'done',
      blocks: [{ type: 'text', text: `answer ${index}. ${'detail '.repeat(80)}` }],
      parentId: user.id,
      selectedChildId: null,
    }
    user.selectedChildId = assistant.id
    if (index < rounds - 1) {
      assistant.selectedChildId = `u${index + 1}`
    }
    messages.push(user, assistant)
    previous = assistant.id
  }
  return {
    id,
    title: 'long session',
    createdAt: 0,
    updatedAt: 1,
    rootMessageId: 'u0',
    messages,
  }
}

test('roots/snapshot: live snapshot merges into a pending reply and never touches settled ones', () => {
  const session = makeSession(3)
  const last = session.messages.at(-1)
  const pending = { ...last, status: 'streaming', blocks: [{ type: 'text', text: 'partial' }] }
  const withPending = {
    ...session,
    messages: session.messages.map((message) => (message.id === pending.id ? pending : message)),
  }
  const snapshot = {
    id: withPending.id,
    savedAt: 5,
    message: { ...pending, blocks: [{ type: 'text', text: 'partial + more' }] },
  }
  const merged = streamSnapshot.mergeStreamSnapshot(withPending, snapshot)
  const restored = merged.messages.find((message) => message.id === pending.id)
  assert.equal(restored.blocks[0].text, 'partial + more')
  assert.equal(restored.parentId, pending.parentId)
  assert.equal(restored.selectedChildId, pending.selectedChildId)
  assert.equal(withPending.messages.find((m) => m.id === pending.id).blocks[0].text, 'partial')

  assert.equal(streamSnapshot.mergeStreamSnapshot(session, snapshot), session, 'settled reply ignores stale snapshot')
  assert.equal(
    streamSnapshot.mergeStreamSnapshot(withPending, { ...snapshot, id: 'other' }),
    withPending
  )
})

test('roots/window: mounted messages stay bounded while scrolling a long conversation', () => {
  const length = 1000
  let window = messageWindow.initialMessageWindow(length)
  assert.equal(window.end - window.start, messageWindow.MESSAGE_WINDOW_INITIAL)
  assert.equal(window.end, length)

  let maxMounted = 0
  for (let step = 0; step < 60; step += 1) {
    window = messageWindow.shiftMessageWindowUp(window, length)
    maxMounted = Math.max(maxMounted, window.end - window.start)
  }
  assert.equal(window.start, 0)
  assert.ok(maxMounted <= messageWindow.MESSAGE_WINDOW_MAX, `mounted ${maxMounted} <= ${messageWindow.MESSAGE_WINDOW_MAX}`)

  let guard = 0
  while (window.end < length && guard < 100) {
    window = messageWindow.shiftMessageWindowDown(window, length)
    guard += 1
    assert.ok(window.end - window.start <= messageWindow.MESSAGE_WINDOW_MAX)
  }
  assert.equal(window.end, length)

  const pinned = messageWindow.syncMessageWindow(window, length, length + 1)
  assert.equal(pinned.end, length + 1)
  assert.equal(pinned.end - pinned.start, window.end - window.start, 'tail growth keeps window size')

  const readingOld = { start: 200, end: 320 }
  assert.deepEqual(
    messageWindow.syncMessageWindow(readingOld, length, length + 2),
    readingOld,
    'a reader scrolled up is not shifted by new messages'
  )
})

test('roots/caches: reply-only update reuses visible path and versions without rescanning', () => {
  const session = makeSession(400)
  const path = branches.getVisibleMessages(session)
  assert.equal(path.length, 800)
  assert.equal(branches.getVisibleMessages(session), path, 'repeated call hits the cache')

  const versions = branches.buildMessageVersions(session, new Map())
  const last = path.at(-1)
  const updated = {
    ...last,
    blocks: [...last.blocks, { type: 'text', text: ' more' }],
    parentId: last.parentId,
    selectedChildId: last.selectedChildId,
  }
  const next = {
    ...session,
    messages: session.messages.map((message) => (message.id === last.id ? updated : message)),
  }
  branches.primeReplyUpdateCaches(session, next, updated)
  const nextPath = branches.getVisibleMessages(next)
  assert.equal(nextPath.at(-1), updated, 'changed reply is visible without a rescan')
  assert.equal(nextPath[0], path[0], 'untouched messages keep their identity')
  assert.equal(branches.buildMessageVersions(next, versions), versions, 'versions map reused')

  const appended = branches.appendBranch(session, last.id, [
    {
      id: 'extra',
      role: 'assistant',
      createdAt: 99999,
      model: 'm',
      prefix: true,
      status: 'done',
      blocks: [{ type: 'text', text: 'branch' }],
    },
  ])
  assert.equal(branches.getVisibleMessages(appended).at(-1).id, 'extra', 'branch change recomputes')
})

test('roots/persistence: streaming flush writes only a reply snapshot, full saves are latest-wins', () => {
  const context = read('src/services/chat/store/stream/context.ts')
  assert.ok(context.includes('persistStreaming(ctx.sessionId, ctx.reply)'))
  assert.equal(context.includes('persist(ctx.sessionId)'), false, 'streaming flush never saves the whole session')

  const db = read('src/services/chat/db.ts')
  assert.ok(db.includes('streamSnapshots'))
  assert.ok(db.includes('saveStreamSnapshot'))
  assert.ok(db.includes('loadStreamSnapshot'))

  const core = read('src/services/chat/store/core.ts')
  assert.ok(core.includes('const persistRuns = new Map'))
  assert.ok(core.includes('if (run.running)'))
  assert.ok(core.includes('run.next = { session, files: pendingFiles.get(sessionId) }'))
  assert.ok(core.includes('const snapshotRuns = new Map'))

  const list = read('src/components/messages/MessageList.tsx')
  assert.ok(list.includes('shiftMessageWindowUp') && list.includes('shiftMessageWindowDown'))
  assert.ok(list.includes('data-message-anchor'))
  assert.equal(list.includes('size + WINDOW_STEP'), false, 'old unbounded window growth removed')
  // v3 TurnScrubber stays wired to the bounded window: an unmounted turn jump
  // moves the window and scrolls after render.
  assert.ok(list.includes('<TurnScrubber') && list.includes('onJump={jumpToTurn}'))
  assert.ok(read('src/components/messages/TurnScrubber.tsx').includes('onJump?.(id)'))

  // v3 Worker: content parts/objects flow through and seam rewrites stay valid.
  const worker = read('worker/src/chat.ts')
  assert.ok(worker.includes('contentTextOf'))
  assert.ok(worker.includes("data === '[DONE]' || data.trim() === '[DONE]'"))
  assert.ok(worker.includes('JSON.stringify(frame)'))
  assert.equal(
    /out = out\.replace\(contentMatch\[0\], `"content":\$\{JSON\.stringify\(emit\)\}`\)/.test(worker),
    false,
    'seam rewrite uses a function replacer, not a $-pattern string'
  )
})
