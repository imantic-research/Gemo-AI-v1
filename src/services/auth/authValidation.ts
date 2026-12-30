import type { TranslationKey } from '../../i18n/index.js'
import { isValidEmailFormat } from './authErrors.js'

export type AuthFormMode = 'signin' | 'signup' | 'reset'

export type AuthValidationResult = {
  ok: boolean
  emailError: TranslationKey | null
  passwordError: TranslationKey | null
  formError: TranslationKey | null
}

export const MIN_PASSWORD_LENGTH = 6

/**
 * Pure validation for Gemo sign-in, sign-up, and password reset forms.
 * Keeps field-level validation consistent across UI and auth store actions.
 */
export const validateAuthForm = (
  mode: AuthFormMode,
  rawEmail: string,
  rawPassword: string
): AuthValidationResult => {
  const email = rawEmail.trim()
  const password = rawPassword

  if (!email) {
    return {
      ok: false,
      emailError: 'authErrInvalidEmail',
      passwordError: null,
      formError: 'authErrInvalidEmail',
    }
  }

  if (!isValidEmailFormat(email)) {
    return {
      ok: false,
      emailError: 'authErrInvalidEmail',
      passwordError: null,
      formError: 'authErrInvalidEmail',
    }
  }

  if (mode === 'reset') {
    return { ok: true, emailError: null, passwordError: null, formError: null }
  }

  if (password.length < MIN_PASSWORD_LENGTH) {
    return {
      ok: false,
      emailError: null,
      passwordError: 'authErrWeakPassword',
      formError: mode === 'signup' ? 'authErrWeakPassword' : 'authEmailFormInvalid',
    }
  }

  return { ok: true, emailError: null, passwordError: null, formError: null }
}

/**
 * Returns the current hostname when safe, used to give actionable guidance on
 * Firebase unauthorized-domain failures without leaking secrets.
 */
export const formatUnauthorizedDomainHint = (hostname?: string): string => {
  const clean = (hostname ?? '').trim()
  return clean ? clean : 'this domain'
}

/**
 * Pure check for whether a query string requests skipping first-run onboarding.
 */
export const shouldSkipOnboardingFromSearch = (search: string): boolean => {
  if (!search) return false
  try {
    const params = new URLSearchParams(search)
    return params.get('autostart') === '1'
  } catch {
    return false
  }
}

/**
 * Pure 2026 device breakpoint classifier aligned with Material 3 / Apple HIG /
 * Foldable & Tablet window-size classes.
 */
export type DeviceClass = 'compact' | 'phone' | 'foldable' | 'tablet' | 'desktop' | 'wide'

export const classifyDeviceWidth = (width: number): DeviceClass => {
  if (width < 360) return 'compact'
  if (width < 600) return 'phone'
  if (width < 840) return 'foldable'
  if (width < 1200) return 'tablet'
  if (width < 1440) return 'desktop'
  return 'wide'
}
