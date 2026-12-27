import { pool } from '../db/index.js';
import { broadcastToMatch, formatBallEvent } from './wsHub.js';

const BATTERS = ['R. Sharma', 'V. Kohli', 'S. Yadav', 'H. Pandya', 'R. Jadeja', 'R. Pant', 'S. Gill', 'K. Rahul', 'A. Patel', 'J. Bumrah', 'A. Singh'];
const BOWLERS = ['M. Starc', 'P. Cummins', 'J. Hazlewood', 'A. Zampa', 'M. Marsh', 'G. Maxwell'];
const OUTCOMES = [
  { runs: 0, extra: null, legal: true, wicket: false },
  { runs: 1, extra: null, legal: true, wicket: false },
  { runs: 1, extra: null, legal: true, wicket: false },
  { runs: 2, extra: null, legal: true, wicket: false },
  { runs: 4, extra: null, legal: true, wicket: false },
  { runs: 6, extra: null, legal: true, wicket: false },
  { runs: 0, extra: null, legal: true, wicket: true },
  { runs: 1, extra: 'wd', legal: false, wicket: false },
  { runs: 1, extra: 'nb', legal: false, wicket: false },
];

let lock = Promise.resolve();

export function bowlNextBall(matchId = 'demo', onBallSaved = null) {
  lock = lock.then(() => executeBall(matchId, onBallSaved)).catch(console.error);
  return lock;
}

async function executeBall(matchId, onBallSaved) {
  const { rows: mRows } = await pool.query('SELECT * FROM matches WHERE id = $1', [matchId]);
  let match = mRows[0];
  if (!match) return null;

  if (match.wickets >= 10 || match.legal_balls >= 120) {
    const nextInnings = match.innings === 1 ? 2 : 1;
    await pool.query(
      'UPDATE matches SET innings = $1, runs = 0, wickets = 0, legal_balls = 0 WHERE id = $2',
      [nextInnings, matchId]
    );
    match = { ...match, innings: nextInnings, runs: 0, wickets: 0, legal_balls: 0 };
  }

  const pick = OUTCOMES[Math.floor(Math.random() * OUTCOMES.length)];
  const newRuns = match.runs + pick.runs;
  const newWickets = match.wickets + (pick.wicket ? 1 : 0);
  const newLegalBalls = match.legal_balls + (pick.legal ? 1 : 0);

  const overNum = Math.floor(match.legal_balls / 6) + 1;
  const ballInOver = (match.legal_balls % 6) + 1;
  const oversStr = `${Math.floor(newLegalBalls / 6)}.${newLegalBalls % 6}`;
  const runRate = newLegalBalls === 0 ? 0 : Number(((newRuns / newLegalBalls) * 6).toFixed(2));

  const batter = BATTERS[Math.min(match.wickets, BATTERS.length - 1)];
  const bowler = BOWLERS[(overNum - 1) % BOWLERS.length];
  const scoreSnapshot = { runs: newRuns, wickets: newWickets, overs: oversStr, runRate };

  const { rows: seqRows } = await pool.query(
    'SELECT COALESCE(MAX(seq), 0) + 1 AS next_seq FROM balls WHERE match_id = $1',
    [matchId]
  );
  const nextSeq = seqRows[0].next_seq;

  await pool.query(
    'UPDATE matches SET runs = $1, wickets = $2, legal_balls = $3 WHERE id = $4',
    [newRuns, newWickets, newLegalBalls, matchId]
  );

  const { rows: inserted } = await pool.query(
    `INSERT INTO balls (match_id, seq, innings, over_num, ball_in_over, runs, extra_type, is_legal, is_wicket, batter, bowler, score_snapshot)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
    [matchId, nextSeq, match.innings, overNum, ballInOver, pick.runs, pick.extra, pick.legal, pick.wicket, batter, bowler, JSON.stringify(scoreSnapshot)]
  );

  const ballRow = inserted[0];
  const event = formatBallEvent(ballRow);
  broadcastToMatch(matchId, event);
  if (onBallSaved) onBallSaved(ballRow);
  return event;
}

export function startDemoLoop(onBallSaved) {
  setInterval(() => bowlNextBall('demo', onBallSaved), 3000);
}
