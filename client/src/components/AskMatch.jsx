import { useState } from 'react';
import { useAuth } from '../context/AuthContext';

export default function AskMatch({ matchId }) {
  const { token } = useAuth();
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);

  const askAI = async (qText) => {
    const query = (qText ?? question).trim();
    if (!query) return;
    if (!token) return setAnswer('Please log in to ask the match.');

    setLoading(true);
    const res = await fetch(`/api/matches/${matchId}/ask`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ question: query }),
    });
    const data = await res.json();
    const reply = data.answer || data.error;
    setAnswer(reply);
    setLoading(false);

    if ('speechSynthesis' in window && data.answer) {
      window.speechSynthesis.speak(new SpeechSynthesisUtterance(data.answer));
    }
  };

  const startVoice = () => {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) return alert('Voice recognition not supported in this browser.');
    const rec = new SpeechRec();
    rec.lang = 'en-IN';
    rec.onstart = () => setListening(true);
    rec.onend = () => setListening(false);
    rec.onresult = (e) => {
      const spoken = e.results[0][0].transcript;
      setQuestion(spoken);
      askAI(spoken);
    };
    rec.start();
  };

  return (
    <section className="panel">
      <h3>Ask the Match (Grounded AI)</h3>
      <form onSubmit={(e) => { e.preventDefault(); askAI(); }} className="inline-form">
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="e.g. Who is the top scorer?"
          aria-label="Ask a cricket stats question"
        />
        <button type="button" onClick={startVoice} className="btn-sm" aria-label="Voice input">
          {listening ? '🔴' : '🎤'}
        </button>
        <button type="submit" className="btn-primary" disabled={loading}>Ask</button>
      </form>
      {loading && <p className="hint">Checking match scorecard...</p>}
      {answer && <div className="ai-answer" role="status">🤖 {answer}</div>}
    </section>
  );
}
