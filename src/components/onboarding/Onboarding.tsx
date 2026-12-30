import { useState } from 'react'
import { Cloud, MessageSquareText, Mic, Paperclip, ShieldCheck } from 'lucide-react'
import { useTranslate } from '../../i18n/index.js'
import { Button } from '../base/Button.js'
import styles from './Onboarding.module.css'

const APP_ICON = new URL('../../assets/appicon-512.png', import.meta.url).href

type Slide = {
  title: string
  body: string
  visual: React.ReactNode
}

/**
 * First-run onboarding: three short slides shown once for a new user, then
 * never again (flag in services/native/firstRun.ts). Uses the real app logo PNG.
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

  const slides: Slide[] = [
    {
      title: t('onboardTitle1'),
      body: t('onboardBody1'),
      visual: (
        <div className={styles.logoStage}>
          <span className={styles.logoGlow} aria-hidden />
          <img className={styles.logo} src={APP_ICON} alt="" draggable={false} />
        </div>
      ),
    },
    {
      title: t('onboardTitle2'),
      body: t('onboardBody2'),
      visual: (
        <div className={styles.actionGrid} aria-hidden>
          <div className={styles.actionTile}>
            <MessageSquareText size={22} strokeWidth={1.8} />
            <span>{t('onboardActionChat')}</span>
          </div>
          <div className={styles.actionTile}>
            <Paperclip size={22} strokeWidth={1.8} />
            <span>{t('onboardActionFiles')}</span>
          </div>
          <div className={styles.actionTile}>
            <Mic size={22} strokeWidth={1.8} />
            <span>{t('onboardActionVoice')}</span>
          </div>
        </div>
      ),
    },
    {
      title: t('onboardTitle3'),
      body: t('onboardBody3'),
      visual: (
        <div className={styles.actionGrid} aria-hidden>
          <div className={styles.actionTile}>
            <Cloud size={22} strokeWidth={1.8} />
            <span>{t('onboardActionSync')}</span>
          </div>
          <div className={styles.actionTile}>
            <ShieldCheck size={22} strokeWidth={1.8} />
            <span>{t('onboardActionPrivate')}</span>
          </div>
        </div>
      ),
    },
  ]

  const last = index === slides.length - 1
  const slide = slides[index]

  return (
    <div className={styles.page} role="dialog" aria-modal="true" aria-label={t('onboardTitle1')}>
      <div className={styles.top}>
        {!last ? (
          <button type="button" className={styles.skip} onClick={onDone}>
            {t('onboardSkip')}
          </button>
        ) : (
          <span />
        )}
        <div className={styles.dots} aria-hidden>
          {slides.map((_, dot) => (
            <span key={dot} className={dot === index ? styles.dotActive : styles.dot} />
          ))}
        </div>
      </div>

      <div className={styles.slide} key={index}>
        <div className={styles.visual}>{slide.visual}</div>
        <div className={styles.copy}>
          <h1 className={styles.title}>{slide.title}</h1>
          <p className={styles.body}>{slide.body}</p>
        </div>
      </div>

      <div className={styles.footer}>
        {last ? (
          <>
            <Button variant="primary" size="l" block onClick={onDone}>
              {t('onboardStart')}
            </Button>
            <div className={styles.signInRow}>
              <span>{t('onboardHaveAccount')}</span>
              <button type="button" className={styles.signInLink} onClick={onSignIn}>
                {t('authSignInAction')}
              </button>
            </div>
          </>
        ) : (
          <Button variant="primary" size="l" block onClick={() => setIndex((value) => value + 1)}>
            {t('onboardNext')}
          </Button>
        )}
      </div>
    </div>
  )
}
