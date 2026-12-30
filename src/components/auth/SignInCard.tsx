import { useEffect, useState } from 'react'
import clsx from 'clsx'
import { AlertCircle, ArrowLeft, CheckCircle2, Eye, EyeOff } from 'lucide-react'
import { useTranslate, type TranslationKey } from '../../i18n/index.js'
import { useSettings } from '../../services/settings.js'
import { useAuth, signInWithGoogle, signInWithApple, signInWithEmail } from '../../services/auth/store.js'
import { probeEnabledProviders, type EnabledProviders } from '../../services/auth/firebase.js'
import { useSignInDialog } from './signInDialogState.js'
import { usePageNav } from '../../services/nav.js'
import { Button } from '../base/Button.js'
import { GoogleMark, AppleMark } from './providerMarks.js'
import styles from './SignInCard.module.css'

const MARK_LIGHT_THEME = new URL('../../assets/brand/mark-dark.png', import.meta.url).href
const MARK_DARK_THEME = new URL('../../assets/brand/mark-light.png', import.meta.url).href
const SIGNIN_ART = new URL('../../assets/brand/brand-art.webp', import.meta.url).href
const APP_ICON = new URL('../../assets/appicon-512.png', import.meta.url).href

/**
 * Full-page sign-in / sign-up / password-reset screen (/signin, /signup).
 * Quiet editorial layout in the spirit of Claude & ChatGPT, with full inline
 * validation, password visibility toggle, password reset, and clear Firebase
 * error diagnostics.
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
  const formDetail = useSignInDialog((state) => state.formDetail)
  const resetSent = useSignInDialog((state) => state.resetSent)
  const dialog = useSignInDialog.getState()
  const authStatus = useAuth((state) => state.status)
  const page = usePageNav((state) => state.page)
  const authMode = usePageNav((state) => state.authMode)
  const [providers, setProviders] = useState<EnabledProviders | null>(null)
  const [showPassword, setShowPassword] = useState(false)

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

  // URL <-> state sync for /signin and /signup routes.
  useEffect(() => {
    if (page === 'signin') {
      if (!useSignInDialog.getState().open) {
        dialog.openSignIn(authMode ?? 'signin')
      } else if (authMode && useSignInDialog.getState().mode !== authMode) {
        useSignInDialog.setState({ mode: authMode })
      }
    } else if (useSignInDialog.getState().open) {
      useSignInDialog.setState({ open: false, formError: null, formDetail: null, resetSent: false })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, authMode])

  useEffect(() => {
    if (authStatus === 'signedIn' && useSignInDialog.getState().open) {
      dialog.close()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authStatus])

  if (!open || authStatus === 'signedIn') return null

  const errorText = formError ? t(formError as TranslationKey) : null
  const isReset = mode === 'reset'
  const isSignup = mode === 'signup'
  const showOAuth = !isReset && !(providers?.google === false && providers?.apple !== true)

  const titleText = isReset
    ? t('authResetTitle')
    : isSignup
      ? t('authSignupTitle')
      : t('authSigninTitle')

  const subtitleText = isReset ? t('authResetSubtitle') : t('authSubtitle')

  return (
    <div
      className={clsx(styles.page, theme === 'light' && styles.light)}
      role="dialog"
      aria-modal="true"
      aria-labelledby="gemo-auth-title"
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
              <h1 id="gemo-auth-title" className={styles.title}>
                {titleText}
              </h1>
              <p className={styles.subtitle}>{subtitleText}</p>
            </div>

            {showOAuth ? (
              <>
                <div className={styles.providers}>
                  {providers?.google !== false ? (
                    <button
                      type="button"
                      className={styles.providerButton}
                      disabled={busy}
                      onClick={() => void signInWithGoogle()}
                    >
                      <GoogleMark />
                      <span>
                        {isSignup ? t('authContinueGoogleSignup') : t('authContinueGoogle')}
                      </span>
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
                      <span>
                        {isSignup ? t('authContinueAppleSignup') : t('authContinueApple')}
                      </span>
                    </button>
                  ) : null}
                </div>

                <div className={styles.divider} role="separator">
                  <span>{t('authOrEmail')}</span>
                </div>
              </>
            ) : null}

            <form
              className={styles.form}
              noValidate
              onSubmit={(event) => {
                event.preventDefault()
                void signInWithEmail()
              }}
            >
              {isSignup ? (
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
                  name="email"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint={isReset ? 'done' : 'next'}
                  placeholder="name@example.com"
                  aria-invalid={formError === 'authErrInvalidEmail'}
                  value={email}
                  onChange={(event) => dialog.setEmail(event.target.value)}
                />
              </label>

              {!isReset ? (
                <div className={styles.field}>
                  <div className={styles.fieldLabelRow}>
                    <label htmlFor="gemo-auth-password" className={styles.fieldLabel}>
                      {t('authFieldPassword')}
                    </label>
                    {!isSignup ? (
                      <button
                        type="button"
                        className={styles.forgotLink}
                        onClick={() => dialog.setMode('reset')}
                      >
                        {t('authForgotPassword')}
                      </button>
                    ) : null}
                  </div>
                  <div className={styles.passwordWrap}>
                    <input
                      id="gemo-auth-password"
                      className={clsx(styles.input, styles.passwordInput)}
                      type={showPassword ? 'text' : 'password'}
                      name="password"
                      autoComplete={isSignup ? 'new-password' : 'current-password'}
                      enterKeyHint="done"
                      placeholder={isSignup ? t('authPasswordSignupHint') : '••••••••'}
                      aria-invalid={formError === 'authErrWeakPassword'}
                      value={password}
                      onChange={(event) => dialog.setPassword(event.target.value)}
                    />
                    <button
                      type="button"
                      className={styles.passwordToggle}
                      aria-label={showPassword ? t('authHidePassword') : t('authShowPassword')}
                      aria-pressed={showPassword}
                      onClick={() => setShowPassword((prev) => !prev)}
                    >
                      {showPassword ? (
                        <EyeOff size={18} strokeWidth={1.8} aria-hidden />
                      ) : (
                        <Eye size={18} strokeWidth={1.8} aria-hidden />
                      )}
                    </button>
                  </div>
                </div>
              ) : null}

              {errorText ? (
                <div className={styles.formError} role="alert">
                  <AlertCircle size={16} strokeWidth={2} className={styles.alertIcon} aria-hidden />
                  <div className={styles.alertBody}>
                    <span>{errorText}</span>
                    {formDetail ? <span className={styles.alertDetail}>{formDetail}</span> : null}
                  </div>
                </div>
              ) : null}

              {resetSent ? (
                <div className={styles.formSuccess} role="status">
                  <CheckCircle2 size={16} strokeWidth={2} className={styles.alertIcon} aria-hidden />
                  <span>{t('authResetSent')}</span>
                </div>
              ) : null}

              <Button
                type="submit"
                variant="primary"
                size="l"
                block
                disabled={busy}
                className={styles.submit}
              >
                {busy
                  ? t('authWorking')
                  : isReset
                    ? t('authResetSubmit')
                    : isSignup
                      ? t('authCreateAccountEmail')
                      : t('authSignInEmail')}
              </Button>
            </form>

            <div className={styles.switchMode}>
              {isReset ? (
                <button
                  type="button"
                  className={styles.switchLink}
                  onClick={() => dialog.setMode('signin')}
                >
                  {t('authBackToSignIn')}
                </button>
              ) : isSignup ? (
                <>
                  <span>{t('authHaveAccount')}</span>
                  <button
                    type="button"
                    className={styles.switchLink}
                    onClick={() => dialog.setMode('signin')}
                  >
                    {t('authSignInAction')}
                  </button>
                </>
              ) : (
                <>
                  <span>{t('authNoAccount')}</span>
                  <button
                    type="button"
                    className={styles.switchLink}
                    onClick={() => dialog.setMode('signup')}
                  >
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
