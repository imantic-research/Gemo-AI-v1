import { LocalNotifications } from '@capacitor/local-notifications'
import { isNativeApp } from './permissions.js'

let sequence = 0

/** Show an Android system notification (only when the permission is granted). */
export const sendNativeNotification = async (
  title: string,
  body: string,
  tag?: string
): Promise<boolean> => {
  if (!isNativeApp()) {
    return false
  }
  try {
    const permission = await LocalNotifications.checkPermissions()
    if (permission.display !== 'granted') {
      return false
    }
    sequence = (sequence + 1) % 1000
    const id = (Math.floor(Date.now() / 1000) % 2_000_000 + sequence) | 0
    await LocalNotifications.schedule({
      notifications: [
        {
          id,
          title,
          body,
          schedule: { at: new Date(Date.now() + 120) },
          ...(tag ? { extra: { tag } } : {}),
        },
      ],
    })
    return true
  } catch {
    return false
  }
}
