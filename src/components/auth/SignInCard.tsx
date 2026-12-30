import { useEffect, useState } from 'react'
import clsx from 'clsx'
import { ArrowLeft } from 'lucide-react'
import { useTranslate, type TranslationKey } from '../../i18n/index.js'
import { useSettings } from '../../services/settings.js'
import { useAuth, signInWithGoogle, signInWithApple, signInWithEmail } from '../../services/auth/store.js'
import { probeEnabledProviders, type EnabledProviders } from '../../services/auth/firebase.js'
import { useSignInDialog } from './signInDialogState.js'
import { usePageNav } from '../../services/nav.js'
import { Button } from '../base/Button.js'
import { GoogleMark, AppleMark } from './providerMarks.js'
import styles from './SignInCard.module.css'

/* v-next — علامة Gemo الجديدة (سكوائر بملامح السحابة من مرجع المستخدم).
 * الإسناد بلون الرسم نفسه: الداكن يبرز على الفاتح والفاتح يبرز على الداكن. */
const MARK_LIGHT_THEME = new URL('../../assets/brand/mark-dark.png', import.meta.url).href
const MARK_DARK_THEME = new URL('../../assets/brand/mark-light.png', import.meta.url).href
const SIGNIN_ART = new URL('../../assets/brand/brand-art.webp', import.meta.url).href
const APP_ICON = new URL('../../assets/appicon-512.png', import.meta.url).href

/**
 * Full-page sign-in / sign-up screen. It is a real page (/signin, /signup),
 * not a modal: fixed to the viewport, with a back button, on every size.
 * On phones it fills the screen like Claude / ChatGPT; on desktop the form
 * sits beside the brand art.
 */
export const SignInCard = () => {
  const t = useTranslate()
  const theme = useSettings((state) => state.themePreference)
  const open = useSignInDialog((state) => state.open)
  const mode = useSignInDialog((state) => state.mode)
  const name = useSignInDialog((state) => state.name)
  const email = useSignInDialog((state) => state.email)
  const password = useSignInDialog((state) => state.password)
  const busy = useSignInDialog((state) => state.busy)
  const formError = useSignInDialog((state) => state.formError)
  const dialog = useSignInDialog.getState()
  const authStatus = useAuth((state) => state.status)
  const page = usePageNav((state) => state.page)
  const authMode = usePageNav((state) => state.authMode)
  const [providers, setProviders] = useState<EnabledProviders | null>(null)

  // Only offer social buttons that Firebase actually has enabled.
  useEffect(() => {
    if (!open) return
    let alive = true
    void probeEnabledProviders().then((result) => {
      if (alive) setProviders(result)
    })
    return () => {
      alive = false
    }
  }, [open])

  // URL <-> state: /signin and /signup open the page (also on refresh or back);
  // leaving the route (browser Back) closes it without another navigation.
  useEffect(() => {
    if (page === 'signin') {
      if (!useSignInDialog.getState().open) {
        dialog.openSignIn(authMode ?? 'signin')
      } else if (authMode && useSignInDialog.getState().mode !== authMode) {
        useSignInDialog.setState({ mode: authMode })
      }
    } else if (useSignInDialog.getState().open) {
      useSignInDialog.setState({ open: false, formError: null })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, authMode])

  // A signed-in user never stays on the sign-in page.
  useEffect(() => {
    if (authStatus === 'signedIn' && useSignInDialog.getState().open) {
      dialog.close()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authStatus])

  if (!open || authStatus === 'signedIn') return null

  const errorText = formError ? t(formError as TranslationKey) : null

  return (
    <div
      className={clsx(styles.page, theme === 'light' && styles.light)}
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'signup' ? t('authSignupTitle') : t('authSigninTitle')}
    >
      <header className={styles.topBar}>
        <button type="button" className={styles.backButton} onClick={() => dialog.close()}>
          <ArrowLeft size={18} strokeWidth={2} aria-hidden />
          <span>{t('authBack')}</span>
        </button>
      </header>

      <div className={styles.layout}>
        <section className={styles.panel}>
          <div className={styles.stage}>
            <div className={styles.hero}>
              <img className={styles.appIcon} src={APP_ICON} alt="" draggable={false} />
              <div className={styles.title}>
                {mode === 'signup' ? t('authSignupTitle') : t('authSigninTitle')}
              </div>
              <p className={styles.subtitle}>{t('authSubtitle')}</p>
            </div>

            {providers?.google === false && providers.apple !== true ? null : (
              <div className={styles.providers}>
                {providers?.google !== false ? (
                  <button
                    type="button"
                    className={styles.providerButton}
                    disabled={busy}
                    onClick={() => void signInWithGoogle()}
                  >
                    <GoogleMark />
                    <span>{mode === 'signup' ? t('authContinueGoogleSignup') : t('authContinueGoogle')}</span>
                  </button>
                ) : null}
                {providers?.apple === true ? (
                  <button
                    type="button"
                    className={styles.providerButton}
                    disabled={busy}
                    onClick={() => void signInWithApple()}
                  >
                    <AppleMark />
                    <span>{mode === 'signup' ? t('authContinueAppleSignup') : t('authContinueApple')}</span>
                  </button>
                ) : null}
              </div>
            )}

            {providers?.google === false && providers.apple !== true ? null : (
              <div className={styles.divider} role="separator">
                <span>{t('authOrEmail')}</span>
              </div>
            )}

            <form
              className={styles.form}
              onSubmit={(event) => {
                event.preventDefault()
                void signInWithEmail()
              }}
            >
              {mode === 'signup' ? (
                <label className={styles.field}>
                  <span className={styles.fieldLabel}>{t('authFieldName')}</span>
                  <input
                    className={styles.input}
                    type="text"
                    name="name"
                    autoComplete="name"
                    autoCapitalize="words"
                    enterKeyHint="next"
                    placeholder={t('authFieldNamePlaceholder')}
                    value={name}
                    onChange={(event) => dialog.setName(event.target.value)}
                  />
                </label>
              ) : null}
              <label className={styles.field}>
                <span className={styles.fieldLabel}>{t('authFieldEmail')}</span>
                <input
                  className={styles.input}
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint="next"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(event) => dialog.setEmail(event.target.value)}
                />
              </label>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>{t('authFieldPassword')}</span>
                <input
                  className={styles.input}
                  type="password"
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  enterKeyHint="done"
                  placeholder={mode === 'signup' ? t('authPasswordSignupHint') : '••••••••'}
                  value={password}
                  onChange={(event) => dialog.setPassword(event.target.value)}
                />
              </label>
              {errorText ? (
                <div className={styles.formError} role="alert">{errorText}</div>
              ) : null}
              <Button type="submit" variant="primary" size="l" block disabled={busy} className={styles.submit}>
                {busy
                  ? t('authWorking')
                  : mode === 'signup'
                    ? t('authCreateAccountEmail')
                    : t('authSignInEmail')}
              </Button>
            </form>

            <div className={styles.switchMode}>
              {mode === 'signup' ? (
                <>
                  <span>{t('authHaveAccount')}</span>
                  <button type="button" className={styles.switchLink} onClick={() => dialog.setMode('signin')}>
                    {t('authSigninTitle')}
                  </button>
                </>
              ) : (
                <>
                  <span>{t('authNoAccount')}</span>
                  <button type="button" className={styles.switchLink} onClick={() => dialog.setMode('signup')}>
                    {t('authCreateAccount')}
                  </button>
                </>
              )}
            </div>
          </div>
        </section>

        <aside className={styles.art} aria-hidden>
          <img className={styles.artImage} src={SIGNIN_ART} alt="" draggable={false} />
          <div className={styles.artFade} />
          <span className={styles.artMark}>
            <img className={styles.iconLight} src={MARK_LIGHT_THEME} alt="" draggable={false} />
            <img className={styles.iconDark} src={MARK_DARK_THEME} alt="" draggable={false} />
          </span>
        </aside>
      </div>
    </div>
  )
}
