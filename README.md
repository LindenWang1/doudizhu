# 斗地主 · Dou Di Zhu

Single-player Fight the Landlord (human vs 2 AI) — classic mainland **叫地主 / 抢地主** rules.

## Stack

- Vite + React + TypeScript
- Pure game engine in `src/engine/` (seat-based state)
- Match layer in `src/match/` — seat adapters, turn channel, wire snapshots (SP today; online-ready shape)
- UI in `src/ui/` + `App.tsx`

## Scripts

```bash
npm install
npm run dev
npm test
npm run build
npm run preview
```

## Settings (localStorage `ddz-settings-v1`)

| Key | Notes |
|-----|--------|
| `lang` | `zh` / `en` |
| `difficulty` | `easy` / `normal` / `hard` |
| `aiPace` | `slow` / `normal` / `fast` — AI think/play delay |
| `sortMode` | default 理牌 |
| `showCounter` | 记牌 strip |
| `sound` | Web Audio cues |
| `theme` | `teal` / `dusk` / `crimson` |
| `reducedMotion` / `highContrast` / `keyboardShortcuts` | a11y |
| `tutorialDone` | first-run tour |

**Removed:** `autoPass` — pass is always manual (`不出`) so having no legal beat is never leaked.

## Match / future multiplayer

- `SeatAdapter` — human | ai | remote
- `TurnChannel` — publish wire state / submit intents (`MemoryTurnChannel` for local)
- `WireGameState` / `publicView` — serializable snapshots + fog-of-war
- `createMatchHost` — `applyHumanIntent` + `stepAi`

No network stack yet; SP+AI uses the same host path.

## Rules

See project store doc `docs/dou-di-zhu-rules.md` (call-and-grab classic; no 癞子 / 明牌 in v1).
