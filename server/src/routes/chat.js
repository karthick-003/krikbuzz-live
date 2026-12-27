import { Router } from 'express';
import { pool } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { moderateMessage } from '../services/ai.js';
import { broadcastToMatch } from '../services/wsHub.js';

const router = Router();
const rateMap = new Map();

router.post('/:id/chat', requireAuth, async (req, res) => {
  const text = req.body.text?.trim();
  if (!text) return res.status(400).json({ error: 'Message text required' });

  const now = Date.now();
  const timestamps = (rateMap.get(req.user.id) || []).filter((t) => now - t < 10_000);
  if (timestamps.length >= 5) {
    return res.status(429).json({ error: 'Rate limit exceeded: max 5 messages per 10 seconds' });
  }
  timestamps.push(now);
  rateMap.set(req.user.id, timestamps);

  const isSafe = await moderateMessage(text);
  if (!isSafe) {
    return res.status(422).json({ error: 'Message blocked by AI moderation' });
  }

  const { rows } = await pool.query(
    'INSERT INTO chat_messages (match_id, user_id, user_name, text) VALUES ($1, $2, $3, $4) RETURNING *',
    [req.params.id, req.user.id, req.user.name, text]
  );

  const event = { type: 'chat', message: rows[0] };
  broadcastToMatch(req.params.id, event);
  res.status(201).json({ message: rows[0] });
});

export default router;
