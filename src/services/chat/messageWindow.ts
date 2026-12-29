/**
 * Pure window arithmetic for the message list.
 *
 * Root problem: the old list mounted the last 60 messages and then grew its
 * window by 40 every time the top sentinel appeared, never shrinking it. In a
 * long conversation scrolled upwards every message eventually stayed in the
 * DOM, so DOM node count grew without bound. This window is bounded to
 * MESSAGE_WINDOW_MAX mounted messages at any time and can move in both
 * directions; MessageList anchors the scroll position when it shifts.
 *
 * A window is a half-open slice [start, end) over the visible message path.
 */
export type MessageWindow = { start: number; end: number }

export const MESSAGE_WINDOW_INITIAL = 60
export const MESSAGE_WINDOW_STEP = 40
export const MESSAGE_WINDOW_MAX = 120

export const clampMessageWindow = (window: MessageWindow, length: number): MessageWindow => {
  const total = Math.max(0, length)
  const start = Math.min(Math.max(0, window.start), total)
  const end = Math.min(Math.max(start, window.end), total)
  return { start, end }
}

/** Initial window: the latest messages, pinned to the tail. */
export const initialMessageWindow = (length: number): MessageWindow => {
  const total = Math.max(0, length)
  return { start: Math.max(0, total - MESSAGE_WINDOW_INITIAL), end: total }
}

/**
 * Follow tail growth. When the window was pinned to the tail, keep the same
 * mounted count and follow the new end (streaming appends one or two messages).
 * Otherwise keep the user's position untouched.
 */
export const syncMessageWindow = (
  window: MessageWindow,
  previousLength: number,
  nextLength: number
): MessageWindow => {
  if (previousLength === nextLength) {
    return clampMessageWindow(window, nextLength)
  }
  if (window.end >= previousLength) {
    const size = Math.max(0, window.end - window.start)
    const end = nextLength
    return clampMessageWindow({ start: end - size, end }, nextLength)
  }
  return clampMessageWindow(window, nextLength)
}

/**
 * Mount older messages (user reached the top). Keeps everything currently
 * mounted and prepends up to STEP messages; only when the mounted count would
 * exceed MAX are the newest (off-screen, below) messages released.
 */
export const shiftMessageWindowUp = (window: MessageWindow, length: number): MessageWindow => {
  const current = clampMessageWindow(window, length)
  if (current.start <= 0) {
    return current
  }
  const start = Math.max(0, current.start - MESSAGE_WINDOW_STEP)
  const end = Math.min(current.end, start + MESSAGE_WINDOW_MAX)
  return clampMessageWindow({ start, end }, length)
}

/**
 * Mount newer messages (user reached the bottom). Keeps the current window and
 * appends up to STEP messages; only when the count would exceed MAX are the
 * oldest (off-screen, above) messages released.
 */
export const shiftMessageWindowDown = (window: MessageWindow, length: number): MessageWindow => {
  const current = clampMessageWindow(window, length)
  if (current.end >= length) {
    return current
  }
  const end = Math.min(length, current.end + MESSAGE_WINDOW_STEP)
  const start = Math.max(0, end - MESSAGE_WINDOW_MAX)
  return clampMessageWindow({ start, end }, length)
}
