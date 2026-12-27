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
