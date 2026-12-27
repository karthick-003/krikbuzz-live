import { useEffect, useRef, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import Scoreboard from './components/Scoreboard';
import BallFeed from './components/BallFeed';
import Predictions from './components/Predictions';
import Leaderboard from './components/Leaderboard';
import FanChat from './components/FanChat';
import AskMatch from './components/AskMatch';
import AuthModal from './components/AuthModal';
import './styles/App.css';

function MatchCenter() {
  const { user, logout } = useAuth();
  const [match, setMatch] = useState(null);
  const [balls, setBalls] = useState(() => JSON.parse(localStorage.getItem('kb_balls') || '[]'));
  const [score, setScore] = useState(() => JSON.parse(localStorage.getItem('kb_score') || '{"runs":0,"wickets":0,"overs":"0.0","runRate":0}'));
  const [leaderboard, setLeaderboard] = useState([]);
  const [messages, setMessages] = useState([]);
  const [tab, setTab] = useState('feed');
  const [loading, setLoading] = useState(true);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [showAuth, setShowAuth] = useState(false);

  const lastSeqRef = useRef(balls.length ? balls[balls.length - 1].seq : 0);

  // Track online/offline status for PWA scorecard mode
  useEffect(() => {
    const on = () => setIsOnline(true);
    const off = () => setIsOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);

  // Initial load + WebSocket with automatic ?since=<seq> reconnect
  useEffect(() => {
    let ws;
    let retryTimer;

    async function initData() {
      try {
        const [mRes, lbRes] = await Promise.all([
          fetch('/api/matches'),
          fetch('/api/matches/demo/leaderboard'),
        ]);
        const mData = await mRes.json();
        const lbData = await lbRes.json();
        const demo = mData.matches?.find((m) => m.id === 'demo');
        if (demo) {
          setMatch(demo);
          setScore({ runs: demo.runs, wickets: demo.wickets, overs: demo.overs, runRate: demo.runRate });
        }
        setLeaderboard(lbData.leaderboard || []);
      } catch {
        // Offline fallback uses cached localStorage state
      } finally {
        setLoading(false);
      }
    }

    function connectWS() {
      const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
      ws = new WebSocket(`${proto}://${window.location.host}/ws?matchId=demo&since=${lastSeqRef.current}`);

      ws.onmessage = (e) => {
        const msg = JSON.parse(e.data);

        if (msg.type === 'ball') {
          lastSeqRef.current = Math.max(lastSeqRef.current, msg.seq);
          setScore(msg.score);
          localStorage.setItem('kb_score', JSON.stringify(msg.score));

          setBalls((prev) => {
            if (prev.some((b) => b.seq === msg.seq)) return prev;
            const next = [...prev.slice(-60), msg];
            localStorage.setItem('kb_balls', JSON.stringify(next));
            return next;
          });

          if (msg.isWicket && Notification?.permission === 'granted') {
            new Notification('WICKET! 🚨', {
              body: `${msg.batter} OUT! Score: ${msg.score.runs}/${msg.score.wickets} (${msg.score.overs})`,
            });
          }
        } else if (msg.type === 'commentary') {
          setBalls((prev) => prev.map((b) => (b.seq === msg.seq ? { ...b, commentary: msg.text } : b)));
        } else if (msg.type === 'leaderboard') {
          setLeaderboard(msg.leaderboard);
        } else if (msg.type === 'chat') {
          setMessages((prev) => {
            if (msg.message?.id && prev.some((m) => m.id === msg.message.id)) return prev;
            return [...prev.slice(-49), msg.message];
          });
        }
      };

      ws.onclose = () => {
        retryTimer = setTimeout(connectWS, 1500);
      };
    }

    initData();
    connectWS();
    return () => { clearTimeout(retryTimer); ws?.close(); };
  }, []);

  const currentOver = Math.floor(Number(score.overs.split('.')[0]) || 0) + 1;

  return (
    <div className="app-shell">
      <Scoreboard
        match={match}
        score={score}
        isOnline={isOnline}
        user={user}
        onOpenAuth={() => setShowAuth(true)}
        onLogout={logout}
      />

      <main className="main-content">
        {tab === 'feed' && <BallFeed balls={balls} loading={loading} />}
        {tab === 'predict' && <Predictions matchId="demo" innings={match?.innings || 1} currentOver={currentOver} />}
        {tab === 'ranks' && <Leaderboard entries={leaderboard} />}
        {tab === 'chat' && <FanChat matchId="demo" messages={messages} />}
        {tab === 'ask' && <AskMatch matchId="demo" />}
      </main>

      <nav className="bottom-nav" aria-label="Match sections">
        {[
          ['feed', '🏏 Live'],
          ['predict', '🎯 Predict'],
          ['ranks', '🏆 Ranks'],
          ['chat', '💬 Chat'],
          ['ask', '🤖 Ask AI'],
        ].map(([key, label]) => (
          <button
            key={key}
            className={`nav-btn ${tab === key ? 'active' : ''}`}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </nav>

      {showAuth && <AuthModal onClose={() => setShowAuth(false)} />}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <MatchCenter />
    </AuthProvider>
  );
}
