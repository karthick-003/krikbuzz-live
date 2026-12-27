import { useState } from 'react';

export default function Scoreboard({ match, score, isOnline, user, onOpenAuth, onLogout }) {
  const [alertsOn, setAlertsOn] = useState(Notification?.permission === 'granted');

  const toggleAlerts = async () => {
    if (!('Notification' in window)) return alert('Browser notifications not supported');
    const perm = await Notification.requestPermission();
    setAlertsOn(perm === 'granted');
  };

  return (
    <header className="scoreboard" aria-live="polite">
      <div className="sb-top">
        <span className="badge-live">{isOnline ? '● LIVE' : '⚠ OFFLINE (CACHED)'}</span>
        <div className="sb-actions">
          <button onClick={toggleAlerts} className="btn-sm" aria-label="Toggle wicket notifications">
            {alertsOn ? '🔔 Alerts On' : '🔕 Wicket Alerts'}
          </button>
          {user ? (
            <button onClick={onLogout} className="btn-sm">Logout ({user.name})</button>
          ) : (
            <button onClick={onOpenAuth} className="btn-sm btn-primary">Login / Join</button>
          )}
        </div>
      </div>

      <div className="sb-main">
        <div>
          <h2>{match?.teamA || 'IND'} vs {match?.teamB || 'AUS'}</h2>
          <small>Innings {match?.innings || 1}</small>
        </div>
        <div className="sb-score">
          <strong>{score.runs}/{score.wickets}</strong>
          <span>({score.overs} ov) • CRR: {score.runRate}</span>
        </div>
      </div>
    </header>
  );
}
