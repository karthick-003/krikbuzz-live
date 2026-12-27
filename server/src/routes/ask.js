import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { answerMatchQuestion } from '../services/ai.js';

const router = Router();

router.post('/:id/ask', requireAuth, async (req, res) => {
  const question = req.body.question?.trim();
  if (!question) return res.status(400).json({ error: 'Question is required' });

  const answer = await answerMatchQuestion(req.params.id, question);
  res.json({ answer });
});

export default router;
