import { useState } from 'react'
import {
  ArrowRight,
  Cloud,
  MessageSquareText,
  Mic,
  Paperclip,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { useTranslate } from '../../i18n/index.js'
import styles from './Onboarding.module.css'

const APP_ICON = new URL('../../assets/appicon-512.png', import.meta.url).href

type Slide = {
  step: string
  title: string
  body: string
  visual: React.ReactNode
}

/**
 * First-run onboarding: a glassy, Claude / ChatGPT-style tour shown once for a
 * new user, then never again (flag in services/native/firstRun.ts). Uses the
 * real app logo PNG. No loading screen is shown on app entry.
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
      step: '01',
      title: t('onboardTitle1'),
      body: t('onboardBody1'),
      visual: (
        <div className={styles.logoStage}>
          <span className={styles.logoHalo} aria-hidden />
          <span className={styles.logoRing} aria-hidden />
          <div className={styles.logoGlass}>
            <img className={styles.logo} src={APP_ICON} alt="" draggable={false} />
          </div>
          <span className={styles.brandPill}>
            <Sparkles size={14} strokeWidth={1.9} aria-hidden />
            <span>Gemo AI</span>
          </span>
        </div>
      ),
    },
    {
      step: '02',
      title: t('onboardTitle2'),
      body: t('onboardBody2'),
      visual: (
        <div className={styles.promptStack} aria-hidden>
          <div className={styles.promptChip}>
            <span className={styles.chipIcon}>
              <MessageSquareText size={18} strokeWidth={1.8} />
            </span>
            <span>{t('onboardActionChat')}</span>
          </div>
          <div className={styles.promptChip}>
            <span className={styles.chipIcon}>
              <Paperclip size={18} strokeWidth={1.8} />
            </span>
            <span>{t('onboardActionFiles')}</span>
          </div>
          <div className={styles.promptChip}>
            <span className={styles.chipIcon}>
              <Mic size={18} strokeWidth={1.8} />
            </span>
            <span>{t('onboardActionVoice')}</span>
          </div>
        </div>
      ),
    },
    {
      step: '03',
      title: t('onboardTitle3'),
      body: t('onboardBody3'),
      visual: (
        <div className={styles.tileGrid} aria-hidden>
          <div className={styles.glassTile}>
            <span className={styles.tileIcon}>
              <Cloud size={20} strokeWidth={1.8} />
            </span>
            <span>{t('onboardActionSync')}</span>
          </div>
          <div className={styles.glassTile}>
            <span className={styles.tileIcon}>
              <ShieldCheck size={20} strokeWidth={1.8} />
            </span>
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
      <div className={styles.backdrop} aria-hidden>
        <span className={styles.blobA} />
        <span className={styles.blobB} />
        <span className={styles.blobC} />
        <span className={styles.grid} />
      </div>

      <header className={styles.top}>
        <div className={styles.topBrand}>
          <img className={styles.topIcon} src={APP_ICON} alt="" draggable={false} />
          <span className={styles.topName}>Gemo AI</span>
        </div>
        {!last ? (
          <button type="button" className={styles.skip} onClick={onDone}>
            {t('onboardSkip')}
          </button>
        ) : (
          <span aria-hidden />
        )}
      </header>

      <main className={styles.stage}>
        <section className={styles.card} key={index}>
          <div className={styles.visual}>{slide.visual}</div>
          <div className={styles.copy}>
            <span className={styles.step}>
              <span className={styles.stepNow}>{slide.step}</span>
              <span className={styles.stepSep} aria-hidden>
                /
              </span>
              <span>03</span>
            </span>
            <h1 className={styles.title}>{slide.title}</h1>
            <p className={styles.body}>{slide.body}</p>
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <div className={styles.dots} role="group" aria-label="Onboarding progress">
          {slides.map((item, dot) => (
            <button
              key={item.step}
              type="button"
              className={dot === index ? styles.dotActive : styles.dot}
              aria-label={`${dot + 1} / ${slides.length}`}
              aria-current={dot === index ? 'step' : undefined}
              onClick={() => setIndex(dot)}
            />
          ))}
        </div>

        {last ? (
          <>
            <button type="button" className={styles.cta} onClick={onDone}>
              <span>{t('onboardStart')}</span>
              <ArrowRight size={18} strokeWidth={2} aria-hidden />
            </button>
            <div className={styles.signInRow}>
              <span>{t('onboardHaveAccount')}</span>
              <button type="button" className={styles.signInLink} onClick={onSignIn}>
                {t('authSignInAction')}
              </button>
            </div>
          </>
        ) : (
          <button type="button" className={styles.cta} onClick={() => setIndex((value) => value + 1)}>
            <span>{t('onboardNext')}</span>
            <ArrowRight size={18} strokeWidth={2} aria-hidden />
          </button>
        )}
      </footer>
    </div>
  )
}
