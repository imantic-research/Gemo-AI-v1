import clsx from 'clsx'
import type { KeyboardEvent } from 'react'
import { useTranslate } from '../../i18n/index.js'
import { formatSize, getExtension } from '../../services/attachments.js'
import { IconCloseFill14, IconEyeOutline16, IconRefreshOutline16 } from '../base/icons.js'
import { FileArt, fileFormatOf } from './FileArt.js'
import styles from './FileCard.module.css'

export const FileCard = ({
  name,
  size,
  status = 'done',
  local = false,
  compact = false,
  error,
  onRetry,
  onRemove,
  onOpen,
  onPreview,
}: {
  name: string
  size: number
  status?: 'uploading' | 'done' | 'error'
  /** File stays on this device (local preview only — not uploaded). */
  local?: boolean
  /** Tighter geometry for the composer attachment strip. */
  compact?: boolean
  error?: string
  onRetry?: () => void
  onRemove?: () => void
  onOpen?: () => void
  onPreview?: () => void
}) => {
  const t = useTranslate()
  const ext = getExtension(name)
  const format = fileFormatOf(ext)
  let description = [ext, formatSize(size)].filter(Boolean).join(' ')
  if (status === 'uploading') {
    description = t('uploadFileStatusUploading')
  } else if (status === 'error') {
    description = error ?? t('uploadFileStatusFailed')
  } else if (local) {
    description = t('uploadFileStatusLocal')
  }
  const onClick = status === 'error' ? onRetry : status === 'done' ? onOpen : undefined
  const onKeyDown = onClick
    ? (event: KeyboardEvent<HTMLDivElement>) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onClick()
        }
      }
    : undefined
  const title =
    status === 'error'
      ? onRetry
        ? t('uploadRetry', { message: description })
        : description
      : name

  return (
    <div
      className={clsx(
        styles.card,
        compact && styles.compact,
        onRemove && styles.editable,
        status === 'error' && (onRemove || onRetry) && styles.failed,
        onClick && styles.clickable
      )}
      title={title}
      onClick={onClick}
      onKeyDown={onKeyDown}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
    >
      <span className={clsx(styles.thumb, compact && 'file-art-compact')}>
        <FileArt format={format} ext={ext} />
        {status === 'uploading' ? (
          <span className={styles.thumbOverlay}>
            <span className={styles.spinner} />
          </span>
        ) : null}
        {status === 'error' && onRetry ? (
          <span className={clsx(styles.thumbOverlay, styles.thumbRetry)}>
            <IconRefreshOutline16 />
          </span>
        ) : null}
      </span>
      <span className={styles.content}>
        <span className={styles.caption}>{name}</span>
        <span className={styles.subCaption}>{description}</span>
      </span>
      <span className={styles.actions}>
        {onPreview && status !== 'uploading' ? (
          <button
            type="button"
            className={styles.preview}
            aria-label={t('filePreviewOpen')}
            title={t('filePreviewOpen')}
            onClick={(event) => {
              event.stopPropagation()
              onPreview()
            }}
          >
            <IconEyeOutline16 />
          </button>
        ) : null}
        {onRemove ? (
          <button
            type="button"
            className={clsx(styles.remove, status === 'error' && !onRetry && styles.invalidRemove)}
            aria-label={t('delete')}
            title={t('delete')}
            onClick={(event) => {
              event.stopPropagation()
              onRemove()
            }}
          >
            <IconCloseFill14 />
          </button>
        ) : null}
      </span>
    </div>
  )
}
