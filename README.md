# Krikbuzz Live — Real-Time Cricket Match Centre with AI

A mobile-first, sub-second live cricket match centre built with **React (Vite), Node.js, Express, native WebSockets (`ws`), Neon PostgreSQL, and Groq LLM**.

## Key Features
- **Sub-Second Live Scoreboard & Feed (`M2`, `M3`):** Always-live `demo` match simulator bowling every 3 seconds with monotonic `seq` delivery tracking, legal-ball-only overs, and live run rate.
- **Zero-Loss Reconnect Replay (`M3`):** Reconnecting clients pass `?since=<lastSeq>` over `/ws` and receive all missed balls in strict ascending order while concurrent live events are buffered and deduplicated.
- **Over-by-Over Predictions & Live Leaderboard (`M4`):** Fans lock in predicted run buckets (`0-5`, `6-10`, `11+`) before an over starts; scored automatically after the 6th legal ball (`10 pts` exact, `3 pts` adjacent).
- **Rate-Limited & AI-Moderated Fan Chat (`M5`):** Real-time match chat enforcing `5 messages / 10 seconds` (`HTTP 429`) and pre-broadcast Groq AI safety moderation (`HTTP 422`).
- **Grounded AI Commentary & Q&A (`M6`):** Non-blocking 1-line commentary generated from single-delivery JSON, plus SQL-grounded **"Ask the Match"** Q&A that refuses unanswerable questions without hallucinating stats.
- **Role-Based Auth (`M1`):** JWT Bearer authentication with server-enforced `fan` and `admin` roles.
- **Bonus Features:** Browser push notifications on wickets, Voice **"Ask the Match"** (`SpeechRecognition` + speech synthesis), and offline scorecard caching.

## Local Setup

1. **Install Dependencies:**
   ```bash
   npm install
   cd client && npm install && cd ..
