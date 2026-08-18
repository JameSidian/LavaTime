export function SuggestedSteps() {
  return (
    <>
      <header style={{ marginBottom: 16 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 9, marginBottom: 3 }}>
          <h2 className="lp-h2" style={{ margin: 0 }}>
            Suggested steps
          </h2>
          <span className="tag tag-phase">Phase 1</span>
        </div>
        <p className="lp-sub" style={{ maxWidth: "70ch" }}>
          Everything is entered by hand in v1. Later, Loadpath watches the session and drafts steps here —
          confirm to log, or open one to add reasoning before it goes in. Nothing is saved until you confirm.
        </p>
      </header>
      <div className="inbox-banner">
        <span className="dot" />
        <span style={{ fontSize: 12.5, color: "#4c505e" }}>
          Watcher is off. Manual logging is the whole product until Phase 1.
        </span>
      </div>
      <p className="empty">Inbox clear. Log a step from the sidebar or from any task.</p>
    </>
  );
}
