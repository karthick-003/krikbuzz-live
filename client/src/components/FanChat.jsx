import { useState } from 'react';
import { useAuth } from '../context/AuthContext';

export default function FanChat({ matchId, messages }) {
  const { token } = useAuth();
  const [text, setText] = useState('');
  const [error, setError] = useState('');

  const sendMessage = async (e) => {
    e.preventDefault();
    if (!token) return setError('Please log in to chat.');
    setError('');

    const res = await fetch(`/api/matches/${matchId}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ text }),
    });
    const data = await res.json();
    if (!res.ok) setError(data.error);
    else setText('');
  };

  return (
    <section className="panel">
      <div className="chat-box" aria-live="polite">
        {!messages.length && <p className="empty-state">Be the first to cheer!</p>}
        {messages.map((m, i) => (
          <div key={m.id || i} className="chat-msg">
            <strong>{m.user_name}: </strong><span>{m.text}</span>
          </div>
        ))}
      </div>
      {error && <p className="error-banner" role="alert">⚠️ {error}</p>}
      <form onSubmit={sendMessage} className="inline-form">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Say something nice (5 msgs / 10s)..."
          aria-label="Chat message"
        />
        <button type="submit" className="btn-primary">Send</button>
      </form>
    </section>
  );
}
