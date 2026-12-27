import { Router } from 'express';
import { pool } from '../db/index.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { bowlNextBall } from '../services/simulator.js';
import { formatBallEvent } from '../services/wsHub.js';

const router = Router();

router.get('/', async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM matches ORDER BY id ASC');
  const matches = rows.map((m) => ({
    id: m.id,
    teamA: m.team_a,
    teamB: m.team_b,
    innings: m.innings,
    runs: m.runs,
    wickets: m.wickets,
    overs: `${Math.floor(m.legal_balls / 6)}.${m.legal_balls % 6}`,
    runRate: m.legal_balls === 0 ? 0 : Number(((m.runs / m.legal_balls) * 6).toFixed(2)),
    status: m.status,
  }));
  res.json({ matches });
});

router.get('/:id/balls', async (req, res) => {
  const since = Number(req.query.since || 0);
  const { rows } = await pool.query(
    'SELECT * FROM balls WHERE match_id = $1 AND seq > $2 ORDER BY seq ASC',
    [req.params.id, since]
  );
  res.json({ balls: rows.map(formatBallEvent) });
});

router.post('/:id/simulate', requireAuth, requireAdmin, async (req, res) => {
  const ball = await bowlNextBall(req.params.id, req.app.locals.onBallSaved);
  if (!ball) return res.status(404).json({ error: 'Match not found' });
  res.status(201).json({ ball });
});

export default router;
