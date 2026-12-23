import type { Difficulty, SortMode } from '../engine'
import type { Lang } from '../i18n'
import { t } from '../i18n'
import type { AiPace } from '../match'
import type { TableTheme } from '../persist'

interface Props {
  lang: Lang
  difficulty: Difficulty
  sortMode: SortMode
  showCounter: boolean
  sound: boolean
  theme: TableTheme
  reducedMotion: boolean
  highContrast: boolean
  keyboardShortcuts: boolean
  aiPace: AiPace
  seatNames: [string, string, string]
  trayOnlyPlays: boolean
  practiceMode: boolean
  networkLatencyMs: number
  allowDouble: boolean
  mingPai: boolean
  voiceCallouts: boolean
  dragSelect: boolean
  onLang: (l: Lang) => void
  onDifficulty: (d: Difficulty) => void
  onSortMode: (m: SortMode) => void
  onShowCounter: (v: boolean) => void
  onSound: (v: boolean) => void
  onTheme: (t: TableTheme) => void
  onReducedMotion: (v: boolean) => void
  onHighContrast: (v: boolean) => void
  onKeyboardShortcuts: (v: boolean) => void
  onAiPace: (p: AiPace) => void
  onSeatNames: (names: [string, string, string]) => void
  onTrayOnlyPlays: (v: boolean) => void
  onPracticeMode: (v: boolean) => void
  onNetworkLatencyMs: (v: number) => void
  onAllowDouble: (v: boolean) => void
  onMingPai: (v: boolean) => void
  onVoiceCallouts: (v: boolean) => void
  onDragSelect: (v: boolean) => void
  onResetScores: () => void
  onOpenRules: () => void
  onReplayTutorial: () => void
  onDaily: () => void
  onLobby: () => void
  onClose: () => void
}

export function SettingsPanel({
  lang,
  difficulty,
  sortMode,
  showCounter,
  sound,
  theme,
  reducedMotion,
  highContrast,
  keyboardShortcuts,
  aiPace,
  seatNames,
  trayOnlyPlays,
  practiceMode,
  networkLatencyMs,
  allowDouble,
  mingPai,
  voiceCallouts,
  dragSelect,
  onLang,
  onDifficulty,
  onSortMode,
  onShowCounter,
  onSound,
  onTheme,
  onReducedMotion,
  onHighContrast,
  onKeyboardShortcuts,
  onAiPace,
  onSeatNames,
  onTrayOnlyPlays,
  onPracticeMode,
  onNetworkLatencyMs,
  onAllowDouble,
  onMingPai,
  onVoiceCallouts,
  onDragSelect,
  onResetScores,
  onOpenRules,
  onReplayTutorial,
  onDaily,
  onLobby,
  onClose,
}: Props) {
  function setName(index: 0 | 1 | 2, value: string) {
    const next: [string, string, string] = [...seatNames]
    next[index] = value.slice(0, 12)
    onSeatNames(next)
  }

  return (
    <div className="settings-panel" data-testid="settings-panel">
      <h2>{t('settings', lang)}</h2>

      <fieldset className="settings-block">
        <legend>{t('settingsPlay', lang)}</legend>
        <div className="settings-actions">
          <button type="button" className="primary" onClick={onDaily} data-testid="daily-btn">
            {t('dailyChallenge', lang)}
          </button>
          <button type="button" className="secondary" onClick={onLobby} data-testid="lobby-btn">
            {t('lobby', lang)}
          </button>
        </div>
        <label className="field">
          <span>{t('language', lang)}</span>
          <select value={lang} onChange={(e) => onLang(e.target.value as Lang)}>
            <option value="zh">中文</option>
            <option value="en">English</option>
          </select>
        </label>
        <div className="field">
          <span>{t('playerNames', lang)}</span>
          <div className="name-fields">
            <input
              aria-label={t('you', lang)}
              value={seatNames[0]}
              onChange={(e) => setName(0, e.target.value)}
            />
            <input
              aria-label={t('right', lang)}
              value={seatNames[1]}
              onChange={(e) => setName(1, e.target.value)}
            />
            <input
              aria-label={t('left', lang)}
              value={seatNames[2]}
              onChange={(e) => setName(2, e.target.value)}
            />
          </div>
        </div>
        <label className="field">
          <span>{t('difficulty', lang)}</span>
          <select
            value={difficulty}
            onChange={(e) => onDifficulty(e.target.value as Difficulty)}
          >
            <option value="easy">{t('easy', lang)}</option>
            <option value="normal">{t('normal', lang)}</option>
            <option value="hard">{t('hard', lang)}</option>
          </select>
        </label>
        <label className="field">
          <span>{t('aiPace', lang)}</span>
          <select
            value={aiPace}
            onChange={(e) => onAiPace(e.target.value as AiPace)}
            data-testid="ai-pace"
          >
            <option value="slow">{t('aiPaceSlow', lang)}</option>
            <option value="normal">{t('aiPaceNormal', lang)}</option>
            <option value="fast">{t('aiPaceFast', lang)}</option>
          </select>
        </label>
        <label className="field">
          <span>{t('networkLatency', lang)}</span>
          <input
            type="number"
            min={0}
            max={800}
            step={50}
            value={networkLatencyMs}
            onChange={(e) => onNetworkLatencyMs(Math.max(0, Number(e.target.value) || 0))}
          />
        </label>
        <label className="field">
          <span>{t('sortDefault', lang)}</span>
          <select
            value={sortMode}
            onChange={(e) => onSortMode(e.target.value as SortMode)}
          >
            <option value="rank">{t('sortRank', lang)}</option>
            <option value="suit">{t('sortSuit', lang)}</option>
          </select>
        </label>
        <label className="field check">
          <span>{t('practiceMode', lang)}</span>
          <input
            type="checkbox"
            checked={practiceMode}
            onChange={(e) => onPracticeMode(e.target.checked)}
            data-testid="practice-mode"
          />
        </label>
        <label className="field check">
          <span>{t('allowDouble', lang)}</span>
          <input
            type="checkbox"
            checked={allowDouble}
            onChange={(e) => onAllowDouble(e.target.checked)}
            data-testid="allow-double"
          />
        </label>
        <label className="field check">
          <span>{t('mingPai', lang)}</span>
          <input
            type="checkbox"
            checked={mingPai}
            onChange={(e) => onMingPai(e.target.checked)}
            data-testid="ming-pai"
          />
        </label>
        <p className="muted" data-testid="rules-next-deal">
          {t('rulesNextDeal', lang)}
        </p>
        <label className="field check">
          <span>{t('voiceCallouts', lang)}</span>
          <input
            type="checkbox"
            checked={voiceCallouts}
            onChange={(e) => onVoiceCallouts(e.target.checked)}
            data-testid="voice-callouts"
          />
        </label>
        <label className="field check">
          <span>{t('dragSelect', lang)}</span>
          <input
            type="checkbox"
            checked={dragSelect}
            onChange={(e) => onDragSelect(e.target.checked)}
            data-testid="drag-select"
          />
        </label>
      </fieldset>

      <fieldset className="settings-block">
        <legend>{t('settingsLook', lang)}</legend>
        <label className="field">
          <span>{t('theme', lang)}</span>
          <select
            value={theme}
            onChange={(e) => onTheme(e.target.value as TableTheme)}
            data-testid="theme-select"
          >
            <option value="teal">{t('themeTeal', lang)}</option>
            <option value="dusk">{t('themeDusk', lang)}</option>
            <option value="crimson">{t('themeCrimson', lang)}</option>
          </select>
        </label>
        <label className="field check">
          <span>{t('highContrast', lang)}</span>
          <input
            type="checkbox"
            checked={highContrast}
            onChange={(e) => onHighContrast(e.target.checked)}
          />
        </label>
        <label className="field check">
          <span>{t('reducedMotion', lang)}</span>
          <input
            type="checkbox"
            checked={reducedMotion}
            onChange={(e) => onReducedMotion(e.target.checked)}
          />
        </label>
        <label className="field check">
          <span>{t('trayOnlyPlays', lang)}</span>
          <input
            type="checkbox"
            checked={trayOnlyPlays}
            onChange={(e) => onTrayOnlyPlays(e.target.checked)}
            data-testid="tray-only"
          />
        </label>
      </fieldset>

      <fieldset className="settings-block">
        <legend>{t('settingsTable', lang)}</legend>
        <label className="field check">
          <span>{t('showCounter', lang)}</span>
          <input
            type="checkbox"
            checked={showCounter}
            onChange={(e) => onShowCounter(e.target.checked)}
          />
        </label>
        <label className="field check">
          <span>{t('sound', lang)}</span>
          <input
            type="checkbox"
            checked={sound}
            onChange={(e) => onSound(e.target.checked)}
          />
        </label>
        <label className="field check">
          <span>{t('keyboardShortcuts', lang)}</span>
          <input
            type="checkbox"
            checked={keyboardShortcuts}
            onChange={(e) => onKeyboardShortcuts(e.target.checked)}
          />
        </label>
        {keyboardShortcuts && <p className="muted">{t('shortcutsHelp', lang)}</p>}
      </fieldset>

      <fieldset className="settings-block">
        <legend>{t('settingsHelp', lang)}</legend>
        <div className="settings-actions">
          <button type="button" className="secondary" onClick={onOpenRules}>
            {t('rules', lang)}
          </button>
          <button type="button" className="secondary" onClick={onReplayTutorial}>
            {t('tutorialReplay', lang)}
          </button>
          <button type="button" className="ghost" onClick={onResetScores}>
            {t('resetScores', lang)}
          </button>
        </div>
        <p className="muted">{t('rulesHint', lang)}</p>
      </fieldset>

      <button type="button" className="secondary" onClick={onClose}>
        {t('close', lang)}
      </button>
    </div>
  )
}
