# 🏏 Krikbuzz Live — Real-Time Cricket Match Centre with AI

A mobile-first, sub-second real-time cricket match centre engineered with **React (Vite), Node.js, Express, native WebSockets (`ws`), Neon PostgreSQL, and Groq LLM**.

* **Live Deployment:** `https://krikbuzz-live-4ubn.onrender.com`
* **Source Repository:** `https://github.com/karthick-003/krikbuzz-live`

---

## ✨ Core & Bonus Features

* **Sub-Second Live Scoreboard & Ball-by-Ball Feed (`M2`, `M3`):** Always-live `demo` match (`IND vs AUS`) bowling every 3 seconds with monotonic `seq` delivery tracking, legal-ball-only over calculation (`0.1`–`0.6`), live run rate (`CRR`), and automatic innings reset.
* **Zero-Loss Reconnect Replay (`M3`):** Reconnecting clients pass `?since=<lastSeq>` over `/ws` and receive all missed deliveries in strict ascending order while concurrent live events are buffered and deduplicated.
* **Over-by-Over Predictions & Live Leaderboard (`M4`):** Authenticated fans lock in predicted run buckets (`0-5`, `6-10`, `11+`) for upcoming overs. Predictions lock automatically once an over starts, duplicate predictions are blocked (`HTTP 409`), and points (`10 pts` exact, `3 pts` adjacent) are awarded after the 6th legal delivery with live leaderboard updates.
* **Rate-Limited & AI-Moderated Fan Chat (`M5`):** Real-time match chat room enforcing a `5 messages / 10 seconds` sliding-window rate limit (`HTTP 429`) and pre-broadcast Groq AI safety moderation (`HTTP 422`).
* **Grounded AI Commentary & "Ask the Match" Q&A (`M6`):**
  * **Non-Blocking Commentary:** Generates 1-line TV-style commentary asynchronously *after* the live ball broadcast using only single-delivery JSON.
  * **SQL-Grounded Q&A:** Aggregates exact batting, bowling, score, overs, and run rate stats via SQL first and passes only that verified JSON to Groq (`temperature: 0`), strictly refusing out-of-scope queries without hallucinating.
* **Role-Based Authentication (`M1`):** `bcryptjs` password hashing and JWT Bearer tokens with server-enforced `fan` and `admin` roles.
* **Bonus Capabilities:** Browser Push Notifications on wickets, Voice **"Ask the Match"** (`SpeechRecognition` + speech synthesis), and `localStorage` offline scorecard caching.

---

## 🗂️ Project Structure

```text
├── client/                     # React + Vite mobile-first SPA
│   ├── src/
│   │   ├── components/         # Scoreboard, BallFeed, Predictions, Leaderboard, FanChat, AskMatch, AuthModal
│   │   ├── context/            # JWT auth state & persistence
│   │   └── App.jsx             # WebSocket client, ?since=seq replay tracker, offline cache
│   └── vite.config.js
├── server/
│   ├── src/
│   │   ├── db/                 # PostgreSQL pool & schema initialization (init.sql)
│   │   ├── middleware/         # requireAuth & requireAdmin JWT guards
│   │   ├── routes/             # auth, matches, predictions, chat, ask
│   │   ├── services/           # wsHub (replay buffer), simulator (3s loop), ai (Groq + fallback)
│   │   └── index.js            # Express + WebSocket server & production static hosting
│   └── tests/
│       └── contract.js         # Automated API contract, 50-client WS load & replay tests
├── ARCHITECTURE.md             # System design & scaling walkthrough
└── package.json
```

---

## 🚀 Local Setup & Testing

### 1. Install Dependencies
```bash
npm install
cd client && npm install && cd ..
```

### 2. Configure Environment Variables
Create a `.env` file in the project root:
```env
PORT=3001
DATABASE_URL=your_neon_postgresql_connection_string
JWT_SECRET=your_jwt_secret
GROQ_API_KEY=your_groq_api_key
```

### 3. Run the Application
```bash
# Terminal 1: Start Express API, WebSocket Hub & 3s Ball Simulator (Port 3001)
npm start

# Terminal 2: Start Vite Mobile Frontend (Port 5173)
cd client && npm run dev
```

### 4. Run Automated Contract & 50-Client Load Tests
With the backend server running (`npm start`), run in a second terminal:
```bash
npm test
```
*Validates `/api/health`, role enforcement (`403`), **50 concurrent WebSocket clients receiving a simulated ball in `< 1s`**, ordered `?since=<seq>` reconnect replay, prediction locking (`400`/`409`), chat rate limiting (`429`), and grounded AI Q&A.*

---

## 🔌 API & WebSocket Contract

| Method / Protocol | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Health check returning `{"status":"ok"}` |
| `POST` | `/api/auth/signup` | Register a `fan` user and return `{ token, user }` |
| `POST` | `/api/auth/login` | Authenticate user and return `{ token, user }` |
| `GET` | `/api/matches` | List active matches with live score, overs, and CRR |
| `GET` | `/api/matches/:id/balls?since=<seq>` | Fetch missed deliveries strictly after `seq` |
| `WS` | `/ws?matchId=<id>&since=<seq>` | Real-time delivery, commentary, leaderboard & chat stream |
| `POST` | `/api/matches/:id/predictions` | Lock a run bucket (`0-5`, `6-10`, `11+`) for a future over |
| `GET` | `/api/matches/:id/leaderboard` | Ranked fan leaderboard by prediction points |
| `POST` | `/api/matches/:id/chat` | Send rate-limited, AI-moderated match chat message |
| `POST` | `/api/matches/:id/ask` | Ask a natural-language question grounded in SQL match stats |
| `POST` | `/api/matches/:id/simulate` | *(Admin only)* Trigger an immediate simulated delivery |

---

## 🧠 Architecture & Evaluation Walkthrough

1. **Zero-Loss Reconnect Replay:** Every ball is stored with a unique, strictly increasing `seq` per match. On reconnect (`/ws?matchId=demo&since=<lastSeq>`), the server sets `ws.isReplaying = true` and buffers concurrent live events into `ws.liveBuffer` while querying `SELECT * FROM balls WHERE match_id = \$1 AND seq > \$2 ORDER BY seq ASC`. Once missed rows finish streaming, `liveBuffer` is flushed deduplicated by `seq`.
2. **Preventing AI Hallucinations:** The LLM never computes match totals from raw logs. Deterministic SQL queries compute exact batting, bowling, score, overs, and run rate figures first, and the LLM (`temperature: 0`) formats answers strictly from that JSON payload.
3. **Scaling to 100,000 Fans:** Horizontally scale stateless WebSocket gateway nodes behind an L7 load balancer using **Redis Pub/Sub** for cross-instance fan-out and cache recent ball sequences in **Redis** to absorb mass-reconnect read spikes without overloading PostgreSQL.

## 🔑 Test Logins
- **Admin Account:** `admin@krikbuzz.live` / `admin123` (can trigger `POST /api/matches/:id/simulate`)
- **Fan Account:** Register any new account via **Login / Join** (`POST /api/auth/signup`) to place over predictions, chat, and ask AI.

## 🤖 AI Usage Log
- **Architecture & Scaffolding:** Used AI assistant to design the WebSocket replay buffer (`ws.isReplaying` + `ws.liveBuffer`), SQL-grounded Q&A prompt structure, and automated Node test suite (`server/tests/contract.js`).
- **Runtime AI Integration:** Uses Groq LLM (`llama-3.3-70b-versatile` / `openai/gpt-oss-120b`) for non-blocking 1-line ball commentary, pre-broadcast chat moderation (`HTTP 422`), and SQL-grounded match Q&A with deterministic fallbacks.

