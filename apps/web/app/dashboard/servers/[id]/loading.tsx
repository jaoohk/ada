export default function GuildLoading() {
  return (
    <div className="stack" aria-busy="true" aria-live="polite">
      <div className="dash-head">
        <div>
          <div className="skeleton skeleton-title" />
          <div className="skeleton skeleton-line" />
        </div>
      </div>
      <div className="stat-grid">
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className="skeleton" style={{ height: 96 }} />
        ))}
      </div>
      <div className="skeleton" style={{ height: 160 }} />
    </div>
  );
}
