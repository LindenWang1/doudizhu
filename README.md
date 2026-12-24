# Dou Di Zhu: Fight the Landlord

A bilingual (English / 简体中文) version of **Dou Di Zhu (斗地主)**, China's favourite card game.
One landlord plays alone against two farmers, and the first empty hand wins. Play
against two computer players in the browser, or open a room and play with friends.

*Linden Wang · 2026*

**Play:** https://lindenwang1.github.io/doudizhu/

![A hand in progress: the player has just beaten two plays with three queens and a four](docs/table.png)

## The Computer Players

Each level beats the one below it. In every test one player of the first level sits with two of the
second, and each deal is played from all three seats so nobody gets luckier cards. Points are the
average per deal before doubling, where 0 is even.

| Matchup | Points per deal | Hands won | Deals |
| --- | --- | --- | --- |
| Normal against two Easy | +0.86 ± 0.04 | 81% | 1,000 |
| Hard against two Normal | +0.25 ± 0.10 | 51% | 240 |

Two sides of equal strength win about 47% of hands from one seat, because landlords and farmers don't
win equally often.

- **Easy** plays the lowest cards it can and slips up now and then.
- **Normal** splits its hand into the fewest plays it can and helps its partner go out.
  Near the end it spots any win that nobody can stop.
- **Hard** guesses at the hidden cards many times and plays each guess out before it chooses.

No level looks at cards it shouldn't see. Try a matchup with `npm run arena -- normal easy 400`.

## What's in It

- A first hand that teaches the game as you play it, with every turn explained.
- 24 endgame puzzles with every card face up. Each has exactly one winning first play, and the tests prove it.
- A papercut village at night, characters who react to the play, and a lantern that lights each time the stake doubles.
- Hints, take backs, a card counter and tips that appear as you need them.
- One tap lifts a whole answer to the play on the table. Keep tapping the same rank to build a bomb. You can also pick cards by tapping them one by one, dragging across them or from the keyboard, and group them as you like.
- A daily deal that is the same for everyone. Your first try counts, and leaving doesn't get you another.
- Deal numbers, so a friend can play the same cards.
- Add `?lang=zh` or `?lang=en` to the address to choose the language in a link.
- Three cloth colours, high contrast, reduced motion, sounds and spoken plays.
- After the first visit, practice hands and puzzles work without a connection, and you can add the game to your home screen.
- Your hand, scores and record stay in your browser.

The rules are in [docs/rules.md](docs/rules.md).

## Playing with Friends

One player opens a room and sends the link. Computer players can fill the empty seats, and a friend who
arrives late takes over from one, along with its cards and its points. If someone drops out, the computer plays their cards until they're back.

The room server holds the cards. It shuffles with secure random numbers, checks every move against the
rules and sends each player only their own hand, so a changed browser can't peek or cheat. It hangs up on connections that flood it or
never say who they are, and asks pages from an older version to reload.

When you change the messages in `src/online/protocol.ts`, raise `PROTOCOL`. When you change the shape of a
stored `Room`, raise `ROOM_FORMAT`.

The server is a Cloudflare Worker with one Durable Object per room, and it fits the free plan. To run your
own:

1. Put your game's address in `GAME_ORIGINS` in `wrangler.toml`.
2. Run `npx wrangler login`, then `npm run rooms:deploy`. It prints the server's address.
3. In the GitHub repo, open Settings, Secrets and variables, Actions, Variables. Add `ROOMS_URL` with that
   address, then run the "website" workflow again.

Until `ROOMS_URL` is set, the published game leaves out the "Play with friends" button.

## Quick Start

```bash
npm install
npm run dev
npm run rooms   # in a second terminal, only for online rooms
```

| Command | What it does |
| --- | --- |
| `npm test` | Runs every test |
| `npm run lint` | Lints, with a complexity limit of 10 per function |
| `npm run build` | Checks types and builds to `dist` |
| `npm run rooms:check` | Plays a hand on a running room server and tries to cheat |
| `npm run arena -- hard normal 20` | Plays two computer levels against each other |
| `npm run endgames -- 7 6 3 50` | Looks for new puzzles: your cards, each farmer's cards, how deep, how many seconds |

## Layout

| Folder | What's there |
| --- | --- |
| `src/engine` | The rules, with no interface code. The website uses a copy of it. |
| `src/ai` | The three computer levels, hints and the endgame solver |
| `src/game` | The table's state, settings, history, daily deal, puzzles and sound |
| `src/online` | Room rules, messages and the connection to a room |
| `offline` | Saves a copy of each build on the player's device, with only the font pieces the game uses |
| `server` | The Cloudflare Worker that runs the rooms |
| `src/ui` | Screens, cards and artwork |
| `src/i18n` | All text in both languages |

## License

[MIT](LICENSE)
