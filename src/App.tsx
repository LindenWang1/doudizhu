import { useEffect, useMemo, useRef, useState } from 'react'
import { playCue } from './audio'
import { speakCue } from './voice'
import { formatDailyShare, todayDailySeed } from './dailySeed'
import {
  comboKindLabel,
  comboThatBeats,
  createGame,
  hint,
  hintReason,
  primaryCombo,
  runAiUntilHuman,
  selectionError,
  type Card,
  type Difficulty,
  type GameState,
  type Seat,
  type SortMode,
} from './engine'
import { EMOTES, emoteById, maybeAiEmote, type EmoteId, type SeatEmote } from './emotes'
import {
  cardsByGroups,
  flattenAndSort,
  groupSelection,
  moveGroup,
  sortWithinGroups,
  syncGroups,
  ungroupSelection,
  type HandGroups,
} from './handGroups'
import { formatWinnerLine, t, type Lang } from './i18n'
import {
  aiDelayMs,
  applySeatIntent,
  createMatchHost,
  createMemoryTurnChannel,
  createOfflineAdapters,
  createRemoteSession,
  type AiPace,
  type MatchHost,
  type RemoteSession,
  type SeatIntent,
} from './match'
import {
  addDealScores,
  clearHistory,
  defaultSeatNames,
  loadHistory,
  loadSession,
  loadSettings,
  pushHistory,
  resetSessionScores,
  saveSettings,
  summarizeHistory,
  type HistoryEntry,
  type TableTheme,
} from './persist'
import { CardBack, CardView } from './ui/CardView'
import { CardCounter } from './ui/CardCounter'
import { HandFan } from './ui/HandFan'
import { LobbyPanel } from './ui/LobbyPanel'
import { RulesPanel } from './ui/RulesPanel'
import { SettingsPanel } from './ui/SettingsPanel'
import { Tutorial, TUTORIAL_STEPS } from './ui/Tutorial'

const HUMAN: Seat = 0
const LEFT: Seat = 2
const RIGHT: Seat = 1

function roleLabel(state: GameState, seat: Seat, lang: Lang): string {
  if (state.bid.landlord === null) return ''
  return state.bid.landlord === seat ? t('landlord', lang) : t('farmer', lang)
}

function roleGlyph(state: GameState, seat: Seat): 'landlord' | 'farmer' | null {
  if (state.bid.landlord === null) return null
  return state.bid.landlord === seat ? 'landlord' : 'farmer'
}

export default function App() {
  const settings = useRef(loadSettings())
  const boot = useRef(
    runAiUntilHuman(createGame(), settings.current.difficulty, HUMAN),
  )
  const [lang, setLang] = useState<Lang>(settings.current.lang)
  const [difficulty, setDifficulty] = useState<Difficulty>(settings.current.difficulty)
  const [showCounter, setShowCounter] = useState(settings.current.showCounter ?? true)
  const [sortMode, setSortMode] = useState<SortMode>(settings.current.sortMode ?? 'rank')
  const [aiPace, setAiPace] = useState<AiPace>(settings.current.aiPace ?? 'normal')
  const [sound, setSound] = useState(settings.current.sound ?? true)
  const [theme, setTheme] = useState<TableTheme>(settings.current.theme ?? 'teal')
  const [reducedMotion, setReducedMotion] = useState(
    settings.current.reducedMotion ?? false,
  )
  const [highContrast, setHighContrast] = useState(
    settings.current.highContrast ?? false,
  )
  const [keyboardShortcuts, setKeyboardShortcuts] = useState(
    settings.current.keyboardShortcuts ?? true,
  )
  const [seatNames, setSeatNames] = useState<[string, string, string]>(
    () => settings.current.seatNames ?? defaultSeatNames(settings.current.lang),
  )
  const [trayOnlyPlays, setTrayOnlyPlays] = useState(
    settings.current.trayOnlyPlays ?? true,
  )
  const [practiceMode, setPracticeMode] = useState(
    settings.current.practiceMode ?? false,
  )
  const [allowDouble, setAllowDouble] = useState(
    settings.current.allowDouble ?? false,
  )
  const [mingPai, setMingPai] = useState(settings.current.mingPai ?? false)
  const [voiceCallouts, setVoiceCallouts] = useState(
    settings.current.voiceCallouts ?? false,
  )
  const [dragSelect, setDragSelect] = useState(
    settings.current.dragSelect ?? true,
  )
  const [networkLatencyMs, setNetworkLatencyMs] = useState(0)
  const [dailyKey, setDailyKey] = useState<string | null>(null)
  const [shareNote, setShareNote] = useState<string | null>(null)
  const [sessionScores, setSessionScores] = useState<[number, number, number]>(
    () => loadSession().scores,
  )
  const [kittyFlash, setKittyFlash] = useState(false)
  const [seedInput, setSeedInput] = useState('')
  const [seedNote, setSeedNote] = useState<string | null>(null)
  const [trayAnim, setTrayAnim] = useState(0)
  const [flyFrom, setFlyFrom] = useState<Seat | null>(null)
  const [state, setState] = useState<GameState>(() => boot.current)
  const undoStack = useRef<GameState[]>([])
  const [undoDepth, setUndoDepth] = useState(0)
  const prevPhase = useRef(boot.current.phase)
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [hintIndex, setHintIndex] = useState(0)
  const [hintEmpty, setHintEmpty] = useState(false)
  const [flash, setFlash] = useState<string | null>(null)
  const [panel, setPanel] = useState<
    'none' | 'settings' | 'history' | 'rules' | 'lobby'
  >('none')
  const [history, setHistory] = useState<HistoryEntry[]>(() => loadHistory())
  const [emotes, setEmotes] = useState<SeatEmote[]>([])
  const [groups, setGroups] = useState<HandGroups>(() =>
    flattenAndSort(boot.current.hands[HUMAN], settings.current.sortMode ?? 'rank'),
  )
  const [tutorialDone, setTutorialDone] = useState(settings.current.tutorialDone ?? false)
  const [tutorialStep, setTutorialStep] = useState(0)
  const [showTutorial, setShowTutorial] = useState(!(settings.current.tutorialDone ?? false))
  const recorded = useRef<string | null>(null)
  const lastBomb = useRef(0)
  const lastAiEmoteTurn = useRef<string>('')
  const emoteCooldown = useRef(0)
  const groupsDeal = useRef<number>(boot.current.dealSeed)
  const matchHost = useRef<MatchHost | null>(null)
  const remoteRef = useRef<RemoteSession | null>(null)
  const [remoteLabel, setRemoteLabel] = useState<string | null>(null)
  const [showLastTrick, setShowLastTrick] = useState(false)

  useEffect(() => {
    const channel = createMemoryTurnChannel()
    matchHost.current = createMatchHost({
      adapters: createOfflineAdapters(HUMAN),
      channel,
      difficulty,
      human: HUMAN,
    })
  }, [difficulty])

  // Host mid-deal sync: publish wire after every authoritative state change
  useEffect(() => {
    remoteRef.current?.publish(state)
    if (remoteRef.current?.role === 'host') {
      setRemoteLabel(t('remoteSync', lang))
    }
  }, [state, lang])

  useEffect(() => {
    saveSettings({
      lang,
      difficulty,
      showCounter,
      sortMode,
      sound,
      tutorialDone,
      theme,
      reducedMotion,
      highContrast,
      keyboardShortcuts,
      aiPace,
      seatNames,
      trayOnlyPlays,
      practiceMode,
      allowDouble,
      mingPai,
      voiceCallouts,
      dragSelect,
    })
  }, [
    lang,
    difficulty,
    showCounter,
    sortMode,
    sound,
    tutorialDone,
    theme,
    reducedMotion,
    highContrast,
    keyboardShortcuts,
    aiPace,
    seatNames,
    trayOnlyPlays,
    practiceMode,
    allowDouble,
    mingPai,
    voiceCallouts,
    dragSelect,
  ])

  // Per-seat: swap language defaults; keep only truly custom names
  useEffect(() => {
    setSeatNames((prev) => {
      const zh = defaultSeatNames('zh')
      const en = defaultSeatNames('en')
      const next = defaultSeatNames(lang)
      return prev.map((n, i) => {
        const trimmed = n.trim()
        if (!trimmed || trimmed === zh[i] || trimmed === en[i]) return next[i]
        return n
      }) as [string, string, string]
    })
  }, [lang])

  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = theme
    root.dataset.contrast = highContrast ? 'high' : 'normal'
    root.dataset.motion = reducedMotion ? 'reduce' : 'ok'
  }, [theme, highContrast, reducedMotion])

  // One AI action per tick — paced by aiPace + optional network pad
  useEffect(() => {
    if (remoteRef.current?.role === 'guest') return
    if (state.phase === 'over' || state.turn === HUMAN) return
    const delay = aiDelayMs(
      aiPace,
      state.phase === 'play' ? 'play' : 'bid',
      networkLatencyMs,
    )
    const id = window.setTimeout(() => {
      setState((s) => {
        if (s.phase === 'over' || s.turn === HUMAN) return s
        const host = matchHost.current
        if (!host) return s
        const beforeBombs = s.bombsPlayed
        const beforePhase = s.phase
        const actor = s.turn
        const next = host.stepAi(s)
        if (next.bombsPlayed > beforeBombs) playCue('bomb', sound)
        else if (next.phase === 'play' && beforePhase === 'play' && next.trick.lastPlayer === actor) {
          playCue(next.trick.lastPassSeat === actor ? 'pass' : 'play', sound)
          if (next.trick.lastPassSeat !== actor) {
            setTrayAnim((n) => n + 1)
            setFlyFrom(actor)
          }
        }
        const key = `${next.dealSeed}-${next.trick.lastPlayer}-${next.playedPile.length}`
        if (key !== lastAiEmoteTurn.current && next.trick.lastPlayer === actor && actor !== HUMAN) {
          lastAiEmoteTurn.current = key
          const eid = maybeAiEmote()
          if (eid) {
            const def = emoteById(eid)
            setEmotes((prev) => [
              ...prev.filter((e) => e.seat !== actor),
              { seat: actor, emote: def, until: Date.now() + 1800 },
            ])
          }
        }
        return next
      })
      setSelected(new Set())
    }, delay)
    return () => window.clearTimeout(id)
  }, [state.turn, state.phase, state.dealSeed, difficulty, sound, aiPace, networkLatencyMs, practiceMode])

  // Bomb / rocket flash — only key on bombsPlayed so cleanup can't orphan the clear timer
  useEffect(() => {
    if (state.bombsPlayed <= lastBomb.current) return
    lastBomb.current = state.bombsPlayed
    const kind = state.trick.lastCombo?.kind
    setFlash(kind === 'rocket' ? t('rocket', lang) : t('bomb', lang))
    playCue('bomb', sound)
  }, [state.bombsPlayed, state.trick.lastCombo?.kind, lang, sound])

  useEffect(() => {
    if (!flash) return
    const id = window.setTimeout(() => setFlash(null), 1100)
    return () => window.clearTimeout(id)
  }, [flash])

  // Expire emote bubbles
  useEffect(() => {
    if (emotes.length === 0) return
    const id = window.setInterval(() => {
      const now = Date.now()
      setEmotes((prev) => prev.filter((e) => e.until > now))
    }, 200)
    return () => window.clearInterval(id)
  }, [emotes.length])

  // Persist history + accumulate session scores once per finished deal
  useEffect(() => {
    if (state.phase !== 'over' || state.winner === null) return
    const key = `${state.dealSeed}-${state.winner}-${state.multiplier}`
    if (recorded.current === key) return
    recorded.current = key
    const entry: HistoryEntry = {
      id: key,
      at: Date.now(),
      landlordWon: !!state.landlordWon,
      spring: state.spring,
      multiplier: state.multiplier,
      humanScore: state.scores[HUMAN],
      humanWasLandlord: state.bid.landlord === HUMAN,
      difficulty,
      dealSeed: state.dealSeed,
    }
    setHistory(pushHistory(entry))
    setSessionScores((prev) => addDealScores({ scores: prev }, state.scores).scores)
    playCue('win', sound)
  }, [state, difficulty, sound])

  // When 底牌 merges into landlord hand, re-sort UI groups by current sort mode
  useEffect(() => {
    const wasBid = prevPhase.current === 'call' || prevPhase.current === 'grab'
    prevPhase.current = state.phase
    if (!wasBid || state.phase !== 'play') return
    const landlord = state.bid.landlord
    if (landlord === null) return
    setGroups(flattenAndSort(state.hands[HUMAN], sortMode))
    setKittyFlash(true)
    const id = window.setTimeout(() => setKittyFlash(false), 1600)
    return () => window.clearTimeout(id)
  }, [state.phase, state.bid.landlord, state.hands, sortMode])

  // Keep groups in sync with the live hand for this deal
  useEffect(() => {
    const hand = state.hands[HUMAN]
    if (groupsDeal.current !== state.dealSeed) {
      groupsDeal.current = state.dealSeed
      setGroups(flattenAndSort(hand, sortMode))
      return
    }
    setGroups((prev) => syncGroups(prev, hand, sortMode))
  }, [state.dealSeed, state.hands, sortMode])

  const handSegments = useMemo(
    () => cardsByGroups(state.hands[HUMAN], groups),
    [state.hands, groups],
  )

  const displayHand = useMemo(() => handSegments.flat(), [handSegments])

  const selectedCards: Card[] = useMemo(
    () => displayHand.filter((c) => selected.has(c.id)),
    [displayHand, selected],
  )

  const canGroup = selected.size >= 2
  const canUngroup = groups.some(
    (g) => g.length > 1 && g.some((id) => selected.has(id)),
  )
  const canMoveGroup = selected.size > 0 && groups.length > 1

  const selectionCombo = useMemo(() => {
    if (selectedCards.length === 0) return null
    if (state.trick.lastCombo) return comboThatBeats(selectedCards, state.trick.lastCombo)
    return primaryCombo(selectedCards)
  }, [selectedCards, state.trick.lastCombo])

  function fireEmote(id: EmoteId, seat: Seat = HUMAN) {
    const now = Date.now()
    if (seat === HUMAN && now < emoteCooldown.current) return
    if (seat === HUMAN) emoteCooldown.current = now + 1200
    const def = emoteById(id)
    playCue('emote', sound)
    setEmotes((prev) => [
      ...prev.filter((e) => e.seat !== seat),
      { seat, emote: def, until: now + 1800 },
    ])
  }

  function emoteFor(seat: Seat): SeatEmote | undefined {
    return emotes.find((e) => e.seat === seat)
  }

  const err =
    state.phase === 'play' && state.turn === HUMAN
      ? selectionError(selectedCards, state.trick.lastCombo, lang)
      : null

  const canPlay =
    state.phase === 'play' &&
    state.turn === HUMAN &&
    selectedCards.length > 0 &&
    !err &&
    !!comboThatBeats(selectedCards, state.trick.lastCombo)

  function startDeal(seed?: number, asDaily: string | null = null) {
    recorded.current = null
    lastBomb.current = 0
    undoStack.current = []
    setUndoDepth(0)
    setSelected(new Set())
    setHintIndex(0)
    setHintEmpty(false)
    setFlash(null)
    setSeedNote(null)
    setShareNote(null)
    setDailyKey(asDaily)
    groupsDeal.current = -1
    setState(
      runAiUntilHuman(
        createGame(seed, undefined, { allowDouble, mingPai }),
        difficulty,
        HUMAN,
      ),
    )
  }

  function newDeal() {
    if (state.phase !== 'over' && state.phase !== 'call') {
      if (!window.confirm(t('confirmNewDeal', lang))) return
    }
    startDeal()
  }

  function startDaily() {
    const { dateKey, seed } = todayDailySeed()
    startDeal(seed, dateKey)
    setPanel('none')
    setSeedNote(lang === 'zh' ? `种子 ${seed}` : `seed ${seed}`)
  }

  function pushUndo(s: GameState) {
    if (!practiceMode) return
    undoStack.current = [...undoStack.current, structuredClone(s)].slice(-40)
    setUndoDepth(undoStack.current.length)
  }

  function onUndo() {
    if (!practiceMode || undoStack.current.length === 0) return
    const prev = undoStack.current.pop()!
    setUndoDepth(undoStack.current.length)
    setState(prev)
    setGroups(flattenAndSort(prev.hands[HUMAN], sortMode))
    setSelected(new Set())
    setHintIndex(0)
    setHintEmpty(false)
    setFlash(null)
    setKittyFlash(false)
  }

  function shareDailyResult() {
    if (!dailyKey || state.phase !== 'over') return
    const text = formatDailyShare({
      dateKey: dailyKey,
      seed: state.dealSeed,
      score: state.scores[HUMAN],
      landlordWon: !!state.landlordWon,
      humanWasLandlord: state.bid.landlord === HUMAN,
      lang,
    })
    void navigator.clipboard?.writeText(text).then(
      () => setShareNote(t('shared', lang)),
      () => setShareNote(text),
    )
    window.setTimeout(() => setShareNote(null), 2000)
  }

  function rematchSameSeed() {
    startDeal(state.dealSeed)
  }

  function copySeed() {
    const text = String(state.dealSeed)
    void navigator.clipboard?.writeText(text).then(
      () => setSeedNote(t('seedCopied', lang)),
      () => setSeedNote(text),
    )
    window.setTimeout(() => setSeedNote(null), 1600)
  }

  function loadSeedDeal() {
    const n = Number.parseInt(seedInput.trim(), 10)
    if (!Number.isFinite(n)) {
      setSeedNote(t('seedInvalid', lang))
      return
    }
    startDeal(n >>> 0)
  }

  function applySort(mode: SortMode) {
    playCue('click', sound)
    setSortMode(mode)
    setGroups((prev) => {
      if (prev.length <= 1) return flattenAndSort(state.hands[HUMAN], mode)
      return sortWithinGroups(prev, state.hands[HUMAN], mode)
    })
  }

  function onGroup() {
    if (!canGroup) return
    playCue('click', sound)
    setGroups((prev) => groupSelection(prev, selected))
  }

  function onUngroup() {
    if (!canUngroup) return
    playCue('click', sound)
    setGroups((prev) =>
      ungroupSelection(prev, selected, state.hands[HUMAN], sortMode),
    )
  }

  function onMoveGroup(dir: -1 | 1) {
    if (!canMoveGroup) return
    playCue('click', sound)
    setGroups((prev) => moveGroup(prev, selected, dir))
  }

  function finishTutorial() {
    setShowTutorial(false)
    setTutorialDone(true)
    setTutorialStep(0)
  }

  function replayTutorial() {
    setPanel('none')
    setTutorialStep(0)
    setShowTutorial(true)
  }

  function toggleCard(id: number) {
    setHintEmpty(false)
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function submitHuman(
    intent: Parameters<MatchHost['applyHumanIntent']>[1],
  ) {
    const host = matchHost.current
    if (!host) return
    setState((s) => {
      pushUndo(s)
      return host.applyHumanIntent(s, intent)
    })
  }

  function onPlay() {
    const combo = comboThatBeats(selectedCards, state.trick.lastCombo)
    if (!combo) return
    setHintEmpty(false)
    playCue(combo.kind === 'bomb' || combo.kind === 'rocket' ? 'bomb' : 'play', sound)
    speakCue(
      combo.kind === 'rocket' ? 'rocket' : combo.kind === 'bomb' ? 'bomb' : 'play',
      lang,
      voiceCallouts,
    )
    setTrayAnim((n) => n + 1)
    setFlyFrom(HUMAN)
    submitHuman({ kind: 'play', action: { type: 'play', combo } })
    setSelected(new Set())
    setHintIndex(0)
  }

  function onPass() {
    setHintEmpty(false)
    playCue('pass', sound)
    speakCue('pass', lang, voiceCallouts)
    submitHuman({ kind: 'play', action: { type: 'pass' } })
    setSelected(new Set())
    setHintIndex(0)
  }

  function onBid(action: 'call' | 'pass_call' | 'grab' | 'pass_grab') {
    playCue('click', sound)
    speakCue(action, lang, voiceCallouts)
    submitHuman({ kind: 'bid', action: { type: action } })
  }

  function onDouble(action: 'double' | 'pass_double') {
    playCue('click', sound)
    speakCue(action, lang, voiceCallouts)
    submitHuman({ kind: 'double', action: { type: action } })
  }

  function onHint() {
    const h = hint(state, HUMAN, hintIndex)
    setHintIndex((i) => i + 1)
    if (!h) {
      setSelected(new Set())
      setHintEmpty(true)
      return
    }
    setHintEmpty(false)
    setSelected(new Set(h.cards.map((c) => c.id)))
  }

  function cardsLabel(n: number): string {
    if (lang === 'zh') return `${n} ${t('cardsLeft', lang)}`
    return `${n} ${n === 1 ? t('cardLeft', lang) : t('cardsLeft', lang)}`
  }

  function seatTrick(seat: Seat) {
    if (state.trick.lastPlayer === seat && state.trick.lastCombo) {
      if (trayOnlyPlays) return null
      return state.trick.lastCombo.cards
    }
    return null
  }

  const reasonLine =
    state.phase === 'play' && state.turn === HUMAN
      ? hintReason(state, HUMAN, selectedCards, lang)
      : ''

  const humanLeading = state.phase === 'play' && !state.trick.lastCombo && state.turn === HUMAN
  const kittyVisible =
    state.phase === 'play' || state.phase === 'over' || state.phase === 'double'
  const isFollow = state.phase === 'play' && !!state.trick.lastCombo
  const leadSeat = state.trick.lastPlayer
  const controlBadge =
    state.phase === 'call' || state.phase === 'grab'
      ? t('controlBid', lang)
      : state.phase === 'double'
        ? t('phaseDouble', lang)
        : isFollow
          ? t('controlFollow', lang)
          : state.phase === 'play'
            ? t('controlLead', lang)
            : ''

  function seatName(seat: Seat): string {
    return seatNames[seat] || defaultSeatNames(lang)[seat]
  }

  function formatPts(n: number): string {
    return `${n >= 0 ? '+' : ''}${n}`
  }

  const controlStatus = (() => {
    if (state.phase === 'over') return ''
    if (state.phase === 'call' || state.phase === 'grab') {
      const who = seatName(state.turn)
      return `${who} · ${t('statusBidTurn', lang)} · ${state.phase === 'call' ? t('phaseCall', lang) : t('phaseGrab', lang)}`
    }
    if (state.phase === 'double') {
      return `${seatName(state.turn)} · ${t('phaseDouble', lang)}`
    }
    if (state.phase === 'play') {
      if (state.turn === HUMAN) {
        return isFollow
          ? `${t('statusYouFollow', lang)} · ${t('lastPlay', lang)} ${comboKindLabel(state.trick.lastCombo!.kind, lang)} · ${t('followNeed', lang)}`
          : t('statusYouLead', lang)
      }
      const who = seatName(state.turn)
      if (isFollow) {
        return `${who} · ${t('statusOppFollow', lang)} · ${comboKindLabel(state.trick.lastCombo!.kind, lang)}`
      }
      return `${who} · ${t('statusOppLead', lang)}`
    }
    return ''
  })()

  useEffect(() => {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en'
  }, [lang])

  const historyStats = useMemo(() => summarizeHistory(history), [history])

  // Global keyboard shortcuts (solitaire / 掼蛋-style)
  useEffect(() => {
    if (!keyboardShortcuts || showTutorial) return
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement | null)?.tagName
      const inField =
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        !!(e.target as HTMLElement | null)?.isContentEditable

      if (e.key === 'Escape') {
        if (panel !== 'none') {
          e.preventDefault()
          setPanel('none')
          return
        }
        if (!inField && selected.size > 0) {
          e.preventDefault()
          setSelected(new Set())
        }
        return
      }

      if (inField || panel !== 'none') return

      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key
      if (key === 'h') {
        e.preventDefault()
        if (state.phase === 'play' && state.turn === HUMAN) onHint()
        return
      }
      if (key === 'n') {
        e.preventDefault()
        if (state.phase === 'play' && state.turn === HUMAN && state.trick.lastCombo) onPass()
        return
      }
      if (key === 'Enter') {
        if (state.phase === 'play' && state.turn === HUMAN && canPlay) {
          e.preventDefault()
          e.stopPropagation()
          onPlay()
        }
        return
      }
      if (key === 'g') {
        e.preventDefault()
        onGroup()
        return
      }
      if (key === 's' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault()
        applySort(sortMode === 'rank' ? 'suit' : 'rank')
        return
      }
      if (key >= '1' && key <= '5') {
        const em = EMOTES[Number(key) - 1]
        if (em) {
          e.preventDefault()
          fireEmote(em.id)
        }
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [
    keyboardShortcuts,
    showTutorial,
    panel,
    selected.size,
    state.phase,
    state.turn,
    state.trick.lastCombo,
    canPlay,
    sortMode,
  ])

  // Pulse tray when AI plays
  useEffect(() => {
    if (state.trick.lastCombo && state.trick.lastPlayer !== HUMAN) {
      setTrayAnim((n) => n + 1)
    }
  }, [state.trick.lastCombo, state.trick.lastPlayer, state.playedPile.length])

  return (
    <div className="app">
      <a className="skip-link" href="#player-hand">
        {t('skipToHand', lang)}
      </a>
      <div className="atmosphere" aria-hidden />
      <header className="top-bar">
        <div className="brand">
          <h1>{t('title', lang)}</h1>
          <p>{t('subtitle', lang)}</p>
        </div>
        <div className="top-meta">
          <div className="lang-toggle" role="group" aria-label={t('language', lang)}>
            <button
              type="button"
              className={lang === 'zh' ? 'active' : ''}
              onClick={() => setLang('zh')}
            >
              中文
            </button>
            <button
              type="button"
              className={lang === 'en' ? 'active' : ''}
              onClick={() => setLang('en')}
            >
              EN
            </button>
          </div>
          <span className="pill mult">
            {t('multiplier', lang)} ×{state.multiplier}
          </span>
          {controlBadge && <span className="pill mode">{controlBadge}</span>}
          <button type="button" className="ghost" onClick={() => setPanel('history')}>
            {t('history', lang)}
          </button>
          <button
            type="button"
            className="ghost"
            data-testid="open-rules"
            onClick={() => setPanel('rules')}
          >
            {t('rules', lang)}
          </button>
          <button
            type="button"
            className="primary"
            data-testid="daily-chrome"
            onClick={startDaily}
            title={t('dailyChallenge', lang)}
          >
            {t('dailyChallenge', lang)}
          </button>
          <button
            type="button"
            className="chrome-settings"
            data-testid="open-settings"
            onClick={() => setPanel('settings')}
          >
            {t('settings', lang)}
          </button>
          {practiceMode && (
            <button
              type="button"
              className="ghost"
              data-testid="undo-btn"
              disabled={undoDepth === 0}
              onClick={onUndo}
              title={t('undo', lang)}
            >
              {undoDepth > 0
                ? `${t('undoDepth', lang)}${undoDepth}`
                : t('undo', lang)}
            </button>
          )}
          {remoteLabel && (
            <span className="pill mode" data-testid="remote-sync">
              {remoteLabel}
            </span>
          )}
          {state.phase === 'play' && state.trick.lastCombo && (
            <button
              type="button"
              className="ghost"
              data-testid="last-trick"
              onClick={() => setShowLastTrick((v) => !v)}
            >
              {t('lastTrick', lang)}
            </button>
          )}
          <button type="button" className="ghost" onClick={newDeal}>
            {t('newGame', lang)}
          </button>
          <div className="seed-chip" title={t('dealSeed', lang)}>
            <span className="seed-label">{t('dealSeed', lang)}</span>
            <code data-testid="deal-seed">{state.dealSeed}</code>
            <button type="button" className="ghost seed-btn" onClick={copySeed}>
              {t('copySeed', lang)}
            </button>
            <button
              type="button"
              className="ghost seed-btn"
              onClick={rematchSameSeed}
              title={t('sameSeed', lang)}
            >
              {t('sameSeed', lang)}
            </button>
          </div>
        </div>
        {(seedNote || dailyKey) && (
          <p className="seed-note" role="status" aria-live="polite">
            {dailyKey ? `${t('dailyPlaying', lang)} ${dailyKey} · ` : ''}
            {seedNote}
          </p>
        )}
      </header>

      <main className="table">
        {showCounter && (state.phase === 'play' || state.phase === 'over') && (
          <CardCounter
            hand={state.hands[HUMAN]}
            kitty={state.kitty}
            kittyVisible={kittyVisible}
            playedPile={state.playedPile}
            lang={lang}
          />
        )}

        <div className="opponents">
          <Opponent
            name={seatName(LEFT)}
            role={roleLabel(state, LEFT, lang)}
            roleKind={roleGlyph(state, LEFT)}
            score={sessionScores[LEFT]}
            dealDelta={state.phase === 'over' ? state.scores[LEFT] : null}
            count={state.hands[LEFT].length}
            countLabel={cardsLabel(state.hands[LEFT].length)}
            active={state.turn === LEFT && state.phase !== 'over'}
            holdsLead={leadSeat === LEFT && isFollow}
            played={seatTrick(LEFT)}
            doubleChip={doubleChipFor(state, LEFT, lang)}
            openHand={
              mingPai &&
              state.rules.mingPai &&
              state.bid.landlord === LEFT &&
              (state.phase === 'play' || state.phase === 'double' || state.phase === 'over')
                ? state.hands[LEFT]
                : null
            }
            lang={lang}
            showPassLabel={state.trick.lastPassSeat === LEFT}
            bubble={emoteFor(LEFT)}
          />
          <div className="kitty-block">
            <span className="kitty-label">{t('kitty', lang)}</span>
            <div className="kitty-cards">
              {kittyVisible
                ? state.kitty.map((c) => (
                    <CardView key={c.id} card={c} lang={lang} small />
                  ))
                : [0, 1, 2].map((i) => <CardBack key={i} />)}
            </div>
            {kittyFlash && (
              <p className="kitty-merged" role="status">
                {t('kittyMerged', lang)}
              </p>
            )}
          </div>
          <Opponent
            name={seatName(RIGHT)}
            role={roleLabel(state, RIGHT, lang)}
            roleKind={roleGlyph(state, RIGHT)}
            score={sessionScores[RIGHT]}
            dealDelta={state.phase === 'over' ? state.scores[RIGHT] : null}
            count={state.hands[RIGHT].length}
            countLabel={cardsLabel(state.hands[RIGHT].length)}
            active={state.turn === RIGHT && state.phase !== 'over'}
            holdsLead={leadSeat === RIGHT && isFollow}
            played={seatTrick(RIGHT)}
            doubleChip={doubleChipFor(state, RIGHT, lang)}
            openHand={
              mingPai &&
              state.rules.mingPai &&
              state.bid.landlord === RIGHT &&
              (state.phase === 'play' || state.phase === 'double' || state.phase === 'over')
                ? state.hands[RIGHT]
                : null
            }
            lang={lang}
            showPassLabel={state.trick.lastPassSeat === RIGHT}
            bubble={emoteFor(RIGHT)}
          />
        </div>

        <div className="center-stage">
          {flash && <div className="flash-banner">{flash}</div>}
          <div className="control-strip" aria-live="polite">
            {controlBadge && <span className="control-chip">{controlBadge}</span>}
            <p className="table-hint">{controlStatus}</p>
          </div>
          <div className="sr-live" aria-live="polite">
            {controlStatus}
          </div>
          <div className="tray-label">{t('tableTray', lang)}</div>
          <div
            key={`tray-${trayAnim}`}
            className={`human-play tray-anim ${
              state.trick.lastCombo || state.trick.lastPassSeat !== null || state.turn === HUMAN
                ? 'has-play'
                : ''
            } ${state.turn === HUMAN && state.phase !== 'over' ? 'your-control' : ''} ${
              state.trick.lastCombo?.kind === 'bomb' || state.trick.lastCombo?.kind === 'rocket'
                ? 'bomb-pulse'
                : ''
            } ${flyFrom !== null && !reducedMotion ? `fly-from-${flyFrom}` : ''}`}
          >
            {state.trick.lastCombo?.cards.map((c) => (
              <CardView key={`tray-${c.id}`} card={c} lang={lang} small />
            ))}
            {state.turn === HUMAN && state.phase === 'play' && !state.trick.lastCombo && (
              <span className="pass-tag cue">
                {humanLeading ? t('controlLead', lang) : t('controlFollow', lang)}
              </span>
            )}
          </div>
        </div>

        <section
          id="player-hand"
          className={`player-dock ${state.turn === HUMAN && state.phase !== 'over' ? 'active-dock' : ''}`}
        >
          <div className="player-meta">
            <div
              className={`seat-avatar self ${roleGlyph(state, HUMAN) ?? ''}`}
              aria-hidden
            >
              <span>{seatName(HUMAN).trim().slice(0, 1) || '?'}</span>
              {roleGlyph(state, HUMAN) === 'landlord' && (
                <span className="role-badge crown">♛</span>
              )}
              {roleGlyph(state, HUMAN) === 'farmer' && (
                <span className="role-badge farmer">农</span>
              )}
            </div>
            <strong>{seatName(HUMAN)}</strong>
            <span className="role">{roleLabel(state, HUMAN, lang)}</span>
            <span
              className={`seat-score chip ${sessionScores[HUMAN] >= 0 ? 'up' : 'down'}`}
              title={t('sessionScore', lang)}
            >
              {t('sessionScore', lang)} {formatPts(sessionScores[HUMAN])}
              {state.phase === 'over' && (
                <em className="deal-delta">
                  {' '}
                  ({formatPts(state.scores[HUMAN])})
                </em>
              )}
            </span>
            {state.turn === HUMAN && state.phase !== 'over' && (
              <span className="acting">{t('actingNow', lang)}</span>
            )}
            {leadSeat === HUMAN && isFollow && (
              <span className="holds-lead">{t('holdsLead', lang)}</span>
            )}
            <span className="count">{cardsLabel(state.hands[HUMAN].length)}</span>
            {doubleChipFor(state, HUMAN, lang) && (
              <span
                className={`double-chip ${doubleChipFor(state, HUMAN, lang)!.tone}`}
                data-testid="self-double-chip"
              >
                {doubleChipFor(state, HUMAN, lang)!.label}
              </span>
            )}
          </div>
          {showLastTrick && state.trick.lastCombo && (
            <div className="last-trick-peek" data-testid="last-trick-peek">
              <span className="tool-label">{t('lastTrick', lang)}</span>
              {state.trick.lastCombo.cards.map((c) => (
                <CardView key={`lt-${c.id}`} card={c} lang={lang} small />
              ))}
            </div>
          )}

          <div className="dock-tools" data-testid="dock-tools">
            <div className="tool-block">
              <span className="tool-label">{t('sort', lang)}</span>
              <div className="sort-toggle" role="group" aria-label={t('sort', lang)}>
                <button
                  type="button"
                  className={sortMode === 'rank' ? 'active' : ''}
                  onClick={() => applySort('rank')}
                >
                  {t('sortRank', lang)}
                </button>
                <button
                  type="button"
                  className={sortMode === 'suit' ? 'active' : ''}
                  onClick={() => applySort('suit')}
                >
                  {t('sortSuit', lang)}
                </button>
              </div>
            </div>
            <div className="tool-block">
              <span className="tool-label">{t('groupCards', lang)}</span>
              <div className="group-bar" role="group" aria-label={t('groupCards', lang)}>
                <button
                  type="button"
                  className="group-btn"
                  disabled={!canGroup}
                  onClick={onGroup}
                  title={t('groupHint', lang)}
                >
                  {t('groupCards', lang)}
                </button>
                <button
                  type="button"
                  className="group-btn"
                  disabled={!canUngroup}
                  onClick={onUngroup}
                >
                  {t('ungroupCards', lang)}
                </button>
                <button
                  type="button"
                  className="group-btn"
                  disabled={!canMoveGroup}
                  onClick={() => onMoveGroup(-1)}
                >
                  {t('groupLeft', lang)}
                </button>
                <button
                  type="button"
                  className="group-btn"
                  disabled={!canMoveGroup}
                  onClick={() => onMoveGroup(1)}
                >
                  {t('groupRight', lang)}
                </button>
              </div>
            </div>
            <div className="tool-block">
              <span className="tool-label">{t('emotes', lang)}</span>
              <div className="emote-bar" role="group" aria-label={t('emotes', lang)}>
                {EMOTES.map((e) => (
                  <button
                    key={e.id}
                    type="button"
                    className="emote-btn"
                    title={lang === 'zh' ? e.zh : e.en}
                    onClick={() => fireEmote(e.id)}
                  >
                    <span aria-hidden>{e.glyph}</span>
                    <span className="emote-caption">{lang === 'zh' ? e.zh : e.en}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {emoteFor(HUMAN) && (
            <div className="emote-bubble self" aria-live="polite">
              <span className="glyph">{emoteFor(HUMAN)!.emote.glyph}</span>
              <span>{lang === 'zh' ? emoteFor(HUMAN)!.emote.zh : emoteFor(HUMAN)!.emote.en}</span>
            </div>
          )}

          <HandFan
            segments={handSegments}
            selected={selected}
            lang={lang}
            onToggle={toggleCard}
            onSelectIds={(ids) => setSelected(new Set(ids))}
            dragSelect={dragSelect}
            interactive={state.phase !== 'over'}
          />

          <p className={`selection-label ${selected.size === 0 ? 'is-empty' : ''}`}>
            {selected.size > 0
              ? `${t('selection', lang)}${
                  selectionCombo
                    ? ` · ${comboKindLabel(selectionCombo.kind, lang)}`
                    : err
                      ? ` · ${err}`
                      : ''
                }`
              : '\u00a0'}
          </p>

          <div className="controls" aria-hidden={state.phase === 'over'}>
            {/* Always reserve the same control footprint so the dock doesn't jump on AI turns */}
            {state.phase === 'double' && (
              <>
                <button
                  type="button"
                  className="primary"
                  disabled={state.turn !== HUMAN}
                  onClick={() => onDouble('double')}
                  data-testid="btn-double"
                >
                  {t('double', lang)}
                </button>
                <button
                  type="button"
                  className="secondary"
                  disabled={state.turn !== HUMAN}
                  onClick={() => onDouble('pass_double')}
                >
                  {t('passDouble', lang)}
                </button>
              </>
            )}
            {(state.phase === 'call' || state.phase === 'grab') && (
              <>
                {state.phase === 'call' ? (
                  <>
                    <button
                      type="button"
                      className="primary"
                      disabled={state.turn !== HUMAN}
                      onClick={() => onBid('call')}
                    >
                      {t('call', lang)}
                    </button>
                    <button
                      type="button"
                      className="secondary"
                      disabled={state.turn !== HUMAN}
                      onClick={() => onBid('pass_call')}
                    >
                      {t('passCall', lang)}
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      className="primary"
                      disabled={state.turn !== HUMAN || state.bid.passedCall.includes(HUMAN)}
                      onClick={() => onBid('grab')}
                    >
                      {t('grab', lang)}
                    </button>
                    <button
                      type="button"
                      className="secondary"
                      disabled={state.turn !== HUMAN}
                      onClick={() => onBid('pass_grab')}
                    >
                      {t('passGrab', lang)}
                    </button>
                  </>
                )}
              </>
            )}

            {(state.phase === 'play' || state.phase === 'over') && (
              <>
                <button
                  type="button"
                  className="ghost"
                  disabled={state.turn !== HUMAN || state.phase !== 'play'}
                  onClick={() => setSelected(new Set())}
                >
                  {t('clear', lang)}
                </button>
                <button
                  type="button"
                  className="ghost"
                  disabled={state.turn !== HUMAN || state.phase !== 'play'}
                  onClick={onHint}
                  title={t('hintSelectsOnly', lang)}
                >
                  {t('hint', lang)}
                </button>
                <button
                  type="button"
                  className="secondary"
                  disabled={state.turn !== HUMAN || state.phase !== 'play' || humanLeading}
                  onClick={onPass}
                >
                  {t('pass', lang)}
                </button>
                <button
                  type="button"
                  className="primary"
                  disabled={state.turn !== HUMAN || state.phase !== 'play' || !canPlay}
                  onClick={onPlay}
                >
                  {t('play', lang)}
                </button>
              </>
            )}
          </div>
          <div className="status-slot" role="status" aria-live="polite">
            {hintEmpty && state.turn === HUMAN ? (
              <p className="illegal">{reasonLine || t('noHint', lang)}</p>
            ) : state.phase === 'play' && state.turn === HUMAN && reasonLine ? (
              <p className="hint-note">{reasonLine}</p>
            ) : (
              <p className="status-placeholder" aria-hidden>
                &nbsp;
              </p>
            )}
          </div>
        </section>
      </main>

      {state.phase === 'over' && state.winner !== null && (
        <div className="modal-backdrop" role="dialog" aria-modal>
          <div className="modal">
            <h2 data-testid="winner-line">
              {formatWinnerLine(
                seatName(state.winner),
                state.landlordWon ? 'landlord' : 'farmer',
                lang,
              )}
            </h2>
            {state.spring === 'spring' && <p className="spring">{t('spring', lang)}</p>}
            {state.spring === 'anti' && <p className="spring">{t('antiSpring', lang)}</p>}
            <ul className="score-break">
              <li>
                {t('scoreBase', lang)} ×1
              </li>
              <li>
                {t('scoreGrabs', lang)} ×{Math.pow(2, state.grabCount)} ({state.grabCount})
              </li>
              <li>
                {t('scoreBombs', lang)} ×{Math.pow(2, state.bombsPlayed)} ({state.bombsPlayed})
              </li>
              {state.spring !== 'none' && (
                <li>
                  {t('scoreSpring', lang)} ×2
                </li>
              )}
              <li>
                <strong>
                  {t('multiplier', lang)} ×{state.multiplier} · {t('dealDelta', lang)}{' '}
                  {formatPts(state.scores[HUMAN])}
                </strong>
              </li>
              <li>
                {([0, 1, 2] as Seat[]).map((s) => (
                  <span key={s} className="score-seat-row">
                    {seatName(s)} {formatPts(sessionScores[s])}
                    {s < 2 ? ' · ' : ''}
                  </span>
                ))}
              </li>
            </ul>
            <div className="modal-actions">
              {dailyKey && (
                <button type="button" className="secondary" onClick={shareDailyResult}>
                  {t('shareResult', lang)}
                </button>
              )}
              <button type="button" className="secondary" onClick={rematchSameSeed}>
                {t('sameSeed', lang)}
              </button>
              <button type="button" className="primary" onClick={() => startDeal()}>
                {t('rematch', lang)}
              </button>
            </div>
            {shareNote && <p className="seed-note">{shareNote}</p>}
          </div>
        </div>
      )}

      {panel !== 'none' && (
        <div className="modal-backdrop" onClick={() => setPanel('none')}>
          <div
            className={`modal panel ${panel === 'rules' || panel === 'lobby' ? 'panel-wide' : ''}`}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal
          >
            {panel === 'settings' && (
              <SettingsPanel
                lang={lang}
                difficulty={difficulty}
                sortMode={sortMode}
                showCounter={showCounter}
                sound={sound}
                theme={theme}
                reducedMotion={reducedMotion}
                highContrast={highContrast}
                keyboardShortcuts={keyboardShortcuts}
                aiPace={aiPace}
                seatNames={seatNames}
                trayOnlyPlays={trayOnlyPlays}
                practiceMode={practiceMode}
                networkLatencyMs={networkLatencyMs}
                allowDouble={allowDouble}
                mingPai={mingPai}
                voiceCallouts={voiceCallouts}
                dragSelect={dragSelect}
                onLang={setLang}
                onDifficulty={setDifficulty}
                onSortMode={(m) => applySort(m)}
                onShowCounter={setShowCounter}
                onSound={setSound}
                onTheme={setTheme}
                onReducedMotion={setReducedMotion}
                onHighContrast={setHighContrast}
                onKeyboardShortcuts={setKeyboardShortcuts}
                onAiPace={setAiPace}
                onSeatNames={setSeatNames}
                onTrayOnlyPlays={setTrayOnlyPlays}
                onPracticeMode={setPracticeMode}
                onNetworkLatencyMs={setNetworkLatencyMs}
                onAllowDouble={setAllowDouble}
                onMingPai={setMingPai}
                onVoiceCallouts={setVoiceCallouts}
                onDragSelect={setDragSelect}
                onResetScores={() => setSessionScores(resetSessionScores().scores)}
                onOpenRules={() => setPanel('rules')}
                onReplayTutorial={replayTutorial}
                onDaily={startDaily}
                onLobby={() => setPanel('lobby')}
                onClose={() => setPanel('none')}
              />
            )}
            {panel === 'lobby' && (
              <LobbyPanel
                lang={lang}
                playerName={seatNames[0]}
                difficulty={difficulty}
                onClose={() => setPanel('none')}
                onStarted={({ seed, remote }) => {
                  setPanel('none')
                  remoteRef.current?.close()
                  remoteRef.current = null
                  setRemoteLabel(null)
                  if (remote) {
                    remoteRef.current = createRemoteSession({
                      client: remote.client,
                      role: remote.role,
                      seat: remote.seat,
                      code: remote.code,
                      onState: (next) => {
                        if (remote.role === 'guest') setState(next)
                      },
                      onIntent: (seat, intent) => {
                        if (remote.role !== 'host') return
                        setState((s) => {
                          try {
                            const next = applySeatIntent(s, seat, intent as SeatIntent)
                            remoteRef.current?.publish(next)
                            return next
                          } catch {
                            return s
                          }
                        })
                      },
                    })
                    setRemoteLabel(
                      remote.role === 'host'
                        ? t('remoteSync', lang)
                        : lang === 'zh'
                          ? '客机同步'
                          : 'Guest sync',
                    )
                  }
                  startDeal(seed)
                  setSeedNote(
                    lang === 'zh' ? `大厅开局 · 种子 ${seed}` : `Lobby deal · seed ${seed}`,
                  )
                }}
              />
            )}
            {panel === 'rules' && (
              <RulesPanel lang={lang} onClose={() => setPanel('none')} />
            )}
            {panel === 'history' && (
              <>
                <h2>{t('history', lang)}</h2>
                {history.length === 0 ? (
                  <p className="muted">{t('emptyHistory', lang)}</p>
                ) : (
                  <>
                    <div className="stats-strip" data-testid="history-stats">
                      <strong>{t('statsSummary', lang)}</strong>
                      <span>
                        {t('statsWins', lang)} {historyStats.wins} · {t('statsLosses', lang)}{' '}
                        {historyStats.losses}
                      </span>
                      <span>
                        {t('statsStreak', lang)} {historyStats.currentStreak} ·{' '}
                        {t('statsBest', lang)} {historyStats.bestStreak}
                      </span>
                      <span>
                        {t('statsLandlord', lang)} {historyStats.landlordWins}/
                        {historyStats.landlordGames}
                      </span>
                    </div>
                    <ul className="history-list">
                      {history.map((h) => (
                        <li key={h.id}>
                          <span>
                            {h.humanWasLandlord ? t('landlord', lang) : t('farmer', lang)} · ×
                            {h.multiplier}
                            {h.spring !== 'none'
                              ? ` · ${h.spring === 'spring' ? t('spring', lang) : t('antiSpring', lang)}`
                              : ''}
                            {h.dealSeed != null ? ` · #${h.dealSeed}` : ''}
                          </span>
                          <span className="history-actions">
                            {h.dealSeed != null && (
                              <button
                                type="button"
                                className="ghost seed-btn"
                                onClick={() => {
                                  setPanel('none')
                                  startDeal(h.dealSeed)
                                }}
                              >
                                {t('sameSeed', lang)}
                              </button>
                            )}
                            <strong className={h.humanScore >= 0 ? 'win' : 'loss'}>
                              {h.humanScore >= 0 ? '+' : ''}
                              {h.humanScore}
                            </strong>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                <div className="settings-actions">
                  {history.length > 0 && (
                    <button
                      type="button"
                      className="ghost"
                      onClick={() => setHistory(clearHistory())}
                    >
                      {t('clearHistory', lang)}
                    </button>
                  )}
                  <button type="button" className="secondary" onClick={() => setPanel('none')}>
                    {t('close', lang)}
                  </button>
                </div>
                <div className="seed-load">
                  <label className="field">
                    <span>{t('loadSeed', lang)}</span>
                    <input
                      value={seedInput}
                      onChange={(e) => setSeedInput(e.target.value)}
                      inputMode="numeric"
                      placeholder="e.g. 42"
                    />
                  </label>
                  <button type="button" className="secondary" onClick={loadSeedDeal}>
                    {t('loadSeed', lang)}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {showTutorial && (
        <Tutorial
          lang={lang}
          step={tutorialStep}
          onBack={() => setTutorialStep((s) => Math.max(0, s - 1))}
          onSkip={finishTutorial}
          onNext={() => {
            if (tutorialStep >= TUTORIAL_STEPS.length - 1) finishTutorial()
            else setTutorialStep((s) => s + 1)
          }}
        />
      )}
    </div>
  )
}

function doubleChipFor(
  state: GameState,
  seat: Seat,
  lang: Lang,
): { label: string; tone: 'yes' | 'no' | 'wait' } | null {
  if (state.phase !== 'double' && !(state.phase === 'play' && state.doubleDone.length > 0)) {
    return null
  }
  if (!state.rules.allowDouble) return null
  if (!state.doubleDone.includes(seat)) {
    if (state.phase !== 'double') return null
    return { label: t('waitingDouble', lang), tone: 'wait' }
  }
  return state.doubled[seat]
    ? { label: t('doubledChip', lang), tone: 'yes' }
    : { label: t('noDoubleChip', lang), tone: 'no' }
}

function Opponent({
  name,
  role,
  roleKind,
  score,
  dealDelta,
  count,
  countLabel,
  active,
  holdsLead,
  played,
  doubleChip,
  openHand,
  lang,
  showPassLabel,
  bubble,
}: {
  name: string
  role: string
  roleKind: 'landlord' | 'farmer' | null
  score: number
  dealDelta: number | null
  count: number
  countLabel: string
  active: boolean
  holdsLead?: boolean
  played: Card[] | null
  doubleChip?: { label: string; tone: 'yes' | 'no' | 'wait' } | null
  openHand?: Card[] | null
  lang: Lang
  showPassLabel?: boolean
  bubble?: SeatEmote
}) {
  const pts = `${score >= 0 ? '+' : ''}${score}`
  return (
    <div
      className={`opponent ${active ? 'active' : ''} ${holdsLead ? 'holds-lead' : ''} ${count > 0 && count <= 2 ? 'near-out' : ''}`}
    >
      {bubble && (
        <div className="emote-bubble" aria-live="polite">
          <span className="glyph">{bubble.emote.glyph}</span>
          <span>{lang === 'zh' ? bubble.emote.zh : bubble.emote.en}</span>
        </div>
      )}
      <div className="opp-head">
        <div className={`seat-avatar ${roleKind ?? ''}`} aria-hidden>
          <span>{name.trim().slice(0, 1) || '?'}</span>
          {roleKind === 'landlord' && <span className="role-badge crown">♛</span>}
          {roleKind === 'farmer' && <span className="role-badge farmer">农</span>}
        </div>
        <div className="seat-copy">
          <div className="seat-name-row">
            <strong>{name}</strong>
            {role && <span className={`role ${role ? 'has-role' : ''}`}>{role}</span>}
            {doubleChip && (
              <span className={`double-chip ${doubleChip.tone}`} data-testid="double-chip">
                {doubleChip.label}
              </span>
            )}
            {active && <span className="acting">{t('actingNow', lang)}</span>}
            {holdsLead && !active && <span className="holds-lead-tag">{t('holdsLead', lang)}</span>}
          </div>
          <div className="seat-meta-row">
            <span className={`seat-score chip ${score >= 0 ? 'up' : 'down'}`}>
              {pts}
              {dealDelta != null && (
                <em className="deal-delta">
                  {' '}
                  ({dealDelta >= 0 ? '+' : ''}
                  {dealDelta})
                </em>
              )}
            </span>
            <span className="count">{countLabel}</span>
          </div>
        </div>
      </div>
      {count > 0 && count <= 2 && <div className="near-banner">{t('nearOut', lang)}</div>}
      <div className="opp-backs">
        {openHand && openHand.length > 0
          ? openHand.slice(0, 12).map((c) => (
              <CardView key={`oh-${c.id}`} card={c} lang={lang} small />
            ))
          : Array.from({ length: Math.min(count, 10) }).map((_, i) => (
              <CardBack key={i} />
            ))}
        {!openHand && count > 10 && <span className="more">+{count - 10}</span>}
        {openHand && openHand.length > 12 && (
          <span className="more">+{openHand.length - 12}</span>
        )}
      </div>
      <div className="opp-play">
        {played?.map((c) => (
          <CardView key={c.id} card={c} lang={lang} small />
        ))}
        {showPassLabel && !played && <span className="pass-tag">{t('pass', lang)}</span>}
      </div>
    </div>
  )
}
