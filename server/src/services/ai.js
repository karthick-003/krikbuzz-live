import Groq from 'groq-sdk';
import { pool } from '../db/index.js';
import { broadcastToMatch } from './wsHub.js';

const groq = process.env.GROQ_API_KEY ? new Groq({ apiKey: process.env.GROQ_API_KEY }) : null;
// const MODEL = 'openai/gpt-oss-120b';
const MODEL = 'llama-3.3-70b-versatile';


// M5: Chat Moderation (returns true if safe, false if abusive)
export async function moderateMessage(text) {
  if (!groq) return true;
  try {
    const res = await groq.chat.completions.create({
      model: MODEL,
      temperature: 0,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content:
            'You are a cricket fan chat moderator. Detect hate speech, slurs, profanity, harassment, or spam. Reply ONLY in JSON: {"safe": true} or {"safe": false}.',
        },
        { role: 'user', content: text },
      ],
    });
    const parsed = JSON.parse(res.choices[0].message.content);
    return Boolean(parsed.safe);
  } catch (err) {
    console.error('Moderation AI error:', err.message);
    return true;
  }
}

// M6(a): Non-blocking 1-line ball commentary (ball data ONLY)
export async function generateBallCommentary(ballRow) {
  if (!groq) return;
  try {
    const ballFact = {
      batter: ballRow.batter,
      bowler: ballRow.bowler,
      runs: ballRow.runs,
      extraType: ballRow.extra_type,
      isWicket: ballRow.is_wicket,
      over: `${ballRow.over_num - 1}.${ballRow.ball_in_over}`,
    };
    const res = await groq.chat.completions.create({
      model: MODEL,
      temperature: 0.6,
      max_tokens: 60,
      messages: [
        {
          role: 'system',
          content:
            'Write ONE punchy TV cricket commentary sentence based strictly on the provided delivery JSON. Do not invent fielders, venues, or past events.',
        },
        { role: 'user', content: JSON.stringify(ballFact) },
      ],
    });
    const text = res.choices[0].message.content.trim();
    await pool.query('UPDATE balls SET commentary = $1 WHERE id = $2', [text, ballRow.id]);
    broadcastToMatch(ballRow.match_id, { type: 'commentary', seq: ballRow.seq, text });
  } 
//   catch (err) {
//     console.error('Commentary AI error:', err.message);
//   }
  catch (err) {
    // Grounded template fallback if LLM daily quota is hit
    const fallback = ballRow.is_wicket
      ? `OUT! ${ballRow.bowler} strikes to dismiss ${ballRow.batter}!`
      : ballRow.runs === 6
      ? `MASSIVE SIX! ${ballRow.batter} launches ${ballRow.bowler} over the ropes!`
      : ballRow.runs === 4
      ? `FOUR! Crisp boundary from ${ballRow.batter} off ${ballRow.bowler}.`
      : `${ballRow.bowler} to ${ballRow.batter}, ${ballRow.runs} run(s).`;
    await pool.query('UPDATE balls SET commentary = $1 WHERE id = $2', [fallback, ballRow.id]);
    broadcastToMatch(ballRow.match_id, { type: 'commentary', seq: ballRow.seq, text: fallback });
  }
}

// M6(b): Grounded "Ask the Match" (SQL stats -> LLM formatter)
export async function answerMatchQuestion(matchId, question) {
  if (!groq) return 'AI key not configured yet.';
  try {
    const [matchRes, batRes, bowlRes] = await Promise.all([
      pool.query('SELECT * FROM matches WHERE id = $1', [matchId]),
      pool.query(
        `SELECT batter, SUM(runs)::int AS runs, COUNT(*) FILTER (WHERE is_legal)::int AS balls,
                COUNT(*) FILTER (WHERE runs = 4)::int AS fours, COUNT(*) FILTER (WHERE runs = 6)::int AS sixes
         FROM balls WHERE match_id = $1 AND innings = (SELECT innings FROM matches WHERE id = $1)
         GROUP BY batter ORDER BY runs DESC`,
        [matchId]
      ),
      pool.query(
        `SELECT bowler, COUNT(*) FILTER (WHERE is_wicket)::int AS wickets, SUM(runs)::int AS runs_conceded,
                COUNT(*) FILTER (WHERE is_legal)::int AS legal_balls
         FROM balls WHERE match_id = $1 AND innings = (SELECT innings FROM matches WHERE id = $1)
         GROUP BY bowler ORDER BY wickets DESC, runs_conceded ASC`,
        [matchId]
      ),
    ]);

    const m = matchRes.rows[0];
    if (!m) return "I don't have enough match data to answer that.";

    const context = {
      teams: `${m.team_a} vs ${m.team_b}`,
      innings: m.innings,
      score: `${m.runs}/${m.wickets}`,
      overs: `${Math.floor(m.legal_balls / 6)}.${m.legal_balls % 6}`,
      runRate: m.legal_balls === 0 ? 0 : Number(((m.runs / m.legal_balls) * 6).toFixed(2)),
      battingScorecard: batRes.rows,
      bowlingFigures: bowlRes.rows,
    };

    const res = await groq.chat.completions.create({
      model: MODEL,
      temperature: 0,
      messages: [
        {
          role: 'system',
          content: `You are Krikbuzz AI. Answer using ONLY the JSON match stats below. Never invent or guess any number. If the answer is not in the JSON, reply strictly: "I don't have enough match data to answer that."\n\nMATCH DATA:\n${JSON.stringify(context)}`,
        },
        { role: 'user', content: question },
      ],
    });
    return res.choices[0].message.content.trim();
  } catch (err) {
    console.error('Ask AI error:', err.message);
    return `AI Error: ${err.message}`;
  }
}
