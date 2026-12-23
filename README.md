# Dou Di Zhu: Fight the Landlord Against the Computer

A bilingual (English / 简体中文) version of **Dou Di Zhu (斗地主)**, China's favourite card game.
One landlord plays alone against two farmers, and the first empty hand wins. You play against two
computer players, entirely in the browser.

*Linden Wang · 2026*

**Play:** https://lindenwang1.github.io/doudizhu/

![A hand in progress: the player is a farmer holding a long straight](docs/table.png)

## The Computer Players

Each level beats the one below it. In every test one player of the first level sits with two of the
second, and each deal is played from all three seats so nobody gets luckier cards. Points are the
average per deal before doubling, where 0 is even.

| Matchup | Points per deal | Hands won | Deals |
| --- | --- | --- | --- |
| Normal against two Easy | +0.78 ± 0.06 | 77% | 400 |
| Hard against two Normal | +0.30 ± 0.10 | 54% | 240 |

Two sides of equal strength win about 47% of hands from one seat, because landlords and farmers don't
win equally often.

- **Easy** plays the lowest cards it can and slips up now and then.
- **Normal** splits its hand into the fewest plays it can and helps its partner go out.
- **Hard** guesses at the hidden cards many times and plays each guess out before it chooses.

No level looks at cards it shouldn't see. Try a matchup with `npm run arena -- normal easy 400`.

## What's in It

- Hints, take backs, a card counter and tips that appear as you need them.
- Pick cards by tapping, dragging across them or from the keyboard, and group them as you like.
- A daily deal that is the same for everyone. Your first try counts.
- Deal numbers, so a friend can play the same cards.
- Three cloth colours, high contrast, reduced motion, sounds and spoken plays.
- Your hand, scores and record stay in your browser.

The rules are in [docs/rules.md](docs/rules.md). Online rooms with friends are planned. The prototype
in `src/match` and `server` isn't connected to the game yet.

## Quick Start

```bash
npm install
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm test` | Runs every test |
| `npm run lint` | Lints, with a complexity limit of 10 per function |
| `npm run build` | Checks types and builds to `dist` |
| `npm run arena -- hard normal 20` | Plays two computer levels against each other |

## Layout

| Folder | What's there |
| --- | --- |
| `src/engine` | The rules, with no interface code. The website uses a copy of it. |
| `src/ai` | The three computer levels and hints |
| `src/game` | The table's state, settings, history, daily deal and sound |
| `src/ui` | Screens, cards and artwork |
| `src/i18n` | All text in both languages |

## License

[MIT](LICENSE)
