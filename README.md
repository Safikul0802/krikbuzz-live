# Krikbuzz Live
Real-time cricket match centre. `frontend/` is Vite (vanilla JS); `backend/` is Express, `ws` and SQLite.

## Setup (Node 22.13+)
    npm install
    cp backend/.env.example backend/.env    # if .env is missing
    npm run dev                             # web :5173, API :3000
Production, one link: `npm run build && npm start`, then open :3000. Tests: `npm test`.

## Configuration
`backend/.env`: change `JWT_SECRET` and `ADMIN_PASSWORD`; add `LLM_API_KEY` and `LLM_MODEL` for AI.
`frontend/.env`: `VITE_BACKEND_URL` (dev proxy). Never commit `.env`.

## Walkthrough answers
**Missed balls:** the client keeps its last `seq` and reconnects with `since`. The server sends all later balls from the database and only then adds the socket to the live set, in one synchronous block, so there is no gap or reorder.

**Invented stats:** the LLM only classifies a question into a fixed list; code computes the answer from stored balls, else refuses. Commentary receives only that ball's data, but its wording is not validated afterwards.

**At 100,000 fans:** the single Node process breaks first: fan-out, memory and sockets. Replay reads on a mass reconnect and synchronous SQLite block the event loop. Next steps: separate the simulator, run several WebSocket instances behind Redis pub/sub, cache recent balls, move to Postgres.

## Assumptions
`over` is 1-based; any over not yet started can be predicted. Ask covers the current innings. Leaderboard totals all looped games.

## Not included
Redis scaling, innings summary, push, offline PWA, voice.
