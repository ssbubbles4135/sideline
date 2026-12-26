# Sideline

A phone-friendly web app that helps youth soccer coaches run a game: fair timed
substitutions, live stats, rosters with family contacts, and notes.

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
Tailwind CSS and Vitest.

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
duplicates. A service worker keeps the game page available for a reload.

## Limits

- **No login yet.** The server only accepts connections from this computer. Add
  accounts before putting it online, because it stores children's names and
  family contacts.
- One device should run a given game at a time.

## Next

1. Schedule import, practice mode, tactics board and snack list
2. Accounts, assistant coaches and private skill ratings
3. Continuous integration and deployment
