#!/usr/bin/env node
/**
 * Gemo AI — Android icon, splash, permission and Firebase config generator.
 *
 * The logo comes from the user's own PNG artwork (src/assets/appicon-512.png
 * and src/assets/appicon-512-maskable.png). This script never redraws the
 * logo: it only resamples/crops those PNGs and copies them to public/.
 *
 *   node scripts/generate-icons.mjs            # copy web / PWA icons + favicon
 *   node scripts/generate-icons.mjs --android  # also Android res + manifest + Firebase
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const ANDROID = process.argv.includes('--android')
const BG_COLOR = '#0A3FA6'
const DARK_BASE = '#151517'

/** Original logo PNGs (user artwork, kept byte-for-byte in src/assets). */
const SOURCE_TILE = resolve(root, 'src/assets/appicon-512.png')
const SOURCE_MASKABLE = resolve(root, 'src/assets/appicon-512-maskable.png')

/* ---------- web / PWA icons: copy the real PNG files ---------- */

const webIcons = [
  ['src/assets/appicon-32.png', 'public/favicon.png'],
  ['src/assets/appicon-192.png', 'public/appicon-192.png'],
  ['src/assets/appicon-512.png', 'public/appicon-512.png'],
  ['src/assets/appicon-512-maskable.png', 'public/appicon-512-maskable.png'],
  ['src/assets/apple-touch-icon.png', 'public/apple-touch-icon.png'],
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

const patchManifest = () => {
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
  // Deep link used by the system-browser Google sign-in bridge (see
  // worker/src/routes/authBridge.ts): com.imanticresearch.gemo://auth?id_token=…
  if (!xml.includes('android:host="auth"')) {
    xml = xml.replace(
      '</activity>',
      `            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="com.imanticresearch.gemo" android:host="auth" />
            </intent-filter>
        </activity>`
    )
  }
  writeFileSync(manifestPath, xml)
  console.log('patched AndroidManifest.xml (permissions + adjustResize + auth deep link)')
}

/** Launcher name and APK archive name are "Gemo" (never "app-debug"). */
const patchAppName = () => {
  const stringsPath = resolve(root, 'android/app/src/main/res/values/strings.xml')
  if (existsSync(stringsPath)) {
    let xml = readFileSync(stringsPath, 'utf8')
    xml = xml.replace(/(<string name="app_name">)[^<]*(<\/string>)/, '$1Gemo$2')
    xml = xml.replace(/(<string name="title_activity_main">)[^<]*(<\/string>)/, '$1Gemo$2')
    writeFileSync(stringsPath, xml)
    console.log('patched strings.xml (app_name = Gemo)')
  }

  const appBuildGradlePath = resolve(root, 'android/app/build.gradle')
  if (existsSync(appBuildGradlePath)) {
    let gradle = readFileSync(appBuildGradlePath, 'utf8')
    let changed = false

    const pkgPath = resolve(root, 'package.json')
    if (existsSync(pkgPath)) {
      const version = String(JSON.parse(readFileSync(pkgPath, 'utf8')).version || '').trim()
      const parts = version.match(/^(\d+)\.(\d+)\.(\d+)/)
      if (parts) {
        const versionCode =
          Number(parts[1]) * 10000 + Number(parts[2]) * 100 + Number(parts[3])
        if (/versionCode\s*=?\s*\d+/.test(gradle)) {
          gradle = gradle.replace(/versionCode\s*=?\s*\d+/, `versionCode ${versionCode}`)
          changed = true
        }
        if (/versionName\s*=?\s*["'][^"']*["']/.test(gradle)) {
          gradle = gradle.replace(/versionName\s*=?\s*["'][^"']*["']/, `versionName "${version}"`)
          changed = true
        }
        console.log(`patched android/app/build.gradle (versionName = "${version}", versionCode = ${versionCode})`)
      }
    }

    if (!gradle.includes('archivesName = "Gemo"') && !gradle.includes("archivesName = 'Gemo'")) {
      const baseBlock = `\nbase {\n    archivesName = "Gemo"\n}\n`
      gradle = `${gradle.trimEnd()}\n${baseBlock}`
      changed = true
      console.log('patched android/app/build.gradle (archivesName = Gemo)')
    }

    if (changed) {
      writeFileSync(appBuildGradlePath, gradle)
    }
  }
}

/**
 * Firebase / Google Services SDK setup for Android.
 *
 * `google-services.json` lives in the repo root (tracked) and is copied into
 * android/app/ after `npx cap add android` regenerates the native project.
 * The google-services Gradle plugin needs the client package_name to match the
 * app's applicationId, so the package is normalised to applicationId here.
 */
const setupFirebaseAndroid = () => {
  const configPath = resolve(root, 'google-services.json')
  const appBuildGradlePath = resolve(root, 'android/app/build.gradle')
  const rootBuildGradlePath = resolve(root, 'android/build.gradle')
  if (!existsSync(configPath)) {
    console.log('google-services.json not found in repo root — skipping Firebase Android setup')
    return
  }

  let applicationId = 'com.imanticresearch.gemo'
  const appGradle = existsSync(appBuildGradlePath) ? readFileSync(appBuildGradlePath, 'utf8') : ''
  const idMatch = appGradle.match(/applicationId\s+["']([^"']+)["']/)
  if (idMatch) {
    applicationId = idMatch[1]
  }

  const config = JSON.parse(readFileSync(configPath, 'utf8'))
  if (Array.isArray(config.client)) {
    for (const client of config.client) {
      if (client?.client_info?.android_client_info) {
        client.client_info.android_client_info.package_name = applicationId
      }
    }
  }
  const target = resolve(root, 'android/app/google-services.json')
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, `${JSON.stringify(config, null, 2)}\n`)
  console.log(`copied google-services.json (package ${applicationId}) to android/app/`)

  // Root Gradle: google-services plugin classpath.
  if (existsSync(rootBuildGradlePath)) {
    let rootGradle = readFileSync(rootBuildGradlePath, 'utf8')
    if (!rootGradle.includes('com.google.gms:google-services')) {
      rootGradle = rootGradle.replace(
        /(dependencies\s*\{)/,
        "$1\n        classpath 'com.google.gms:google-services:4.5.0'"
      )
      writeFileSync(rootBuildGradlePath, rootGradle)
      console.log('added google-services classpath to android/build.gradle')
    }
  }

  // App Gradle: apply the plugin so Google Services resources are generated.
  if (appGradle && !appGradle.includes("com.google.gms.google-services")) {
    const patched = appGradle.replace(
      /(apply from:\s*['"]capacitor\.build\.gradle['"])/,
      "$1\n\napply plugin: 'com.google.gms.google-services'"
    )
    writeFileSync(appBuildGradlePath, patched)
    console.log('applied com.google.gms.google-services in android/app/build.gradle')
  }
}

/** Resize the original rounded-tile PNG to a square icon. */
const tilePng = async (size) => sharp(SOURCE_TILE).resize(size, size).png().toBuffer()

/** Flatten the tile onto the brand blue for the circular legacy icon. */
const roundIconPng = async (size) => {
  const circle = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}"/></svg>`
  )
  const tile = await tilePng(size)
  return sharp(tile)
    .ensureAlpha()
    .composite([{ input: circle, blend: 'dest-in' }])
    .png()
    .toBuffer()
}

/**
 * Cut the white Gemo blob out of the full-bleed maskable PNG so it can sit on
 * the adaptive icon's blue background. Flood fill starts at the border and
 * only crosses blue background pixels, so the dark-blue eyes stay inside.
 */
const extractBlob = async () => {
  const { data, info } = await sharp(SOURCE_MASKABLE).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const { width, height, channels } = info
  const isBackground = (index) => {
    const r = data[index]
    const g = data[index + 1]
    const b = data[index + 2]
    return r < 130 && b > r + 25 && b > g
  }
  const visited = new Uint8Array(width * height)
  const queue = []
  const push = (x, y) => {
    const p = y * width + x
    if (visited[p]) return
    if (!isBackground(p * channels)) return
    visited[p] = 1
    queue.push(p)
  }
  for (let x = 0; x < width; x += 1) {
    push(x, 0)
    push(x, height - 1)
  }
  for (let y = 0; y < height; y += 1) {
    push(0, y)
    push(width - 1, y)
  }
  for (let head = 0; head < queue.length; head += 1) {
    const p = queue[head]
    const x = p % width
    const y = (p - x) / width
    if (x > 0) push(x - 1, y)
    if (x < width - 1) push(x + 1, y)
    if (y > 0) push(x, y - 1)
    if (y < height - 1) push(x, y + 1)
  }
  for (let p = 0; p < visited.length; p += 1) {
    if (visited[p]) {
      data[p * channels + 3] = 0
    }
  }
  return sharp(data, { raw: { width, height, channels } }).png().toBuffer()
}

/** Adaptive foreground: the extracted blob centred in the 108dp safe zone. */
const foregroundPng = async (size) => {
  const blob = await extractBlob()
  const inner = Math.round(size * 0.66)
  const resized = await sharp(blob)
    .resize(inner, inner, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer()
  const offset = Math.round((size - inner) / 2)
  return sharp({
    create: { width: size, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite([{ input: resized, left: offset, top: offset }])
    .png()
    .toBuffer()
}

/** Dark launch splash: quiet app background with the rounded logo tile centred. */
const splashPng = async (width, height) => {
  const tile = Math.round(Math.min(width, height) * 0.27)
  const resized = await tilePng(tile)
  return sharp({
    create: { width, height, channels: 3, background: DARK_BASE },
  })
    .composite([{ input: resized, left: Math.round((width - tile) / 2), top: Math.round((height - tile) / 2) }])
    .png({ compressionLevel: 9 })
    .toBuffer()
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
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, 'ic_launcher.png'), await tilePng(legacy))
    writeFileSync(join(dir, 'ic_launcher_round.png'), await roundIconPng(legacy))
    writeFileSync(join(dir, 'ic_launcher_foreground.png'), await foregroundPng(foreground))
  }

  // Adaptive icon background colour (the extracted blob foreground sits on top).
  mkdirSync(join(resRoot, 'values'), { recursive: true })
  writeFileSync(
    join(resRoot, 'values/ic_launcher_background.xml'),
    `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${BG_COLOR}</color>\n</resources>\n`
  )

  // Splash screens: dark background with the real logo PNG in the centre.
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
    writeFileSync(splashPath, await splashPng(meta.width, meta.height))
  }

  setupFirebaseAndroid()
  patchManifest()
  patchAppName()
  console.log('generated Android icons, adaptive foreground and splash screens from the PNG logo')
}

const main = async () => {
  for (const [from, to] of webIcons) {
    const target = resolve(root, to)
    mkdirSync(dirname(target), { recursive: true })
    copyFileSync(resolve(root, from), target)
  }
  console.log(`copied ${webIcons.length} web icons from the PNG logo`)
  if (ANDROID) {
    await generateAndroid()
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : String(error))
    process.exit(1)
  })
}
