import { useState } from 'react';
import { useAuth } from '../context/AuthContext';

export default function Predictions({ matchId, innings, currentOver }) {
  const { token } = useAuth();
  const targetOver = currentOver + 1;
  const [bucket, setBucket] = useState('6-10');
  const [status, setStatus] = useState('');

  const submitPrediction = async (e) => {
    e.preventDefault();
    if (!token) return setStatus('Please log in to predict.');
    setStatus('Submitting...');

    const res = await fetch(`/api/matches/${matchId}/predictions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ innings, over: targetOver, bucket }),
    });
    const data = await res.json();
    setStatus(res.ok ? `✅ Locked ${bucket} runs for Over ${targetOver}!` : `❌ ${data.error}`);
  };

  return (
    <section className="panel">
      <h3>Predict Over {targetOver} Runs</h3>
      <p className="hint">10 pts exact bucket • 3 pts adjacent bucket</p>
      <form onSubmit={submitPrediction} className="pred-form">
        <div className="bucket-group" role="radiogroup" aria-label="Select runs bucket">
          {['0-5', '6-10', '11+'].map((b) => (
            <button
              type="button"
              key={b}
              className={`bucket-btn ${bucket === b ? 'active' : ''}`}
              onClick={() => setBucket(b)}
            >
              {b} runs
            </button>
          ))}
        </div>
        <button type="submit" className="btn-primary">Lock Prediction</button>
      </form>
      {status && <p className="status-msg" role="status">{status}</p>}
    </section>
  );
}
