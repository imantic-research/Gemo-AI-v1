import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowRight, Check, Cloud, Lock } from 'lucide-react'
import { useTranslate } from '../../i18n/index.js'
import styles from './Onboarding.module.css'

const APP_ICON = new URL('../../assets/appicon-512.png', import.meta.url).href

/**
 * First-run onboarding — calm, editorial welcome inspired by Claude and ChatGPT.
 * One clear thought per step, generous whitespace, hairline structure, zero
 * decorative clutter, and zero permission prompts on launch.
 */
export const Onboarding = ({
  onDone,
  onSignIn,
}: {
  onDone: () => void
  onSignIn: () => void
}) => {
  const t = useTranslate()
  const [index, setIndex] = useState(0)
  const touch = useRef<{ x: number; y: number } | null>(null)
  const total = 3
  const last = index === total - 1

  const go = useCallback((next: number) => {
    setIndex(Math.max(0, Math.min(total - 1, next)))
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') go(index + 1)
      if (event.key === 'ArrowLeft') go(index - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, index])

  const stepTitle =
    index === 0 ? t('onboardTitle1') : index === 1 ? t('onboardTitle2') : t('onboardTitle3')
  const stepBody =
    index === 0 ? t('onboardBody1') : index === 1 ? t('onboardBody2') : t('onboardBody3')

  return (
    <div
      className={styles.page}
      role="dialog"
      aria-modal="true"
      aria-labelledby="gemo-onboarding-title"
      onTouchStart={(event) => {
        const point = event.touches[0]
        touch.current = point ? { x: point.clientX, y: point.clientY } : null
      }}
      onTouchEnd={(event) => {
        const start = touch.current
        const point = event.changedTouches[0]
        touch.current = null
        if (!start || !point) return
        const dx = point.clientX - start.x
        const dy = point.clientY - start.y
        if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy)) return
        go(dx < 0 ? index + 1 : index - 1)
      }}
    >
      <header className={styles.top}>
        <div className={styles.brand}>
          <img className={styles.brandIcon} src={APP_ICON} alt="" draggable={false} />
          <span className={styles.brandName}>Gemo</span>
        </div>

        <button
          type="button"
          className={styles.skip}
          onClick={onDone}
          style={{ visibility: last ? 'hidden' : 'visible' }}
          tabIndex={last ? -1 : 0}
        >
          {t('onboardSkip')}
        </button>
      </header>

      <main className={styles.stage}>
        <div className={styles.content} key={`step-${index}`}>
          <div className={styles.copy}>
            <span className={styles.stepIndex} aria-hidden>
              {`0${index + 1} / 0${total}`}
            </span>
            <h1 id="gemo-onboarding-title" className={styles.title}>
              {stepTitle}
            </h1>
            <p className={styles.body}>{stepBody}</p>
          </div>

          <div className={styles.preview} aria-hidden>
            {index === 0 ? (
              <div className={styles.editorialMark}>
                <div className={styles.markFrame}>
                  <img className={styles.heroIcon} src={APP_ICON} alt="" draggable={false} />
                </div>
                <div className={styles.capabilities}>
                  <span>{t('onboardActionChat')}</span>
                  <span className={styles.sep}>·</span>
                  <span>{t('onboardActionFiles')}</span>
                  <span className={styles.sep}>·</span>
                  <span>Code</span>
                  <span className={styles.sep}>·</span>
                  <span>Research</span>
                </div>
              </div>
            ) : null}

            {index === 1 ? (
              <div className={styles.transcript}>
                <div className={styles.transcriptRow}>
                  <span className={styles.roleLabel}>You</span>
                  <p className={styles.promptLine}>{t('onboardMockUser')}</p>
                </div>
                <div className={styles.transcriptDivider} />
                <div className={styles.transcriptRow}>
                  <span className={styles.roleLabel}>Gemo</span>
                  <p className={styles.answerLine}>{t('onboardMockAnswer')}</p>
                </div>
              </div>
            ) : null}

            {index === 2 ? (
              <div className={styles.principles}>
                <div className={styles.principleRow}>
                  <span className={styles.principleIcon}>
                    <Cloud size={18} strokeWidth={1.75} />
                  </span>
                  <div className={styles.principleCopy}>
                    <span className={styles.principleTitle}>{t('onboardSyncTitle')}</span>
                    <span className={styles.principleDesc}>{t('onboardSyncDesc')}</span>
                  </div>
                  <Check size={16} strokeWidth={2} className={styles.principleCheck} />
                </div>
                <div className={styles.principleDivider} />
                <div className={styles.principleRow}>
                  <span className={styles.principleIcon}>
                    <Lock size={18} strokeWidth={1.75} />
                  </span>
                  <div className={styles.principleCopy}>
                    <span className={styles.principleTitle}>{t('onboardPrivateTitle')}</span>
                    <span className={styles.principleDesc}>{t('onboardPrivateDesc')}</span>
                  </div>
                  <Check size={16} strokeWidth={2} className={styles.principleCheck} />
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </main>

      <footer className={styles.footer}>
        <div className={styles.progressRow} role="tablist" aria-label="Onboarding steps">
          {Array.from({ length: total }, (_, dot) => (
            <button
              key={dot}
              type="button"
              role="tab"
              aria-selected={dot === index}
              className={dot === index ? styles.progressBarActive : styles.progressBar}
              aria-label={`Step ${dot + 1} of ${total}`}
              onClick={() => go(dot)}
            />
          ))}
        </div>

        <div className={styles.actions}>
          {last ? (
            <>
              <button type="button" className={styles.ctaPrimary} onClick={onDone}>
                <span>{t('onboardStart')}</span>
                <ArrowRight size={17} strokeWidth={2} aria-hidden />
              </button>
              <div className={styles.signInRow}>
                <span>{t('onboardHaveAccount')}</span>
                <button type="button" className={styles.signInLink} onClick={onSignIn}>
                  {t('authSignInAction')}
                </button>
              </div>
            </>
          ) : (
            <button type="button" className={styles.ctaPrimary} onClick={() => go(index + 1)}>
              <span>{t('onboardNext')}</span>
              <ArrowRight size={17} strokeWidth={2} aria-hidden />
            </button>
          )}
        </div>
      </footer>
    </div>
  )
}
