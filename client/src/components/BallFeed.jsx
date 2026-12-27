export default function BallFeed({ balls, loading }) {
  if (loading) return <p className="empty-state">Loading live feed...</p>;
  if (!balls.length) return <p className="empty-state">Waiting for first delivery...</p>;

  return (
    <section className="panel" aria-label="Ball by ball feed">
      {[...balls].reverse().map((b) => (
        <article key={b.seq} className={`ball-card ${b.isWicket ? 'wicket' : b.runs >= 4 ? 'boundary' : ''}`}>
          <div className="ball-header">
            <span className="over-pill">{b.over - 1}.{b.ballInOver}</span>
            <strong>{b.bowler} to {b.batter}</strong>
            <span className="run-badge">
              {b.isWicket ? 'W' : b.extraType ? `${b.runs}${b.extraType}` : b.runs}
            </span>
          </div>
          {b.commentary && <p className="commentary">🎙️ {b.commentary}</p>}
        </article>
      ))}
    </section>
  );
}
