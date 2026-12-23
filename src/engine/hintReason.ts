import type { Lang } from '../i18n'
import { comboKindLabel, primaryCombo } from './combo'
import { legalMoves } from './moves'
import type { Card, Combo, GameState, Seat } from './types'

export type HintReasonCode =
  | 'lead'
  | 'beat'
  | 'cycle'
  | 'nothing_beats'
  | 'need_same_shape'
  | 'need_higher'
  | 'bomb_or_pass'
  | 'illegal_selection'
  | 'empty_selection'

/** Why hint / pass is the right move, or why current selection fails. */
export function hintReason(
  state: GameState,
  seat: Seat,
  selected: Card[],
  lang: Lang,
): string {
  const prev = state.trick.lastCombo
  const moves = legalMoves(state.hands[seat], prev)

  if (!prev) {
    if (selected.length === 0) {
      return lang === 'zh' ? '你领出 · 任选合法牌型' : 'Your lead — pick any legal combo'
    }
    const combo = primaryCombo(selected)
    if (!combo) {
      return lang === 'zh' ? '已选不是合法牌型' : 'Selection is not a legal combo'
    }
    return lang === 'zh'
      ? `可出：${comboKindLabel(combo.kind, lang)}`
      : `Ready: ${comboKindLabel(combo.kind, lang)}`
  }

  if (moves.length === 0) {
    return describeCannotBeat(prev, lang)
  }

  if (selected.length === 0) {
    return lang === 'zh'
      ? `需压过${comboKindLabel(prev.kind, lang)} · 提示可循环`
      : `Beat ${comboKindLabel(prev.kind, lang)} — Hint cycles options`
  }

  const combo = primaryCombo(selected)
  if (!combo) {
    return lang === 'zh' ? '已选不是合法牌型' : 'Selection is not a legal combo'
  }

  const ok = moves.some(
    (m) =>
      m.kind === combo.kind &&
      m.weight === combo.weight &&
      m.cards.length === combo.cards.length &&
      sameIds(m, combo),
  )
  if (ok) {
    return lang === 'zh'
      ? `可压：${comboKindLabel(combo.kind, lang)}`
      : `Beats table: ${comboKindLabel(combo.kind, lang)}`
  }

  if (combo.kind === 'bomb' || combo.kind === 'rocket') {
    return lang === 'zh' ? '炸弹/火箭可压过' : 'Bomb/rocket can beat this'
  }

  if (combo.kind !== prev.kind || combo.length !== prev.length) {
    return lang === 'zh'
      ? `需同牌型（${comboKindLabel(prev.kind, lang)}）或炸弹`
      : `Need same shape (${comboKindLabel(prev.kind, lang)}) or a bomb`
  }

  if (combo.weight <= prev.weight) {
    return lang === 'zh' ? '点数不够大' : 'Not high enough to beat'
  }

  return lang === 'zh' ? '压不过桌面牌' : 'Does not beat the table'
}

function sameIds(a: Combo, b: Combo): boolean {
  const ids = new Set(a.cards.map((c) => c.id))
  return b.cards.every((c) => ids.has(c.id))
}

function describeCannotBeat(prev: Combo, lang: Lang): string {
  if (prev.kind === 'rocket') {
    return lang === 'zh' ? '火箭最大 · 只能不出' : 'Rocket is unbeatable — pass'
  }
  if (prev.kind === 'bomb') {
    return lang === 'zh'
      ? '没有更大的炸弹/火箭 · 请不出'
      : 'No bigger bomb/rocket — pass'
  }
  return lang === 'zh'
    ? `压不过${comboKindLabel(prev.kind, lang)} · 请不出`
    : `Nothing beats ${comboKindLabel(prev.kind, lang)} — pass`
}
