# CineMatch

**Tinder for movies, for two.** Two friends open a session, swipe on films picked for *both* of their tastes, and stop at three mutual likes — the podium. It ends the "what should we watch tonight?" deadlock with semantic similarity over what each person actually loves, not genre tags.

<p align="center">
  <img src="docs/assets/demo.gif" alt="Two phones side by side: one user invites the other, both swipe, three matches fill the podium" width="560" />
</p>

<p align="center">
  <img src="docs/assets/invite.png" alt="Incoming invite on the home screen" width="200" />
  <img src="docs/assets/deck.png" alt="Swipe deck with poster, year and synopsis" width="200" />
  <img src="docs/assets/match.png" alt="It's a match banner" width="200" />
  <img src="docs/assets/podium.png" alt="Podium with three films" width="200" />
</p>

> **Heads up to AI agents:** read [CLAUDE.md](CLAUDE.md) first. Project conventions and the docs index live there.

## How the match works

1. **Every film becomes a vector.** A worker pulls films from TMDB and sends each synopsis to a FastAPI service running Sentence-BERT (`all-MiniLM-L6-v2`). The 384-dim embedding lands in Postgres via **pgvector**, behind an HNSW index.
2. **Every user becomes a vector.** Their Letterboxd favorites and recent high-rated diary entries are averaged, favorites weighted higher and only the most recent diary entries counted.
3. **The session looks between the two.** The midpoint of both taste vectors drives a cosine kNN query (`embedding <=> midpoint`). Movies already swiped, disliked recently (15-day cooldown) or already watched are filtered out.
4. **Swipes go over WebSocket.** When both like the same film it's a match; three matches complete the podium for both phones in real time.
5. **The podium says where to watch.** Each film shows the streaming services carrying it in your country (TMDB watch providers, data by JustWatch), with a tap through to the service.

With Ana (sci-fi favorites) and Bruno (drama favorites), the podium lands on *Interstellar*, *Inception* and *The Matrix* — the films that sit between them.

Details and tunables: [docs/05-match-algorithm.md](docs/05-match-algorithm.md), [`match.config.ts`](apps/api/src/config/match.config.ts).

## Architecture

```mermaid
flowchart LR
  app["Expo app<br/>(iOS · Android · web)"] -- REST + WebSocket --> api["NestJS API<br/>+ /match gateway"]
  api -- Prisma + kNN --> pg[("Postgres<br/>+ pgvector")]
  api -- enqueue --> redis[("Redis<br/>Bull queues")]
  redis --> worker["NestJS worker"]
  worker -- scrape --> lb["Letterboxd"]
  worker -- metadata --> tmdb["TMDB"]
  worker -- synopsis --> ml["FastAPI<br/>SBERT"]
  worker -- embeddings --> pg
```

| Path | What it is |
|---|---|
| `apps/api` | NestJS REST API (auth, friends, profile, sessions) and the raw `ws` gateway at `/match` |
| `apps/worker` | Bull consumers: Letterboxd sync, TMDB discovery, embedding |
| `apps/ml` | FastAPI service that turns text into SBERT embeddings |
| `apps/mobile` | Expo SDK 58 / React Native app (Expo Router, React Query, Reanimated): friend search and share links, push notifications, password reset |
| `packages/database` | Prisma schema, migrations (incl. the raw-SQL HNSW index) and the demo seed |
| `e2e` | Playwright tests that drive two browsers through a full session |

Architecture rationale (pt-BR): [docs/02-architecture.md](docs/02-architecture.md).

## Run it locally

Requires Docker, Node 20+ and a free [TMDB API key](https://www.themoviedb.org/settings/api).

```bash
cp .env.example .env            # then set TMDB_API_KEY
npm install --legacy-peer-deps
docker compose up -d --build    # postgres, redis, ml, api (:3001), worker
```

Apply migrations, load the catalogue (≈200 films; the worker embeds them in the background) and create the demo users:

```bash
cd packages/database
DATABASE_URL=postgresql://cinematch:cinematch@localhost:5432/cinematch npx prisma migrate deploy
curl -X POST localhost:3001/dev/tmdb/populate -H 'content-type: application/json' \
  -d '{"trendingPages": 5, "popularPages": 5}'
DATABASE_URL=postgresql://cinematch:cinematch@localhost:5432/cinematch node prisma/seed.js
```

Start the app and scan the QR code with Expo Go, or press `w` for the web build:

```bash
cd apps/mobile && npx expo start --lan
```

The app finds the API on the same host as the Expo dev server, so it works from a phone on the same Wi-Fi with no config. Log in with **Use demo account**:

| Account | Password | Taste |
|---|---|---|
| `demo1@cinematch.dev` (Ana) | `cinematch-demo` | sci-fi |
| `demo2@cinematch.dev` (Bruno) | `cinematch-demo` | drama |

They are already friends: log one in on the phone and the other on the web, then tap the friend's name to start a session.

> The `/dev/*` endpoints only exist when `NODE_ENV` isn't `production`.

## Tests

```bash
cd apps/api && npx jest       # match algorithm + WebSocket gateway
cd apps/worker && npx jest    # Letterboxd parsers against saved fixtures

cd e2e && npm install && npm test   # needs the stack above and `npx expo start --web`
```

The E2E suite logs both demo users into separate browser contexts, plays a session to the podium, and checks that a partner leaving ends the session for the other side. Set `PW_CHANNEL=chrome` to reuse an installed Chrome.

CI (GitHub Actions) typechecks the API, worker and app and runs the unit tests on every push and pull request.

## Docs

The product and technical docs are in pt-BR, in [docs/](docs/README.md): overview, architecture, data model, API contracts, match algorithm, Letterboxd integration, gamification and [roadmap](docs/08-roadmap.md).

## Conventions

- Code, identifiers and commits in English; docs in pt-BR.
- [Conventional Commits](https://www.conventionalcommits.org/) — see the [commit-cinematch skill](.claude/skills/commit-cinematch/SKILL.md).
- Gameplay tunables live in config, never inline.
- Migrations go through `npm run prisma:migrate:dev` so Prisma never drops the HNSW index — see the [prisma-migrate skill](.claude/skills/prisma-migrate/SKILL.md).
