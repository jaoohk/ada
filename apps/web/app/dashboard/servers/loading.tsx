export default function ServersLoading() {
  return (
    <div className="stack" aria-busy="true" aria-live="polite">
      <div className="dash-head">
        <div>
          <div className="skeleton skeleton-title" />
          <div className="skeleton skeleton-line" />
        </div>
      </div>

      <div className="guild-list">
        {[0, 1, 2].map((index) => (
          <div key={index} className="skeleton skeleton-row" />
        ))}
      </div>
    </div>
  );
}
