import type { Lang } from '../i18n'
import { t } from '../i18n'

export interface TutorialStep {
  id: string
  title: { en: string; zh: string }
  body: { en: string; zh: string }
  spotlight?: 'bid' | 'hand' | 'play' | 'pass' | 'tools' | 'chrome'
}

export const TUTORIAL_STEPS: TutorialStep[] = [
  {
    id: 'welcome',
    title: { en: 'Welcome', zh: '欢迎' },
    body: {
      en: 'Classic Dou Di Zhu: call/grab bidding, then empty your hand. This short tour covers the table. Skip anytime.',
      zh: '经典斗地主：叫抢定地主，再出完手牌。本教程带你走一遍牌桌，可随时跳过。',
    },
    spotlight: 'chrome',
  },
  {
    id: 'bid',
    title: { en: 'Bidding', zh: '叫抢' },
    body: {
      en: 'When it is your turn, use 叫地主 / 不叫, then 抢地主 / 不抢. Each grab doubles the multiplier.',
      zh: '轮到你时点「叫地主 / 不叫」，之后可「抢地主 / 不抢」。每抢一次倍数×2。',
    },
    spotlight: 'bid',
  },
  {
    id: 'select',
    title: { en: 'Select cards', zh: '选牌' },
    body: {
      en: 'Tap cards in your hand to lift them. Only the peek strip is clickable so neighbors stay selectable. Group cards with 成组 if you like.',
      zh: '点选手牌上抬。只有露出的细条可点，邻牌不会被挡住。可用「成组」自定义理牌。',
    },
    spotlight: 'hand',
  },
  {
    id: 'play',
    title: { en: 'Play', zh: '出牌' },
    body: {
      en: 'When leading, play any legal combo. When following, beat the table or pass. Hint only selects — confirm with Play.',
      zh: '领出可出任意合法牌型；跟牌须压过或「不出」。提示只帮选牌，需再点「出牌」。',
    },
    spotlight: 'play',
  },
  {
    id: 'pass',
    title: { en: 'Pass & tools', zh: '不出与工具' },
    body: {
      en: 'Pass with 不出 (always manual — never auto). Sort, group, emotes. Open 设置 for language, sound, AI speed, rules, and this tour again.',
      zh: '点「不出」过牌（须手动，不会自动过）。可理牌、成组、表情。设置里有语言、音效、电脑速度、规则与本教程。',
    },
    spotlight: 'tools',
  },
]

interface Props {
  lang: Lang
  step: number
  onNext: () => void
  onBack: () => void
  onSkip: () => void
}

export function Tutorial({ lang, step, onNext, onBack, onSkip }: Props) {
  const s = TUTORIAL_STEPS[step]
  const last = step >= TUTORIAL_STEPS.length - 1
  if (!s) return null
  return (
    <div className={`tutorial-overlay spot-${s.spotlight ?? 'chrome'}`} role="dialog" aria-modal>
      <div className="tutorial-card">
        <div className="tutorial-progress">
          {step + 1} / {TUTORIAL_STEPS.length}
        </div>
        <h2>{lang === 'zh' ? s.title.zh : s.title.en}</h2>
        <p>{lang === 'zh' ? s.body.zh : s.body.en}</p>
        <div className="tutorial-actions">
          <button type="button" className="ghost" onClick={onSkip}>
            {t('tutorialSkip', lang)}
          </button>
          {step > 0 && (
            <button type="button" className="secondary" onClick={onBack}>
              {t('tutorialBack', lang)}
            </button>
          )}
          <button type="button" className="primary" onClick={onNext}>
            {last ? t('tutorialDone', lang) : t('tutorialNext', lang)}
          </button>
        </div>
      </div>
    </div>
  )
}
