import clsx from 'clsx'
import type { CSSProperties, ReactNode } from 'react'
import styles from './FileArt.module.css'

export type FileFormat =
  | 'doc'
  | 'pdf'
  | 'md'
  | 'mdx'
  | 'csv'
  | 'xls'
  | 'xlsx'
  | 'txt'
  | 'ppt'
  | 'pptx'
  | 'zip'
  | 'rar'
  | 'tar'
  | 'gz'
  | 'code'
  | 'html'
  | 'js'
  | 'jsx'
  | 'tsx'
  | 'css'
  | 'json'
  | 'img'
  | 'png'
  | 'jpg'
  | 'jpeg'
  | 'video'
  | 'other'

const FORMAT_BY_EXT: Record<string, FileFormat> = {
  DOC: 'doc',
  DOCX: 'doc',
  RTF: 'doc',
  ODT: 'doc',
  PAGES: 'doc',
  PDF: 'pdf',
  MD: 'md',
  MARKDOWN: 'md',
  MDX: 'mdx',
  CSV: 'csv',
  XLS: 'xls',
  XLSX: 'xlsx',
  XLSM: 'xlsx',
  TXT: 'txt',
  TEXT: 'txt',
  LOG: 'txt',
  PPT: 'ppt',
  PPTX: 'pptx',
  KEY: 'pptx',
  ZIP: 'zip',
  RAR: 'rar',
  '7Z': 'rar',
  TAR: 'tar',
  GZ: 'gz',
  TGZ: 'gz',
  GZIP: 'gz',
  HTML: 'html',
  HTM: 'html',
  JS: 'js',
  MJS: 'js',
  CJS: 'js',
  JSX: 'jsx',
  TSX: 'tsx',
  TS: 'code',
  CSS: 'css',
  SCSS: 'css',
  SASS: 'css',
  LESS: 'css',
  JSON: 'json',
  JSONC: 'json',
  IMG: 'img',
  GIF: 'img',
  WEBP: 'img',
  BMP: 'img',
  SVG: 'img',
  HEIC: 'img',
  AVIF: 'img',
  TIF: 'img',
  TIFF: 'img',
  PNG: 'png',
  JPG: 'jpg',
  JPEG: 'jpeg',
  MP4: 'video',
  MOV: 'video',
  WEBM: 'video',
  MKV: 'video',
  AVI: 'video',
  M4V: 'video',
  MPEG: 'video',
  MPG: 'video',
  PY: 'code',
  RB: 'code',
  GO: 'code',
  RS: 'code',
  JAVA: 'code',
  C: 'code',
  H: 'code',
  CPP: 'code',
  CS: 'code',
  PHP: 'code',
  SH: 'code',
  SQL: 'code',
  XML: 'code',
  YAML: 'code',
  YML: 'code',
  TOML: 'code',
  INI: 'code',
  VUE: 'code',
  SVELTE: 'code',
}

/** Colored type badge shared by the composer and chat attachment cards. */
export const FILE_BADGE_COLORS: Record<FileFormat, string> = {
  doc: '#2563eb',
  pdf: '#ef4444',
  md: '#525252',
  mdx: '#525252',
  csv: '#0f766e',
  xls: '#059669',
  xlsx: '#059669',
  txt: '#6b7280',
  ppt: '#f97316',
  pptx: '#f97316',
  zip: '#a855f7',
  rar: '#9333ea',
  tar: '#ca8a04',
  gz: '#a16207',
  code: '#ea580c',
  html: '#ea580c',
  js: '#ca8a04',
  jsx: '#2563eb',
  tsx: '#2563eb',
  css: '#2563eb',
  json: '#b45309',
  img: '#ec4899',
  png: '#525252',
  jpg: '#15803d',
  jpeg: '#15803d',
  video: '#15803d',
  other: '#3b82f6',
}

export function fileFormatOf(ext: string): FileFormat {
  const key = ext.trim().replace(/^\./, '').toUpperCase()
  return FORMAT_BY_EXT[key] ?? 'other'
}

export function fileBadgeOf(ext: string, format: FileFormat): string {
  const clean = ext.trim().replace(/^\./, '').toUpperCase()
  if (clean) return clean
  return format === 'other' ? 'FILE' : format.toUpperCase()
}

const Bar = ({
  w,
  strong,
  tone,
}: {
  w: string
  strong?: boolean
  tone?: 'sky' | 'emerald' | 'orange'
}) => (
  <span
    className={clsx(
      styles.bar,
      strong && styles.barStrong,
      tone === 'sky' && styles.barSky,
      tone === 'emerald' && styles.barEmerald,
      tone === 'orange' && styles.barOrange
    )}
    style={{ width: w }}
  />
)

const Lines = ({ widths, strongFirst }: { widths: string[]; strongFirst?: boolean }) => (
  <span className={styles.lines}>
    {widths.map((w, index) => (
      <Bar key={index} w={w} strong={strongFirst && index === 0} />
    ))}
  </span>
)

const MarkdownArt = () => (
  <span className={styles.groups}>
    <span className={styles.headRow}>
      <span className={styles.glyph}>#</span>
      <Bar w="52%" strong />
    </span>
    <span className={styles.groups}>
      <Bar w="42%" />
      <Bar w="62%" />
    </span>
    <span className={styles.groups}>
      <Bar w="72%" />
      <Bar w="36%" />
      <Bar w="48%" />
    </span>
  </span>
)

const TableArt = ({ rounded }: { rounded?: boolean }) => (
  <span className={clsx(styles.tableGrid, rounded && styles.tableRounded)}>
    {Array.from({ length: 12 }, (_, index) => (
      <span key={index} className={clsx(styles.cell, index < 3 && styles.cellStrong)} />
    ))}
  </span>
)

const CsvArt = () => (
  <span className={styles.csvWrap}>
    <span className={styles.csvRow}>
      <Bar w="22%" strong />
      <Bar w="22%" strong />
      <Bar w="22%" strong />
    </span>
    <span className={styles.csvRow}>
      <Bar w="26%" />
      <Bar w="18%" />
      <Bar w="26%" />
    </span>
    <span className={styles.csvRow}>
      <Bar w="18%" />
      <Bar w="28%" />
      <Bar w="18%" />
    </span>
    <span className={styles.csvRow}>
      <Bar w="24%" />
      <Bar w="20%" />
    </span>
  </span>
)

const ArchiveArt = () => (
  <span className={styles.zipper}>
    {Array.from({ length: 16 }, (_, index) => (
      <span key={index} className={clsx(styles.zipCell, index % 2 === 0 && styles.zipCellStrong)} />
    ))}
  </span>
)

const SlideArt = () => (
  <span className={styles.groups}>
    <span className={styles.slideBox}>
      <span className={styles.slideAccent} />
      <Bar w="64%" />
    </span>
    <Bar w="72%" />
    <Bar w="48%" />
  </span>
)

const PictureArt = () => (
  <span className={styles.mediaBox}>
    <svg className={styles.mediaSvg} viewBox="0 0 34 22" fill="none" aria-hidden>
      <rect x="0.5" y="0.5" width="33" height="21" rx="3.5" stroke="currentColor" strokeOpacity="0.16" />
      <circle cx="9.5" cy="7.5" r="2.6" fill="#f59e0b" />
      <path d="M4.5 18.5l7.2-7.6 5 4.7 3.4-3.2 7.2 6.1h-22.8z" fill="#f59e0b" fillOpacity="0.72" />
    </svg>
  </span>
)

const VideoArt = () => (
  <span className={styles.mediaBox}>
    <svg className={styles.mediaSvg} viewBox="0 0 34 22" fill="none" aria-hidden>
      <rect x="0.5" y="0.5" width="33" height="21" rx="3.5" stroke="currentColor" strokeOpacity="0.16" />
      <path d="M13.5 7.2v7.6l6.6-3.8-6.6-3.8z" fill="#22c55e" fillOpacity="0.85" />
    </svg>
  </span>
)

const CodeArt = () => (
  <span className={styles.groups}>
    <span className={styles.codeRow}>
      <span className={styles.glyph}>&lt;</span>
      <Bar w="46%" tone="emerald" />
      <span className={styles.glyph}>&gt;</span>
    </span>
    <span className={clsx(styles.codeRow, styles.indent)}>
      <span className={styles.glyph}>&lt;</span>
      <Bar w="40%" tone="sky" />
      <span className={styles.glyph}>&gt;</span>
    </span>
    <span className={clsx(styles.codeRow, styles.indent)}>
      <span className={styles.glyph}>&lt;/</span>
      <Bar w="34%" tone="sky" />
      <span className={styles.glyph}>&gt;</span>
    </span>
    <span className={styles.codeRow}>
      <span className={styles.glyph}>&lt;</span>
      <Bar w="22%" tone="emerald" />
      <span className={styles.glyph}>/&gt;</span>
    </span>
  </span>
)

const CssArt = () => (
  <span className={styles.groups}>
    <span className={styles.glyph}>&#123;</span>
    <span className={clsx(styles.codeRow, styles.indent)}>
      <Bar w="36%" tone="sky" />
      <Bar w="44%" tone="sky" />
    </span>
    <span className={clsx(styles.codeRow, styles.indent)}>
      <Bar w="50%" tone="sky" />
      <Bar w="24%" tone="sky" />
    </span>
    <span className={clsx(styles.codeRow, styles.indent)}>
      <Bar w="38%" tone="sky" />
      <Bar w="42%" tone="sky" />
    </span>
    <span className={styles.glyph}>&#125;</span>
  </span>
)

const JsonArt = () => (
  <span className={styles.groups}>
    <span className={styles.glyph}>&#123;</span>
    <span className={clsx(styles.codeRow, styles.indent)}>
      <Bar w="36%" strong />
      <Bar w="44%" />
    </span>
    <span className={clsx(styles.codeRow, styles.indent)}>
      <Bar w="48%" />
      <Bar w="24%" />
    </span>
    <span className={clsx(styles.codeRow, styles.indent)}>
      <Bar w="34%" />
      <Bar w="42%" />
    </span>
    <span className={clsx(styles.codeRow, styles.indent)}>
      <Bar w="36%" />
    </span>
    <span className={styles.glyph}>&#125;</span>
  </span>
)

const artFor = (format: FileFormat): ReactNode => {
  switch (format) {
    case 'md':
    case 'mdx':
      return <MarkdownArt />
    case 'xls':
    case 'xlsx':
      return <TableArt />
    case 'csv':
      return <CsvArt />
    case 'zip':
    case 'rar':
    case 'tar':
    case 'gz':
      return <ArchiveArt />
    case 'ppt':
    case 'pptx':
      return <SlideArt />
    case 'img':
    case 'png':
    case 'jpg':
    case 'jpeg':
      return <PictureArt />
    case 'video':
      return <VideoArt />
    case 'html':
    case 'js':
    case 'jsx':
    case 'tsx':
    case 'code':
      return <CodeArt />
    case 'css':
      return <CssArt />
    case 'json':
      return <JsonArt />
    case 'doc':
    case 'txt':
    case 'pdf':
    case 'other':
    default:
      return <Lines widths={['74%', '52%', '86%', '64%', '44%']} strongFirst />
  }
}

/**
 * Reference-grade document preview sheet: a crisp mini page with a format-specific
 * placeholder illustration and a colored extension badge. Purely decorative.
 */
export function FileArt({
  format,
  ext,
  className,
}: {
  format: FileFormat
  ext?: string
  className?: string
}) {
  return (
    <span
      className={clsx(styles.root, className)}
      style={{ '--file-badge': FILE_BADGE_COLORS[format] } as CSSProperties}
      aria-hidden
    >
      <span className={styles.sheet}>{artFor(format)}</span>
      <span className={styles.badge}>{fileBadgeOf(ext ?? '', format)}</span>
    </span>
  )
}

export default FileArt
