# Krikbuzz Live

A compact real-time cricket match center built with a vanilla Vite frontend,
Express API, WebSockets, SQLite, and optional OpenAI-compatible AI features.

## What it includes

- Live score and ball-by-ball updates
- Automatic WebSocket reconnect with missed-ball replay
- User signup/login with signed tokens
- Over predictions and a live leaderboard
- Match-aware question answering
- Fan chat with moderation and rate limiting
- Admin match simulation endpoint
- Responsive frontend dashboard

## Architecture

```mermaid
flowchart LR
    Browser["Browser / Vite UI"] -->|HTTP JSON| Express["Express API"]
    Browser <-->|WebSocket| WS["WebSocket server"]
    Express --> SQLite[("SQLite database")]
    WS --> SQLite
    Express -->|Optional| LLM["OpenAI-compatible LLM"]
    Simulator["Match simulator"] --> SQLite
    Simulator --> WS
    WS -->|Live ball, chat, leaderboard| Browser
```

The frontend uses the Vite development proxy for `/api` and `/ws`. In
production, Express serves the built frontend and the API from one process.

## Runtime flow

1. The simulator creates a ball and saves it to SQLite.
2. The API broadcasts the ball to connected WebSocket clients.
3. A client that disconnects remembers its last ball sequence.
4. On reconnect, the server replays balls newer than that sequence.
5. The server then adds the socket to the live set, preventing gaps or reorder.

The frontend keeps the existing `seq` and uses `since=<seq>` on reconnect.

## Project structure

```text
krikbuzz-live/
├── backend/
│   ├── server.js          # API, simulator, auth, SQLite, WebSocket
│   ├── test/              # API and WebSocket contract test
│   └── .env.example
├── frontend/
│   ├── index.html         # Dashboard markup
│   └── src/
│       ├── main.js        # API/WebSocket client
│       └── style.css      # Responsive UI
├── package.json           # Workspace scripts
└── package-lock.json
```

## Requirements

- Node.js 22.13 or newer
- npm workspaces
- A terminal with PowerShell, Bash, or another supported shell

## Setup

```powershell
npm install
Copy-Item backend/.env.example backend/.env
npm run dev
```

Development URLs:

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:3000`

The frontend development server proxies `/api` and `/ws` to the backend.

## Configuration

Create `backend/.env` from `.env.example`.

| Variable | Purpose | Default |
| --- | --- | --- |
| `PORT` | Backend HTTP/WebSocket port | `3000` |
| `JWT_SECRET` | Signs login tokens | Random secret at startup |
| `ADMIN_EMAIL` | Initial admin account email | Not set |
| `ADMIN_PASSWORD` | Initial admin account password | Not set |
| `DB_FILE` | SQLite database path | `krikbuzz.db` |
| `BALL_MS` | Delay between simulated balls | `2500` |
| `OVERS` | Overs per innings | `20` |
| `LLM_API_KEY` | OpenAI-compatible API key | Not set |
| `LLM_MODEL` | Model name | Not set |
| `LLM_URL` | Chat completions endpoint | Groq endpoint |

For frontend development, `frontend/.env` can set `VITE_BACKEND_URL`.
Never commit `.env` files or real credentials.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Run backend and frontend together |
| `npm run build` | Build the frontend into `frontend/dist` |
| `npm start` | Run the production backend |
| `npm test` | Run backend contract tests |
| `npm run dev -w backend` | Run only the backend |
| `npm run dev -w frontend` | Run only the frontend |

Production-style run:

```powershell
npm run build
npm start
```

Then open `http://localhost:3000`.

## API overview

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Health check |
| `POST` | `/api/auth/signup` | Public | Create an account |
| `POST` | `/api/auth/login` | Public | Sign in |
| `GET` | `/api/matches` | Public | List demo match metadata |
| `GET` | `/api/matches/demo/balls?since=<seq>` | Public | Replay stored balls |
| `POST` | `/api/matches/demo/predictions` | Auth | Predict an over |
| `GET` | `/api/matches/demo/leaderboard` | Public | Get leaderboard |
| `GET` | `/api/matches/demo/chat` | Public | Read recent chat |
| `POST` | `/api/matches/demo/chat` | Auth | Send a chat message |
| `POST` | `/api/matches/demo/ask` | Auth | Ask about current match data |
| `POST` | `/api/matches/demo/simulate` | Admin | Generate test balls |
| `WS` | `/ws?matchId=demo&since=<seq>` | Public | Live match stream |

Authenticated requests send `Authorization: Bearer <token>`.

## Data model

The SQLite database stores:

- Users and password hashes
- Stored ball snapshots and match sequence numbers
- User predictions and points
- Recent fan chat messages

The database is local by default. `DB_FILE=:memory:` is useful for tests.

## AI behavior

AI is optional and fails closed to rule-based behavior.

- Commentary is generated only from facts for the current ball.
- Match questions are classified into a fixed intent list.
- The answer is calculated from SQLite data, not generated from free-form
  statistics.
- Unsupported questions are refused instead of inventing an answer.
- Chat moderation can block abuse before a message is stored.

## Performance and scaling notes

The current implementation is optimized for a small demo:

- Prepared SQLite statements are reused.
- SQLite uses WAL mode and normal synchronous writes.
- The current innings and latest ball are cached in memory.
- Static assets receive cache headers.
- WebSocket replay is synchronous to avoid a replay/live gap.

For a large audience, the single Node process would become the bottleneck.
The next scaling stage should:

1. Move the simulator to a separate worker.
2. Use Redis Pub/Sub or a managed broker for WebSocket fan-out.
3. Run multiple WebSocket instances behind a load balancer.
4. Cache recent ball snapshots and use a shared database.
5. Move from SQLite to PostgreSQL for concurrent production traffic.

## Testing

The contract test starts an isolated backend on port `3999`, uses an
in-memory database, and verifies:

- Authentication and admin permissions
- Prediction locking and duplicate handling
- Ball replay and WebSocket ordering
- Chat moderation and rate limiting
- Unsupported match questions

Run it with:

```powershell
npm test
```

## Assumptions

- `over` is 1-based.
- Any over not yet started can be predicted.
- “Ask the match” covers the current innings.
- Leaderboard totals points across looped games.

## Not included

Redis scaling, innings summary pages, push notifications, offline PWA support,
and voice features are intentionally outside the current compact scope.
