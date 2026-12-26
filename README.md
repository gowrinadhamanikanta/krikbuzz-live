# Krikbuzz Live — Real-Time Cricket Match Centre with AI

A full-stack, mobile-first real-time cricket match centre built as a **modular monolith** satisfying every feature, constraint, and engineering challenge in the project specification.

---

## Features & Satisfied Constraints

| Requirement | How It Is Implemented |
|---|---|
| **Live Scoreboard (<1s updates)** | Express + Socket.IO immediately persist each delivery and broadcast `ball:new` before running AI tasks. |
| **Sequenced Live Feed** | Every delivery gets a monotonically increasing `seq` (`1, 2, 3, ...`). Runs, wickets, legal-ball overs (`wides`/`no-balls` excluded from legal count), and run rate (`CRR`) are calculated strictly from stored deliveries. |
| **Reliable Reconnection & Replay** | Client tracks `lastReceivedSeq`. On reconnect, it emits `match:subscribe` with `{ matchId, lastSeq }`, buffers incoming live balls while replay is in flight, applies missed balls in exact `seq` order, deduplicates, and resumes live updates seamlessly. Includes a **Test Replay (5s Disconnect)** button in the UI. |
| **Ball-by-Ball Commentary (Non-Blocking AI)** | AI commentary runs asynchronously via `setImmediate` after `ball:new` is broadcast, then updates the delivery in place via `ball:commentary`. |
| **Match Predictions & Leaderboard** | Fans pick `0–5`, `6–10`, or `11+` runs for the next over. **One prediction per fan per over** (server returns HTTP `409` on duplicates). **Locks when the over starts** (HTTP `409`). Auto-scores on over completion: **10 pts exact**, **3 pts adjacent**, **0 pts miss**. |
| **Fan Chat (Rate Limit + AI Moderation)** | Per-user sliding-window limiter enforces **5 messages per 10 seconds** (HTTP `429` with `Retry-After`). AI moderation blocks abusive/spam content with **HTTP `422`**. |
| **Ask the Match (Grounded AI)** | Queries stored match data and answers strictly from verified facts. Explicitly **refuses** unanswerable/off-topic questions (weather, salaries, future fixtures, etc.) without inventing statistics. |
| **Authentication & Roles** | JWT + bcrypt signup/login. Public signup always creates a `fan`. Server-enforced `admin` middleware protects match controls (`pause`, `resume`, `deliveries`, `reset`, `create`). |
| **Always-Live Ball Simulator** | Generates realistic deliveries every `2.5s` (under the `3s` requirement) and auto-resets after an innings completes. |
| **Product Quality & Accessibility** | Mobile-first responsive Tailwind layout, loading/empty/error states, keyboard Escape for modals, skip link, focus rings, and `aria-live="polite"` live score announcements. |
| **Scalability Ready** | Optional `@socket.io/redis-adapter` hook wired in `server/src/modules/realtime/socketHub.js` when `REDIS_URL` is configured. |

---

## Architecture (Modular Monolith)

```text
krikbuzz-live/
├── server/
│   ├── src/
│   │   ├── config/env.js              # Environment config
│   │   ├── db/
│   │   │   ├── models.js              # Mongoose schemas (User, Match, Delivery, Prediction, ChatMessage)
│   │   │   └── store.js               # Unified repo: MongoDB Atlas OR zero-setup local JSON store
│   │   ├── middleware/
│   │   │   ├── auth.js                # JWT + server-enforced roles (fan / admin)
│   │   │   ├── rateLimiter.js         # 5 msgs / 10s sliding-window limiter (HTTP 429)
│   │   │   └── errorHandler.js
│   │   ├── modules/
│   │   │   ├── auth/auth.routes.js
│   │   │   ├── matches/
│   │   │   │   ├── scoreboard.js      # Pure cricket calculation engine
│   │   │   │   ├── match.service.js   # Atomic seq + instant emit + async AI commentary
│   │   │   │   └── match.routes.js
│   │   │   ├── predictions/
│   │   │   │   ├── prediction.service.js
│   │   │   │   └── prediction.routes.js
│   │   │   ├── chat/chat.routes.js
│   │   │   ├── ai/
│   │   │   │   ├── ai.service.js      # Gemini / Groq + deterministic local fallback
│   │   │   │   ├── qa.service.js      # Grounded fact builder + refusal guardrails
│   │   │   │   └── ai.routes.js
│   │   │   ├── simulator/ballSimulator.js
│   │   │   └── realtime/socketHub.js  # Socket.IO room hub, seq replay, optional Redis adapter
│   │   ├── utils/seed.js
│   │   ├── app.js
│   │   └── index.js
│   └── tests/core.test.js             # Automated tests covering all PDF constraints
└── client/
    └── src/
        ├── context/AuthContext.jsx
        ├── lib/api.js & socket.js
        └── components/
            ├── Header.jsx
            ├── ConnectionBanner.jsx
            ├── Scoreboard.jsx
            ├── CommentaryFeed.jsx
            ├── PredictionPanel.jsx
            ├── Leaderboard.jsx
            ├── FanChat.jsx
            ├── AskMatch.jsx
            ├── AdminPanel.jsx
            └── AuthModal.jsx
```

---

## Quick Start (Zero External Setup Required)

The backend works out of the box with a built-in persistent local JSON store (`server/data/store.json`) and deterministic grounded AI fallback. To connect **MongoDB Atlas**, **Gemini**, or **Groq**, simply copy `server/.env.example` to `server/.env` and fill in your keys.

### 1. Install dependencies
```bash
npm run install:all
```

### 2. Start Backend (Terminal 1)
```bash
npm run dev:server
```
Runs at `http://localhost:4000` (API + Socket.IO + Ball Simulator).

### 3. Start Frontend (Terminal 2)
```bash
npm run dev:client
```
Opens at `http://localhost:5173`.

### 4. Run Automated Verification Tests
```bash
npm test
```

### 5. Build Frontend for Production
```bash
npm run build
```

---

## Demo Accounts (Pre-Seeded)

| Role | Email | Password |
|---|---|---|
| **Admin** | `admin@krikbuzz.live` | `Admin@123` |
| **Fan** | `rahul@krikbuzz.live` | `Fan@123` |

---

## Key API Endpoints

- `GET  /api/health` — Service health, DB mode, AI provider, simulator status
- `POST /api/auth/register` — Register fan account (`201`)
- `POST /api/auth/login` — Login (`200`, returns JWT)
- `GET  /api/auth/me` — Current user profile (`401` if unauthenticated)
- `GET  /api/matches` — List matches & live scoreboards
- `GET  /api/matches/:id` — Full match snapshot
- `GET  /api/matches/:id/deliveries?afterSeq=N` — Ordered sequence replay over HTTP
- `POST /api/matches/:id/deliveries` — *(Admin only)* Record delivery
- `POST /api/matches/:id/pause` / `resume` / `reset` — *(Admin only)* Control simulator
- `POST /api/predictions` — Submit over prediction (`409` if duplicate or locked)
- `GET  /api/predictions/me?matchId=...` — Logged-in fan's prediction history
- `GET  /api/predictions/leaderboard` — Global fan rankings
- `GET  /api/chat/:matchId` — Recent chat messages
- `POST /api/chat` — Send message (`429` rate limit, `422` AI moderation block)
- `POST /api/ai/ask` — Grounded Q&A strictly from stored match data

---

## Deployment (Suggested Stack from PDF)

- **Database**: MongoDB Atlas (`MONGODB_URI`)
- **AI**: Google Gemini (`GEMINI_API_KEY`) or Groq (`GROQ_API_KEY`)
- **Backend**: Render Web Service (Root directory: `server`, Build: `npm install`, Start: `npm start`)
- **Frontend**: Vercel (Root directory: `client`, Build: `npm run build`, Output: `dist`, Env: `VITE_API_URL` and `VITE_SOCKET_URL` pointing to Render backend URL)
- **Horizontal Scaling**: Set `REDIS_URL` and install `@socket.io/redis-adapter` + `redis` in `server/` to broadcast Socket.IO events across multiple instances.
