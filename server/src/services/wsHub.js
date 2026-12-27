import { WebSocketServer } from 'ws';
import { pool } from '../db/index.js';

const rooms = new Map();

export function setupWebSocket(server) {
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', async (ws, req) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    const matchId = url.searchParams.get('matchId') || 'demo';
    const sinceParam = url.searchParams.get('since');

    ws.matchId = matchId;
    ws.isReplaying = true;
    ws.liveBuffer = [];

    if (!rooms.has(matchId)) rooms.set(matchId, new Set());
    rooms.get(matchId).add(ws);

    ws.on('close', () => rooms.get(matchId)?.delete(ws));

    try {
      let maxReplayedSeq = sinceParam !== null ? Number(sinceParam) : null;
      if (maxReplayedSeq !== null && !Number.isNaN(maxReplayedSeq)) {
        const { rows } = await pool.query(
          'SELECT * FROM balls WHERE match_id = $1 AND seq > $2 ORDER BY seq ASC',
          [matchId, maxReplayedSeq]
        );
        for (const row of rows) {
          ws.send(JSON.stringify(formatBallEvent(row)));
          maxReplayedSeq = row.seq;
        }
      }

      ws.isReplaying = false;
      for (const buffered of ws.liveBuffer) {
        if (buffered.type !== 'ball' || maxReplayedSeq === null || buffered.seq > maxReplayedSeq) {
          ws.send(JSON.stringify(buffered));
        }
      }
      ws.liveBuffer = [];
    } catch (err) {
      console.error('WS Replay error:', err.message);
      ws.isReplaying = false;
    }
  });
}

export function broadcastToMatch(matchId, payload) {
  const clients = rooms.get(matchId);
  if (!clients) return;
  const msg = JSON.stringify(payload);

  for (const ws of clients) {
    if (ws.readyState !== 1) continue;
    if (ws.isReplaying) ws.liveBuffer.push(payload);
    else ws.send(msg);
  }
}

export function formatBallEvent(row) {
  return {
    type: 'ball',
    seq: row.seq,
    matchId: row.match_id,
    innings: row.innings,
    over: row.over_num,
    ballInOver: row.ball_in_over,
    runs: row.runs,
    extraType: row.extra_type,
    isLegal: row.is_legal,
    isWicket: row.is_wicket,
    batter: row.batter,
    bowler: row.bowler,
    commentary: row.commentary,
    score: row.score_snapshot,
  };
}
