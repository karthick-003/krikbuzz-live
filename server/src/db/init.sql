CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name VARCHAR(100) NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'fan' CHECK (role IN ('fan', 'admin')),
  points INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS matches (
  id VARCHAR(50) PRIMARY KEY,
  team_a VARCHAR(100) NOT NULL,
  team_b VARCHAR(100) NOT NULL,
  innings INTEGER NOT NULL DEFAULT 1,
  runs INTEGER NOT NULL DEFAULT 0,
  wickets INTEGER NOT NULL DEFAULT 0,
  legal_balls INTEGER NOT NULL DEFAULT 0,
  status VARCHAR(20) NOT NULL DEFAULT 'live',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS balls (
  id SERIAL PRIMARY KEY,
  match_id VARCHAR(50) NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  seq INTEGER NOT NULL,
  innings INTEGER NOT NULL DEFAULT 1,
  over_num INTEGER NOT NULL,
  ball_in_over INTEGER NOT NULL,
  runs INTEGER NOT NULL DEFAULT 0,
  extra_type VARCHAR(10),
  is_legal BOOLEAN NOT NULL DEFAULT TRUE,
  is_wicket BOOLEAN NOT NULL DEFAULT FALSE,
  batter VARCHAR(100) NOT NULL,
  bowler VARCHAR(100) NOT NULL,
  commentary TEXT,
  score_snapshot JSONB NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (match_id, seq)
);

CREATE INDEX IF NOT EXISTS idx_balls_match_seq ON balls (match_id, seq ASC);

CREATE TABLE IF NOT EXISTS predictions (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  match_id VARCHAR(50) NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  innings INTEGER NOT NULL,
  over_num INTEGER NOT NULL,
  bucket VARCHAR(10) NOT NULL CHECK (bucket IN ('0-5', '6-10', '11+')),
  points_awarded INTEGER,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (user_id, match_id, innings, over_num)
);

CREATE TABLE IF NOT EXISTS chat_messages (
  id SERIAL PRIMARY KEY,
  match_id VARCHAR(50) NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_name VARCHAR(100) NOT NULL,
  text TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
