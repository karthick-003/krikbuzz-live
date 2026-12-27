import { Router } from 'express';
import { pool } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { broadcastToMatch } from '../services/wsHub.js';

const router = Router();
const VALID_BUCKETS = ['0-5', '6-10', '11+'];

router.post('/:id/predictions', requireAuth, async (req, res) => {
  const { innings, over, bucket } = req.body;
  if (!VALID_BUCKETS.includes(bucket) || !innings || !over) {
    return res.status(400).json({ error: 'Invalid prediction payload' });
  }

  const { rows: mRows } = await pool.query('SELECT * FROM matches WHERE id = $1', [req.params.id]);
  const match = mRows[0];
  if (!match) return res.status(404).json({ error: 'Match not found' });

  const currentOver = Math.floor(match.legal_balls / 6) + 1;
  if (Number(innings) < match.innings || (Number(innings) === match.innings && Number(over) <= currentOver)) {
    return res.status(400).json({ error: 'Predictions locked for this over' });
  }

  try {
    const { rows } = await pool.query(
      `INSERT INTO predictions (user_id, match_id, innings, over_num, bucket)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [req.user.id, req.params.id, innings, over, bucket]
    );
    res.status(201).json({ prediction: rows[0] });
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'Already predicted for this over' });
    res.status(500).json({ error: 'Failed to save prediction' });
  }
});

router.get('/:id/leaderboard', async (req, res) => {
  const leaderboard = await getLeaderboard();
  res.json({ leaderboard });
});

export async function getLeaderboard() {
  const { rows } = await pool.query(
    `SELECT id AS "userId", name, points,
            RANK() OVER (ORDER BY points DESC, id ASC)::int AS rank
     FROM users WHERE role = 'fan' ORDER BY points DESC, id ASC LIMIT 50`
  );
  return rows;
}

export async function scoreCompletedOver(matchId, innings, overNum) {
  const { rows: sumRows } = await pool.query(
    'SELECT COALESCE(SUM(runs), 0)::int AS total FROM balls WHERE match_id = $1 AND innings = $2 AND over_num = $3',
    [matchId, innings, overNum]
  );
  const totalRuns = sumRows[0].total;
  const actualBucket = totalRuns <= 5 ? '0-5' : totalRuns <= 10 ? '6-10' : '11+';
  const actualIdx = VALID_BUCKETS.indexOf(actualBucket);

  const { rows: preds } = await pool.query(
    'SELECT * FROM predictions WHERE match_id = $1 AND innings = $2 AND over_num = $3 AND points_awarded IS NULL',
    [matchId, innings, overNum]
  );

  for (const p of preds) {
    const diff = Math.abs(VALID_BUCKETS.indexOf(p.bucket) - actualIdx);
    const pts = diff === 0 ? 10 : diff === 1 ? 3 : 0;
    await pool.query('UPDATE predictions SET points_awarded = $1 WHERE id = $2', [pts, p.id]);
    if (pts > 0) {
      await pool.query('UPDATE users SET points = points + $1 WHERE id = $2', [pts, p.user_id]);
    }
  }

  if (preds.length > 0) {
    const leaderboard = await getLeaderboard();
    broadcastToMatch(matchId, { type: 'leaderboard', leaderboard });
  }
}

export default router;
