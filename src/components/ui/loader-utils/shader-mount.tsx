import * as React from 'react'
import { hexToRgba, type RgbaColor } from './shaders'

export interface ShaderMountProps extends React.HTMLAttributes<HTMLDivElement> {
  fragmentShader: string
  width: number
  height: number
  speed?: number
  uniforms: {
    u_shape?: number
    u_scale?: number
    u_pxSize?: number
    u_color?: string
    u_colorFront?: string
    u_colorBack?: string
  }
}

const VERTEX_SHADER = /* glsl */ `
attribute vec2 a_position;
varying vec2 v_uv;
void main() {
  v_uv = a_position * 0.5 + 0.5;
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`

function compileShader(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type)
  if (!shader) return null
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader)
    return null
  }
  return shader
}

function createProgram(gl: WebGLRenderingContext, fragSource: string): WebGLProgram | null {
  const vert = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER)
  const frag = compileShader(gl, gl.FRAGMENT_SHADER, fragSource)
  if (!vert || !frag) {
    if (vert) gl.deleteShader(vert)
    if (frag) gl.deleteShader(frag)
    return null
  }
  const program = gl.createProgram()
  if (!program) return null
  gl.attachShader(program, vert)
  gl.attachShader(program, frag)
  gl.linkProgram(program)
  gl.deleteShader(vert)
  gl.deleteShader(frag)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program)
    return null
  }
  return program
}

// Single app motion contract (v0.7.8): only body.motion-off pauses animations.
// Do NOT freeze on OS prefers-reduced-motion so the live loader always moves by default.
const isMotionPaused = (): boolean => {
  if (typeof document === 'undefined' || !document.body) return false
  return document.body.classList.contains('motion-off')
}

const lerpRgba = (current: RgbaColor, target: RgbaColor, t: number): void => {
  current[0] += (target[0] - current[0]) * t
  current[1] += (target[1] - current[1]) * t
  current[2] += (target[2] - current[2]) * t
  current[3] += (target[3] - current[3]) * t
}

/* ---------- Canvas 2D fallback: same crisp dither shapes, no WebGL needed ---------- */

const fract = (value: number): number => value - Math.floor(value)

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value))

const smoothFall = (hi: number, lo: number, value: number): number => {
  const t = clamp01((value - hi) / (lo - hi))
  return t * t * (3 - 2 * t)
}

const smoothRise = (lo: number, hi: number, value: number): number => {
  const t = clamp01((value - lo) / (hi - lo))
  return t * t * (3 - 2 * t)
}

const hash21 = (x: number, y: number): number => {
  let px = fract(x * 123.34)
  let py = fract(y * 456.21)
  const dot = px * (px + 45.32) + py * (py + 45.32)
  px += dot
  py += dot
  return fract(px * py)
}

const valueNoise = (x: number, y: number): number => {
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const fx = x - ix
  const fy = y - iy
  const ux = fx * fx * (3 - 2 * fx)
  const uy = fy * fy * (3 - 2 * fy)
  const a = hash21(ix, iy)
  const b = hash21(ix + 1, iy)
  const c = hash21(ix, iy + 1)
  const d = hash21(ix + 1, iy + 1)
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy
}

const shapeField2D = (px: number, py: number, shape: number, t: number): number => {
  const r = Math.hypot(px, py)
  const a = Math.atan2(py, px)

  if (shape > 2.5) {
    const ringWave = Math.sin(r * 14 - t * 5.2) * 0.5 + 0.5
    const pulse = 0.9 + 0.1 * Math.sin(t * 2.8)
    const env = smoothFall(0.98 * pulse, 0.08, r)
    const core = smoothFall(0.42, 0, r) * (0.65 + 0.35 * Math.sin(t * 4.4))
    return clamp01(env * (0.3 + 0.7 * ringWave) + core * 0.35)
  }

  if (shape > 1.5) {
    const rotA = a + r * 4.2 - t * 3.8
    const rotB = a * 2 - r * 2.6 + t * 2.4
    const arms = Math.sin(rotA * 3) * 0.5 + 0.5
    const crossArms = Math.cos(rotB) * 0.5 + 0.5
    const morph = 0.12 * Math.sin(a * 3 - t * 3.2) + 0.08 * Math.cos(a * 2 + t * 2.6)
    const core = smoothFall(0.94 + morph, 0.1, r)
    const eye = smoothFall(0.32, 0, r) * (0.55 + 0.45 * Math.sin(t * 4.8))
    return clamp01(core * (0.28 + 0.54 * arms + 0.24 * crossArms) + eye * 0.25)
  }

  const breath = 0.86 + 0.12 * Math.sin(t * 3.1)
  const flowX = Math.cos(t * 1.9) * 0.65
  const flowY = Math.sin(t * 1.6) * 0.65
  const n = valueNoise(px * 2.8 + flowX * 2.2, py * 2.8 + flowY * 2.2)
  const wave = Math.sin(a * 2 - t * 3.4 + r * 3.2) * 0.5 + 0.5
  const wobble = (n - 0.5) * 0.22 + (wave - 0.5) * 0.08
  const edge = smoothFall(breath + wobble, 0.12, r)
  const ox = Math.cos(t * 2.9) * 0.34
  const oy = Math.sin(t * 2.9) * 0.34
  const highlight = smoothFall(0.68, 0, Math.hypot(px - ox, py - oy))
  return clamp01(edge * (0.38 + 0.42 * n + 0.32 * wave) + highlight * edge * 0.52)
}

const BAYER_4 = [
  0 / 16, 8 / 16, 2 / 16, 10 / 16,
  12 / 16, 4 / 16, 14 / 16, 6 / 16,
  3 / 16, 11 / 16, 1 / 16, 9 / 16,
  15 / 16, 7 / 16, 13 / 16, 5 / 16,
]

const bayer4 = (x: number, y: number): number => BAYER_4[(x & 3) + (y & 3) * 4] ?? 0

export function ShaderMount({
  fragmentShader,
  width,
  height,
  speed = 1,
  uniforms,
  className,
  style,
  ...props
}: ShaderMountProps) {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null)
  const frontColor = uniforms.u_colorFront ?? uniforms.u_color ?? '#f97316'

  const targetRef = React.useRef({
    shape: uniforms.u_shape ?? 1,
    scale: uniforms.u_scale ?? 0.6,
    pxSize: uniforms.u_pxSize ?? 2,
    speed,
    color: hexToRgba(frontColor),
    colorBack: hexToRgba(uniforms.u_colorBack ?? 'transparent'),
  })

  targetRef.current = {
    shape: uniforms.u_shape ?? 1,
    scale: uniforms.u_scale ?? 0.6,
    pxSize: uniforms.u_pxSize ?? 2,
    speed,
    color: hexToRgba(frontColor),
    colorBack: hexToRgba(uniforms.u_colorBack ?? 'transparent'),
  }

  const currentRef = React.useRef<{
    shape: number
    scale: number
    color: RgbaColor
    colorBack: RgbaColor
  }>({
    shape: targetRef.current.shape,
    scale: targetRef.current.scale,
    color: [...targetRef.current.color] as RgbaColor,
    colorBack: [...targetRef.current.colorBack] as RgbaColor,
  })

  React.useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 3))
    canvas.width = Math.max(1, Math.round(width * dpr))
    canvas.height = Math.max(1, Math.round(height * dpr))

    const gl =
      (canvas.getContext('webgl2', {
        alpha: true,
        antialias: true,
        premultipliedAlpha: false,
      }) as WebGLRenderingContext | null) ??
      (canvas.getContext('webgl', {
        alpha: true,
        antialias: true,
        premultipliedAlpha: false,
      }) as WebGLRenderingContext | null)

    let rafId = 0
    let disposed = false
    let lastFrameTime = performance.now()
    let animPhase = 0.65

    const observeMotionAndVisibility = (schedule: () => void) => {
      const onVisibility = () => {
        if (!document.hidden && !disposed && !isMotionPaused()) {
          lastFrameTime = performance.now()
          schedule()
        }
      }
      document.addEventListener('visibilitychange', onVisibility)

      let motionObserver: MutationObserver | null = null
      if (typeof MutationObserver !== 'undefined' && document.body) {
        motionObserver = new MutationObserver(() => {
          if (!disposed) {
            lastFrameTime = performance.now()
            schedule()
          }
        })
        motionObserver.observe(document.body, {
          attributes: true,
          attributeFilter: ['class'],
        })
      }

      return () => {
        document.removeEventListener('visibilitychange', onVisibility)
        motionObserver?.disconnect()
      }
    }

    if (gl) {
      const program = createProgram(gl, fragmentShader)
      if (program) {
        const buffer = gl.createBuffer()
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
        gl.bufferData(
          gl.ARRAY_BUFFER,
          new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
          gl.STATIC_DRAW
        )

        const posLoc = gl.getAttribLocation(program, 'a_position')
        const resLoc = gl.getUniformLocation(program, 'u_resolution')
        const timeLoc = gl.getUniformLocation(program, 'u_time')
        const shapeLoc = gl.getUniformLocation(program, 'u_shape')
        const scaleLoc = gl.getUniformLocation(program, 'u_scale')
        const pxSizeLoc = gl.getUniformLocation(program, 'u_pxSize')
        const dprLoc = gl.getUniformLocation(program, 'u_dpr')
        const colorLoc = gl.getUniformLocation(program, 'u_color')
        const backLoc = gl.getUniformLocation(program, 'u_colorBack')

        const renderWebGL = (now: number) => {
          if (disposed) return
          const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000))
          lastFrameTime = now

          const target = targetRef.current
          const curr = currentRef.current
          const lerpFactor = 1 - Math.exp(-dt * 9.0)
          lerpRgba(curr.color, target.color, lerpFactor)
          lerpRgba(curr.colorBack, target.colorBack, lerpFactor)
          curr.shape += (target.shape - curr.shape) * lerpFactor
          curr.scale += (target.scale - curr.scale) * lerpFactor

          const paused = isMotionPaused()
          if (!paused) {
            animPhase += dt * target.speed
          }

          gl.viewport(0, 0, canvas.width, canvas.height)
          gl.clearColor(0, 0, 0, 0)
          gl.clear(gl.COLOR_BUFFER_BIT)
          gl.enable(gl.BLEND)
          gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)

          gl.useProgram(program)
          gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
          gl.enableVertexAttribArray(posLoc)
          gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0)

          if (resLoc) gl.uniform2f(resLoc, canvas.width, canvas.height)
          if (timeLoc) gl.uniform1f(timeLoc, animPhase)
          if (shapeLoc) gl.uniform1f(shapeLoc, target.shape)
          if (scaleLoc) gl.uniform1f(scaleLoc, curr.scale)
          if (pxSizeLoc) gl.uniform1f(pxSizeLoc, target.pxSize)
          if (dprLoc) gl.uniform1f(dprLoc, canvas.width / Math.max(width, 1))
          if (colorLoc) gl.uniform4f(colorLoc, curr.color[0], curr.color[1], curr.color[2], curr.color[3])
          if (backLoc) {
            gl.uniform4f(
              backLoc,
              curr.colorBack[0],
              curr.colorBack[1],
              curr.colorBack[2],
              curr.colorBack[3]
            )
          }

          gl.drawArrays(gl.TRIANGLES, 0, 6)

          if (!paused && !document.hidden) {
            rafId = requestAnimationFrame(renderWebGL)
          }
        }

        const scheduleWebGL = () => {
          cancelAnimationFrame(rafId)
          rafId = requestAnimationFrame(renderWebGL)
        }

        const detach = observeMotionAndVisibility(scheduleWebGL)
        scheduleWebGL()

        return () => {
          disposed = true
          cancelAnimationFrame(rafId)
          detach()
          if (buffer) gl.deleteBuffer(buffer)
          gl.deleteProgram(program)
        }
      }
    }

    // Animated Canvas 2D graceful fallback (when WebGL context is unavailable).
    // Draws the same crisp Bayer-dither shapes so weak/blocked GPUs still get
    // the designed red swirl / orange sphere instead of a plain blurred blob.
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const render2D = (now: number) => {
      if (disposed) return
      const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000))
      lastFrameTime = now

      const target = targetRef.current
      const curr = currentRef.current
      const lerpFactor = 1 - Math.exp(-dt * 9.0)
      lerpRgba(curr.color, target.color, lerpFactor)
      lerpRgba(curr.colorBack, target.colorBack, lerpFactor)
      curr.shape += (target.shape - curr.shape) * lerpFactor
      curr.scale += (target.scale - curr.scale) * lerpFactor

      const paused = isMotionPaused()
      if (!paused) {
        animPhase += dt * target.speed
      }

      const w = canvas.width
      const h = canvas.height
      const canvasDpr = w / Math.max(width, 1)
      ctx.clearRect(0, 0, w, h)

      const back = curr.colorBack
      if (back[3] > 0.001) {
        ctx.fillStyle = `rgba(${Math.round(back[0] * 255)}, ${Math.round(back[1] * 255)}, ${Math.round(back[2] * 255)}, ${back[3]})`
        ctx.fillRect(0, 0, w, h)
      }

      let cell = Math.max(1, Math.floor((target.pxSize > 0 ? target.pxSize : 2) * canvasDpr))
      const maxCells = 40
      if (Math.max(w, h) / cell > maxCells) {
        cell *= Math.ceil(Math.max(w, h) / cell / maxCells)
      }
      const aspect = w / Math.max(h, 1)
      const scale = Math.max(curr.scale, 0.2)
      const [r, g, b, a] = curr.color

      for (let y = 0; y * cell < h; y += 1) {
        for (let x = 0; x * cell < w; x += 1) {
          const ux = ((x + 0.5) * cell) / w
          const uy = ((y + 0.5) * cell) / h
          const px = ((ux - 0.5) * 2 * aspect) / scale
          const py = ((uy - 0.5) * 2) / scale
          const field = shapeField2D(px, py, target.shape, animPhase)
          const threshold = bayer4(x, y)
          const dither = field > threshold * 0.82 + 0.04 ? 1 : 0
          const core = smoothRise(0.24, 0.66, field) * 0.26
          const alpha = Math.min(1, Math.max(dither, core)) * a
          if (alpha <= 0.01) {
            continue
          }
          const shade = Math.min(0.55, field * 0.35)
          const cr = Math.round((r + (1 - r) * shade) * 255)
          const cg = Math.round((g + (0.94 - g) * shade) * 255)
          const cb = Math.round((b + (0.84 - b) * shade) * 255)
          ctx.fillStyle = `rgba(${cr}, ${cg}, ${cb}, ${alpha})`
          ctx.fillRect(x * cell, y * cell, cell, cell)
        }
      }

      if (!paused && !document.hidden) {
        rafId = requestAnimationFrame(render2D)
      }
    }

    const schedule2D = () => {
      cancelAnimationFrame(rafId)
      rafId = requestAnimationFrame(render2D)
    }

    const detach = observeMotionAndVisibility(schedule2D)
    schedule2D()

    return () => {
      disposed = true
      cancelAnimationFrame(rafId)
      detach()
    }
  }, [fragmentShader, width, height])

  return (
    <div
      className={className}
      style={{
        width,
        height,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        ...style,
      }}
      {...props}
    >
      <canvas
        ref={canvasRef}
        style={{
          width: '100%',
          height: '100%',
          display: 'block',
        }}
      />
    </div>
  )
}
