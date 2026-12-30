import { create } from 'zustand'
import type { TranslationKey } from '../../i18n/index.js'
import { replacePath } from '../../services/nav.js'

type AuthMode = 'signin' | 'signup'

type SignInDialogState = {
  open: boolean
  mode: AuthMode
  name: string
  email: string
  password: string
  busy: boolean
  formError: TranslationKey | null
  openSignIn: (mode?: AuthMode) => void
  close: () => void
  setMode: (mode: AuthMode) => void
  setName: (name: string) => void
  setEmail: (email: string) => void
  setPassword: (password: string) => void
  setBusy: (busy: boolean) => void
  setFormError: (error: TranslationKey | null) => void
}

const authPath = (mode: AuthMode): string => (mode === 'signup' ? '/signup' : '/signin')

const onAuthPath = (): boolean => {
  if (typeof location === 'undefined') {
    return false
  }
  return location.pathname === '/signin' || location.pathname === '/signup'
}

/** Where to return after closing the full-page sign-in screen. */
let returnPath = '/'

export const useSignInDialog = create<SignInDialogState>((set) => ({
  open: false,
  mode: 'signin',
  name: '',
  email: '',
  password: '',
  busy: false,
  formError: null,
  openSignIn: (mode = 'signin') => {
    if (typeof location !== 'undefined' && !onAuthPath()) {
      returnPath = `${location.pathname}${location.search}` || '/'
    }
    set({ open: true, mode, formError: null, busy: false, password: '' })
    if (typeof location !== 'undefined' && location.pathname !== authPath(mode)) {
      replacePath(authPath(mode))
    }
  },
  close: () => {
    set({ open: false, formError: null })
    if (onAuthPath()) {
      replacePath(returnPath || '/')
    }
  },
  setMode: (mode) => {
    set({ mode, formError: null })
    if (onAuthPath()) {
      replacePath(authPath(mode))
    }
  },
  setName: (name) => set({ name }),
  setEmail: (email) => set({ email }),
  setPassword: (password) => set({ password }),
  setBusy: (busy) => set({ busy }),
  setFormError: (formError) => set({ formError }),
}))

export const openSignIn = (mode?: AuthMode) =>
  useSignInDialog.getState().openSignIn(mode)

/** Kept for callers that need the current mode without subscribing. */
export const currentAuthMode = (): AuthMode => useSignInDialog.getState().mode

/**
 * v0.7.0 (P1.10) — «Sign in and retry»: فعل يُنفَّذ مرة واحدة بعد نجاح الدخول
 * (إعادة إرسال الرسالة المعلّقة). openSignInWithFollowUp يسجّله، ويستهلكه
 * consumeAfterAuth بعد أن يصبح المستخدم داخل الحساب فعلاً.
 */
let afterAuthAction: (() => void) | null = null

export const openSignInWithFollowUp = (action: () => void, mode: AuthMode = 'signin') => {
  afterAuthAction = action
  useSignInDialog.getState().openSignIn(mode)
}

/** يستهلك الفعل المعلّق إن كان المستخدم داخلاً — يُستدعى عند تغيّر حالة الحساب. */
export const consumeAfterAuth = (signedIn: boolean) => {
  if (!signedIn) {
    return
  }
  const action = afterAuthAction
  afterAuthAction = null
  if (action) {
    action()
  }
}

/** للإلغاء الصريح (إغلاق نافذة الدخول دون دخول يبقي الفعل مسجلاً للمحاولة القادمة). */
export const clearAfterAuth = () => {
  afterAuthAction = null
}
