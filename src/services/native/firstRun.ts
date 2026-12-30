/**
 * First-run markers.
 *
 * The launch intro and the device-permission ask are for a NEW user only:
 * after the first visit they are never shown again, so every later launch
 * opens directly on the app.
 */
const INTRO_KEY = 'gemo:first-run-intro:v1'
const PERMISSIONS_KEY = 'gemo:first-run-permissions:v1'

const readFlag = (key: string): boolean => {
  try {
    return localStorage.getItem(key) === '1'
  } catch {
    // No storage access: behave as already seen so the intro can never loop.
    return true
  }
}

const writeFlag = (key: string): void => {
  try {
    localStorage.setItem(key, '1')
  } catch {
  }
}

export const shouldShowFirstRunIntro = (): boolean => !readFlag(INTRO_KEY)
export const markFirstRunIntroSeen = (): void => writeFlag(INTRO_KEY)

export const shouldShowFirstRunPermissions = (): boolean => !readFlag(PERMISSIONS_KEY)
export const markFirstRunPermissionsSeen = (): void => writeFlag(PERMISSIONS_KEY)
