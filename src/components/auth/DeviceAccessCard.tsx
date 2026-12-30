import { useState } from 'react'
import { Bell, Camera, Check, Mic } from 'lucide-react'
import { useTranslate } from '../../i18n/index.js'
import { Modal } from '../base/Modal.js'
import { Button } from '../base/Button.js'
import { setBrowserNotifications } from '../../services/settings.js'
import {
  requestDevicePermission,
  useDevicePermissions,
  type DevicePermissionKind,
} from '../../services/native/permissions.js'
import { markFirstRunPermissionsSeen } from '../../services/native/firstRun.js'
import styles from './DeviceAccessCard.module.css'

/**
 * One-time device access card for a new Android install: asks for microphone,
 * camera and notifications with plain explanations, then never shows again.
 */
export const DeviceAccessCard = ({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) => {
  const t = useTranslate()
  const status = useDevicePermissions((state) => state.status)
  const [busy, setBusy] = useState<DevicePermissionKind | null>(null)

  if (!open) {
    return null
  }

  const rows: {
    kind: DevicePermissionKind
    icon: React.ReactNode
    title: string
    description: string
  }[] = [
    {
      kind: 'microphone',
      icon: <Mic size={18} strokeWidth={1.8} />,
      title: t('permissionsMicTitle'),
      description: t('permissionsMicDesc'),
    },
    {
      kind: 'camera',
      icon: <Camera size={18} strokeWidth={1.8} />,
      title: t('permissionsCameraTitle'),
      description: t('permissionsCameraDesc'),
    },
    {
      kind: 'notifications',
      icon: <Bell size={18} strokeWidth={1.8} />,
      title: t('permissionsNotificationsTitle'),
      description: t('permissionsNotificationsDesc'),
    },
  ]

  const finish = () => {
    markFirstRunPermissionsSeen()
    onClose()
  }

  const allow = async (kind: DevicePermissionKind) => {
    if (busy) {
      return
    }
    setBusy(kind)
    try {
      const result = await requestDevicePermission(kind)
      if (kind === 'notifications' && result === 'granted') {
        setBrowserNotifications(true)
      }
    } finally {
      setBusy(null)
    }
  }

  return (
    <Modal
      className={styles.dialog}
      overlayClassName={styles.overlay}
      title={t('permissionsTitle')}
      headerClassName={styles.header}
      mainClassName={styles.body}
      closable
      onClose={finish}
    >
      <p className={styles.intro}>{t('permissionsIntro')}</p>
      <div className={styles.rows}>
        {rows.map((row) => {
          const value = status[row.kind]
          const granted = value === 'granted'
          return (
            <div key={row.kind} className={styles.row}>
              <span className={styles.icon} aria-hidden>{row.icon}</span>
              <div className={styles.text}>
                <div className={styles.rowTitle}>{row.title}</div>
                <div className={styles.rowDesc}>{row.description}</div>
              </div>
              {granted ? (
                <span className={styles.granted}>
                  <Check size={14} strokeWidth={2.2} aria-hidden />
                  {t('permissionsGranted')}
                </span>
              ) : (
                <Button
                  variant="outlined"
                  size="m"
                  disabled={busy !== null}
                  className={styles.allow}
                  onClick={() => void allow(row.kind)}
                >
                  {busy === row.kind ? t('authWorking') : t('permissionsAllow')}
                </Button>
              )}
            </div>
          )
        })}
      </div>
      <div className={styles.footer}>
        <Button variant="primary" size="l" block onClick={finish}>
          {t('permissionsDone')}
        </Button>
      </div>
    </Modal>
  )
}
