export default function Leaderboard({ entries }) {
  if (!entries.length) return <p className="empty-state">No fan points scored yet.</p>;

  return (
    <section className="panel" aria-label="Live leaderboard">
      <h3>Live Fan Leaderboard</h3>
      <ul className="lb-list">
        {entries.map((u) => (
          <li key={u.userId} className="lb-row">
            <span>#{u.rank} {u.name}</span>
            <strong>{u.points} pts</strong>
          </li>
        ))}
      </ul>
    </section>
  );
}
