#!/usr/bin/env node
/**
 * Gemo AI — app icon, splash and Android resource generator.
 *
 * Source art is one vector (the blue tile with the ice-white Gemo blob and its
 * two star-eyed capsules). Rendering from SVG keeps every size crisp instead of
 * resampling a single bitmap.
 *
 *   node scripts/generate-icons.mjs            # web / PWA icons + favicon
 *   node scripts/generate-icons.mjs --android  # also Android res + manifest
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const ANDROID = process.argv.includes('--android')
const BG_COLOR = '#0A3FA6'
const DARK_BASE = '#151517'

/* ---------- vector geometry (1024 × 1024 art board) ---------- */

const BLOB_POINTS = [
  [520, 130],
  [790, 250],
  [905, 530],
  [820, 760],
  [500, 900],
  [200, 740],
  [128, 470],
  [245, 230],
]

/** Closed polygon with smooth quadratic corners. */
const roundedPolygon = (points, radius) => {
  const n = points.length
  const parts = []
  for (let i = 0; i < n; i += 1) {
    const prev = points[(i - 1 + n) % n]
    const cur = points[i]
    const next = points[(i + 1) % n]
    const v1 = [prev[0] - cur[0], prev[1] - cur[1]]
    const v2 = [next[0] - cur[0], next[1] - cur[1]]
    const l1 = Math.hypot(v1[0], v1[1])
    const l2 = Math.hypot(v2[0], v2[1])
    const r1 = Math.min(radius, l1 / 2)
    const r2 = Math.min(radius, l2 / 2)
    const p1 = [cur[0] + (v1[0] / l1) * r1, cur[1] + (v1[1] / l1) * r1]
    const p2 = [cur[0] + (v2[0] / l2) * r2, cur[1] + (v2[1] / l2) * r2]
    parts.push(`${i === 0 ? 'M' : 'L'} ${p1[0].toFixed(1)} ${p1[1].toFixed(1)}`)
    parts.push(`Q ${cur[0]} ${cur[1]} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`)
  }
  return `${parts.join(' ')} Z`
}

const BLOB_PATH = roundedPolygon(BLOB_POINTS, 96)
const STAR_PATH =
  'M0 -34 C6 -14 14 -6 34 0 C14 6 6 14 0 34 C-6 14 -14 6 -34 0 C-14 -6 -6 -14 0 -34 Z'

const defs = (prefix) => `
  <defs>
    <linearGradient id="${prefix}-bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#07286E"/>
      <stop offset="0.5" stop-color="#0B3EA6"/>
      <stop offset="1" stop-color="#0C5FE0"/>
    </linearGradient>
    <linearGradient id="${prefix}-ice" x1="0.2" y1="0.1" x2="0.8" y2="0.95">
      <stop offset="0" stop-color="#FFFFFF"/>
      <stop offset="0.55" stop-color="#F2F8FF"/>
      <stop offset="1" stop-color="#B6D8FF"/>
    </linearGradient>
    <filter id="${prefix}-soft" x="-10%" y="-10%" width="120%" height="120%">
      <feGaussianBlur stdDeviation="10"/>
    </filter>
  </defs>`

const eye = (cx, cy, rotation = 18) => `
  <g transform="translate(${cx} ${cy}) rotate(${rotation})">
    <ellipse rx="82" ry="126" fill="#0B3DA0"/>
    <g transform="translate(-16 -42) scale(1.08)" fill="#FFFFFF">
      <path d="${STAR_PATH}"/>
    </g>
    <circle cx="22" cy="44" r="13" fill="#FFFFFF"/>
  </g>`

/** The blob with its two eyes, centred in the 1024 art board. */
const mascot = (prefix) => `
  <path d="${BLOB_PATH}" fill="url(#${prefix}-ice)"/>
  <path d="${BLOB_PATH}" fill="none" stroke="url(#${prefix}-ice)" stroke-width="10" opacity="0.65" filter="url(#${prefix}-soft)"/>
  ${eye(492, 566)}
  ${eye(666, 466)}`

/**
 * Full icon art. `scale` shrinks the mascot around the centre (maskable/adaptive
 * safe zone); `corners` clips the tile for legacy launchers; `round` uses a circle.
 */
export const iconSvg = ({ size = 1024, scale = 1, rounded = 0, round = false, transparentBg = false } = {}) => {
  const prefix = `g${Math.round(size)}${Math.round(scale * 100)}${rounded}${round ? 'r' : ''}`
  const clipShape = round
    ? `<circle cx="512" cy="512" r="512"/>`
    : rounded > 0
      ? `<rect x="0" y="0" width="1024" height="1024" rx="${rounded}"/>`
      : ''
  const clip = clipShape
    ? `<clipPath id="${prefix}-clip">${clipShape}</clipPath>`
    : ''
  const s = scale
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">
    ${defs(prefix)}
    ${clip}
    <g ${clipShape ? `clip-path="url(#${prefix}-clip)"` : ''}>
      ${transparentBg ? '' : `<rect x="0" y="0" width="1024" height="1024" fill="url(#${prefix}-bg)"/>`}
      <g transform="translate(512 512) scale(${s}) translate(-512 -512)">
        ${mascot(prefix)}
      </g>
    </g>
  </svg>`
}

/** Dark launch splash: quiet app background with the rounded app tile centred. */
export const splashSvg = (width, height) => {
  const short = Math.min(width, height)
  const tile = short * 0.27
  const x = (width - tile) / 2
  const y = (height - tile) / 2
  const s = tile / 1024
  const prefix = `sp${width}x${height}`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    ${defs(prefix)}
    <defs>
      <clipPath id="${prefix}-tile">
        <rect x="${x}" y="${y}" width="${tile}" height="${tile}" rx="${tile * 0.225}"/>
      </clipPath>
    </defs>
    <rect x="0" y="0" width="${width}" height="${height}" fill="${DARK_BASE}"/>
    <g clip-path="url(#${prefix}-tile)">
      <g transform="translate(${x} ${y}) scale(${s})">
        <rect x="0" y="0" width="1024" height="1024" fill="url(#${prefix}-bg)"/>
        ${mascot(prefix)}
      </g>
    </g>
  </svg>`
}

const renderPng = async (svg, outPath, size, { opaque = false } = {}) => {
  mkdirSync(dirname(outPath), { recursive: true })
  let pipeline = sharp(Buffer.from(svg))
  if (size) {
    pipeline = pipeline.resize(size, size)
  }
  if (opaque) {
    pipeline = pipeline.flatten({ background: BG_COLOR }).removeAlpha()
  }
  await pipeline.png({ compressionLevel: 9 }).toFile(outPath)
}

/* ---------- web / PWA icons ---------- */

const webIcons = [
  ['src/assets/appicon-32.png', 32, { opaque: true, scale: 1 }],
  ['src/assets/appicon-64.png', 64, { opaque: true, scale: 1 }],
  ['src/assets/appicon-192.png', 192, { opaque: true, scale: 1 }],
  ['src/assets/appicon-512.png', 512, { opaque: true, scale: 1 }],
  ['src/assets/appicon-512-maskable.png', 512, { opaque: true, scale: 0.82 }],
  ['src/assets/apple-touch-icon.png', 180, { opaque: true, scale: 1 }],
  ['public/favicon.png', 32, { opaque: true, scale: 1 }],
  ['public/apple-touch-icon.png', 180, { opaque: true, scale: 1 }],
  ['public/appicon-192.png', 192, { opaque: true, scale: 1 }],
  ['public/appicon-512.png', 512, { opaque: true, scale: 1 }],
  ['public/appicon-512-maskable.png', 512, { opaque: true, scale: 0.82 }],
]

/* ---------- Android resources + manifest ---------- */

const DENSITIES = [
  ['mdpi', 1],
  ['hdpi', 1.5],
  ['xhdpi', 2],
  ['xxhdpi', 3],
  ['xxxhdpi', 4],
]

const ANDROID_PERMISSIONS = `
    <!-- Gemo permissions (added by scripts/generate-icons.mjs) -->
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
    <uses-permission android:name="android.permission.RECORD_AUDIO" />
    <uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />
    <uses-permission android:name="android.permission.CAMERA" />
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
    <uses-permission android:name="android.permission.READ_MEDIA_IMAGES" />
    <uses-permission android:name="android.permission.READ_MEDIA_VIDEO" />
    <uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />
    <uses-feature android:name="android.hardware.camera" android:required="false" />
    <uses-feature android:name="android.hardware.camera.autofocus" android:required="false" />
    <uses-feature android:name="android.hardware.microphone" android:required="false" />
`

const patchManifest = (resRoot) => {
  const manifestPath = resolve(root, 'android/app/src/main/AndroidManifest.xml')
  if (!existsSync(manifestPath)) {
    throw new Error('AndroidManifest.xml not found — run `npx cap add android` first')
  }
  let xml = readFileSync(manifestPath, 'utf8')
  if (!xml.includes('android.permission.RECORD_AUDIO')) {
    xml = xml.replace('</manifest>', `${ANDROID_PERMISSIONS}</manifest>`)
  }
  if (!xml.includes('windowSoftInputMode')) {
    xml = xml.replace(
      'android:name=".MainActivity"',
      'android:name=".MainActivity"\n            android:windowSoftInputMode="adjustResize"'
    )
  }
  writeFileSync(manifestPath, xml)
  console.log('patched AndroidManifest.xml (permissions + adjustResize)')
  void resRoot
}

const generateAndroid = async () => {
  const resRoot = resolve(root, 'android/app/src/main/res')
  if (!existsSync(resRoot)) {
    throw new Error('android/app/src/main/res not found — run `npx cap add android` first')
  }

  for (const [density, factor] of DENSITIES) {
    const legacy = Math.round(48 * factor)
    const foreground = Math.round(108 * factor)
    const dir = join(resRoot, `mipmap-${density}`)
    await renderPng(iconSvg({ rounded: 232 }), join(dir, 'ic_launcher.png'), legacy)
    await renderPng(iconSvg({ round: true }), join(dir, 'ic_launcher_round.png'), legacy)
    await renderPng(
      iconSvg({ transparentBg: true, scale: 0.62 }),
      join(dir, 'ic_launcher_foreground.png'),
      foreground
    )
  }

  // Adaptive icon background colour (foreground PNG sits on top).
  mkdirSync(join(resRoot, 'values'), { recursive: true })
  writeFileSync(
    join(resRoot, 'values/ic_launcher_background.xml'),
    `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${BG_COLOR}</color>\n</resources>\n`
  )

  // Splash screens: replace the stock Capacitor splash with the dark Gemo tile.
  const drawables = readdirSync(resRoot).filter((name) => name.startsWith('drawable'))
  for (const dirName of drawables) {
    const splashPath = join(resRoot, dirName, 'splash.png')
    if (!existsSync(splashPath)) {
      continue
    }
    const meta = await sharp(splashPath).metadata()
    if (!meta.width || !meta.height) {
      continue
    }
    await renderPng(splashSvg(meta.width, meta.height), splashPath, null, { opaque: true })
  }

  patchManifest(resRoot)
  console.log('generated Android icons, adaptive foreground and splash screens')
}

const main = async () => {
  for (const [rel, size, opts] of webIcons) {
    const svg = iconSvg({ size, scale: opts.scale })
    await renderPng(svg, resolve(root, rel), size, { opaque: opts.opaque })
  }
  console.log(`generated ${webIcons.length} web icons`)
  if (ANDROID) {
    await generateAndroid()
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error)
    process.exit(1)
  })
}
