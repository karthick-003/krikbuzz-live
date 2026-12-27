import 'dotenv/config';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import { initDatabase } from './db/index.js';
import authRoutes from './routes/auth.js';
import matchRoutes from './routes/matches.js';
import predictionRoutes, { scoreCompletedOver } from './routes/predictions.js';
import chatRoutes from './routes/chat.js';
import askRoutes from './routes/ask.js';
import { setupWebSocket } from './services/wsHub.js';
import { startDemoLoop } from './services/simulator.js';
import { generateBallCommentary } from './services/ai.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.use(cors());
app.use(express.json());

// 1. API Routes MUST come first
app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', authRoutes);
app.use('/api/matches', matchRoutes);
app.use('/api/matches', predictionRoutes);
app.use('/api/matches', chatRoutes);
app.use('/api/matches', askRoutes);

// 2. Serve built React frontend in production AFTER /api routes
const clientDist = path.join(__dirname, '../../client/dist');
app.use(express.static(clientDist));
app.get('/{*path}', (req, res) => {
  res.sendFile(path.join(clientDist, 'index.html'));
});

app.locals.onBallSaved = (ballRow) => {
  generateBallCommentary(ballRow);
  if (ballRow.is_legal && ballRow.ball_in_over === 6) {
    scoreCompletedOver(ballRow.match_id, ballRow.innings, ballRow.over_num).catch(console.error);
  }
};

const server = http.createServer(app);
setupWebSocket(server);

const PORT = process.env.PORT || 3001;
initDatabase().then(() => {
  server.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    startDemoLoop((ball) => app.locals.onBallSaved(ball));
  });
});
