# Sideline

A phone-friendly web app that helps youth soccer coaches plan the week and run the
game.

- **Game day:** fair timed substitutions, live score and stats
- **Schedule:** import a league calendar (.ics) or spreadsheet (.csv)
- **Practice:** build a plan from a drill library, then run it with a timer
- **Tactics:** a drag-and-draw board with ready-made plays
- **Team:** roster, family contacts, snack turns, season stats and notes

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000. Data is kept in `.data/`, so there is no database to
install. Only one copy of the app can use that folder at a time.

| Command | What it does |
|---|---|
| `npm test` | Unit and database tests |
| `npm run typecheck` / `npm run lint` | Static checks |
| `npm run build` then `npm start` | Production build, including offline reload |
| `npm run db:generate` | Create a migration after editing `src/db/schema.ts` |

## How it works

**Built with** TypeScript, Next.js, React, PostgreSQL (PGlite) with Drizzle, Zod,
Tailwind CSS, ical.js and Vitest.

### A game is a list of events
Kick-off, substitutions and goals are stored in an append-only log
(`src/lib/game/events.ts`). `foldGame` in `state.ts` replays it to work out the
clock, score, minutes and stats. Nothing derived can drift out of step, and undo
is one more event: replaying without the mistake corrects everyone's minutes.

### Substitutions stay fair
At each window, the players with the fewest minutes replace those with the most
(`substitutions.ts`). When every window is used, no two outfield players are ever
more than one interval apart:

- Say the gap before a window is at most one interval, *I*.
- Only the least-played players gain *I* next, so nobody already ahead pulls away.
- The gap after the window is therefore still at most *I*.

A test checks this across every format and squad size. The goalkeeper is left out
until the coach changes them. Late arrivals and skipped changes can widen the gap,
and the planner then works to close it.

### Games survive a lost signal
Each tap is saved on the device before it is sent (`store.ts`). Unsent events are
retried, and each has an ID created on the device, so the server can safely ignore
duplicates. A service worker keeps game and practice pages available for a reload.

### Importing a schedule twice is safe
Files are read in the browser, which knows the coach's time zone, and shown for
checking before anything is saved (`src/lib/schedule/`). Each event gets a stable
key, from the calendar's own ID or from its date and opponent. A second import
updates matching events and keeps snack turns. A spreadsheet game that moves to
another date counts as a new event, because nothing else identifies it.

### Snack turns are shared out
Open games go to the families with the fewest turns, counting turns already
booked later in the season (`src/lib/snacks.ts`).

## Limits

- **No login yet.** The server only accepts connections from this computer. Add
  accounts before putting it online, because it stores children's names and
  family contacts.
- One device should run a given game at a time.
- Events removed from a league calendar are not removed here.

## Next

1. Accounts, assistant coaches and private skill ratings
2. Continuous integration and deployment
