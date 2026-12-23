import { RULES_SECTIONS, rulesTitle } from '../rulesContent'
import type { Lang } from '../i18n'
import { t } from '../i18n'

interface Props {
  lang: Lang
  onClose: () => void
}

export function RulesPanel({ lang, onClose }: Props) {
  return (
    <div className="rules-panel" data-testid="rules-panel">
      <h2>{rulesTitle(lang)}</h2>
      <p className="muted rules-source">
        {lang === 'zh'
          ? '经典叫抢规则 · 与本应用 docs 一致'
          : 'Classic call-and-grab · matches this app’s rules doc'}
      </p>
      <div className="rules-scroll">
        {RULES_SECTIONS.map((sec) => (
          <section key={sec.id} className="rules-section">
            <h3>{lang === 'zh' ? sec.title.zh : sec.title.en}</h3>
            <p>{lang === 'zh' ? sec.body.zh : sec.body.en}</p>
            {sec.examples && (
              <ul className="rules-examples">
                {sec.examples.map((ex, i) => (
                  <li key={i}>{lang === 'zh' ? ex.zh : ex.en}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
      <button type="button" className="secondary" onClick={onClose}>
        {t('close', lang)}
      </button>
    </div>
  )
}
