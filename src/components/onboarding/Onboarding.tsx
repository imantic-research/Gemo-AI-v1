import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowRight, Cloud, ShieldCheck } from 'lucide-react'
import { useTranslate } from '../../i18n/index.js'
import styles from './Onboarding.module.css'

const APP_ICON = new URL('../../assets/appicon-512.png', import.meta.url).href

/**
 * First-run onboarding — quiet, editorial welcome in the spirit of Claude and
 * ChatGPT: one clear idea per slide, generous whitespace, product-like visual
 * mock instead of decorative clutter. Shown once (flag in services/native/firstRun.ts).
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

  return (
    <div
      className={styles.page}
      role="dialog"
      aria-modal="true"
      aria-label={t('onboardTitle1')}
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
        {!last ? (
          <button type="button" className={styles.skip} onClick={onDone}>
            {t('onboardSkip')}
          </button>
        ) : (
          <span className={styles.skipSpacer} aria-hidden />
        )}
      </header>

      <main className={styles.stage}>
        <div className={styles.visual} key={`visual-${index}`}>
          {index === 0 ? (
            <div className={styles.iconScene} aria-hidden>
              <span className={styles.iconPlateBack} />
              <span className={styles.iconPlate} />
              <img className={styles.iconHero} src={APP_ICON} alt="" draggable={false} />
            </div>
          ) : null}

          {index === 1 ? (
            <div className={styles.chatScene} aria-hidden>
              <div className={styles.bubbleUser}>{t('onboardMockUser')}</div>
              <div className={styles.bubbleReply}>
                <span className={styles.replyMark}>
                  <img src={APP_ICON} alt="" draggable={false} />
                </span>
                <span className={styles.replyText}>{t('onboardMockAnswer')}</span>
              </div>
              <div className={styles.composerMock}>
                <span className={styles.composerLine} />
                <span className={styles.composerSend}>
                  <ArrowRight size={14} strokeWidth={2.2} />
                </span>
              </div>
            </div>
          ) : null}

          {index === 2 ? (
            <div className={styles.rowsScene} aria-hidden>
              <div className={styles.rowCard}>
                <span className={styles.rowIcon}>
                  <Cloud size={19} strokeWidth={1.7} />
                </span>
                <span className={styles.rowCopy}>
                  <span className={styles.rowTitle}>{t('onboardSyncTitle')}</span>
                  <span className={styles.rowDesc}>{t('onboardSyncDesc')}</span>
                </span>
              </div>
              <div className={styles.rowCard}>
                <span className={styles.rowIcon}>
                  <ShieldCheck size={19} strokeWidth={1.7} />
                </span>
                <span className={styles.rowCopy}>
                  <span className={styles.rowTitle}>{t('onboardPrivateTitle')}</span>
                  <span className={styles.rowDesc}>{t('onboardPrivateDesc')}</span>
                </span>
              </div>
            </div>
          ) : null}
        </div>

        <div className={styles.copy} key={`copy-${index}`}>
          <span className={styles.eyebrow}>Gemo AI</span>
          <h1 className={styles.title}>
            {index === 0 ? t('onboardTitle1') : index === 1 ? t('onboardTitle2') : t('onboardTitle3')}
          </h1>
          <p className={styles.body}>
            {index === 0 ? t('onboardBody1') : index === 1 ? t('onboardBody2') : t('onboardBody3')}
          </p>
        </div>
      </main>

      <footer className={styles.footer}>
        <div className={styles.dots} role="group" aria-label="Onboarding progress">
          {Array.from({ length: total }, (_, dot) => (
            <button
              key={dot}
              type="button"
              className={dot === index ? styles.dotActive : styles.dot}
              aria-label={`${dot + 1} / ${total}`}
              aria-current={dot === index ? 'step' : undefined}
              onClick={() => go(dot)}
            />
          ))}
        </div>

        {last ? (
          <>
            <button type="button" className={styles.cta} onClick={onDone}>
              <span>{t('onboardStart')}</span>
            </button>
            <div className={styles.signInRow}>
              <span>{t('onboardHaveAccount')}</span>
              <button type="button" className={styles.signInLink} onClick={onSignIn}>
                {t('authSignInAction')}
              </button>
            </div>
          </>
        ) : (
          <button type="button" className={styles.cta} onClick={() => go(index + 1)}>
            <span>{t('onboardNext')}</span>
          </button>
        )}
      </footer>
    </div>
  )
}
