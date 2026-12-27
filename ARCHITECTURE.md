# System Architecture — Krikbuzz Live

## Overview
Krikbuzz Live is a mobile-first, real-time cricket match centre engineered for sub-second live score fan-out, zero-loss reconnect catch-up, over-by-over predictions, AI-moderated fan chat, and grounded match Q&A.

## High-Level Data Flow
```text
[React Mobile Client (Vite)]
       │  ▲
  REST │  │ WebSocket (/ws?matchId=demo&since=<seq>)
       ▼  │
[Node.js + Express + ws Server] ◄──► [Infinite Ball Simulator (3s loop)]
       │                  │
       ▼                  ▼
[Neon PostgreSQL]   [Groq LLM API]
 (Users, Balls,      (Commentary, Moderation,
  Predictions, Chat)  SQL-Grounded Q&A)

## 🗄️ Data Model (PostgreSQL)
- **`users`**: `(id, email UNIQUE, password_hash, name, role ['fan'|'admin'], points)`
- **`matches`**: `(id PRIMARY KEY, team_a, team_b, innings, runs, wickets, legal_balls, status)`
- **`balls`**: `(id, match_id FK, seq, innings, over_num, ball_in_over, runs, extra_type, is_legal, is_wicket, batter, bowler, commentary, score_snapshot JSONB, UNIQUE(match_id, seq))`
- **`predictions`**: `(id, user_id FK, match_id FK, innings, over_num, bucket ['0-5'|'6-10'|'11+'], points_awarded, UNIQUE(user_id, match_id, innings, over_num))`
- **`chat_messages`**: `(id, match_id FK, user_id FK, user_name, text, created_at)`

## ⚖️ Key Engineering Trade-offs
- **Native `ws` over Socket.IO:** Chosen for lower protocol overhead, direct URL query parsing (`?matchId=demo&since=seq`), and fast `< 1s` fan-out across 50+ concurrent connections without extra client bundle weight.
- **Monolithic Single-Origin Hosting (Express serving `client/dist`):** Eliminates CORS preflight overhead and cross-origin WebSocket proxy issues on free cloud tiers while keeping `/api/*` and `/ws` under one domain.
- **SQL Aggregation Before LLM Prompting:** Trades a tiny SQL query (~5ms) to guarantee zero statistical hallucinations instead of passing raw ball logs to the LLM.
