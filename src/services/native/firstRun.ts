import { shouldSkipOnboardingFromSearch } from '../auth/authValidation.js'

/**
 * First-run markers.
 *
 * Onboarding and the launch intro are for a NEW user only: after the first
 * visit they are never shown again, so every later launch opens directly on
 * the app. Device permissions are never part of first run — they are asked
 * only when the user taps the feature that needs them.
 */
const ONBOARDING_KEY = 'gemo:onboarding:v1'
const INTRO_KEY = 'gemo:first-run-intro:v1'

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

/** Onboarding is new: users who already passed the old launch intro skip it. */
export const shouldShowOnboarding = (): boolean => {
  if (typeof window !== 'undefined' && shouldSkipOnboardingFromSearch(window.location.search)) {
    return false
  }
  return !readFlag(ONBOARDING_KEY) && !readFlag(INTRO_KEY)
}
export const markOnboardingSeen = (): void => {
  writeFlag(ONBOARDING_KEY)
  writeFlag(INTRO_KEY)
}

export const shouldShowFirstRunIntro = (): boolean => !readFlag(INTRO_KEY)
export const markFirstRunIntroSeen = (): void => {
  writeFlag(INTRO_KEY)
}

