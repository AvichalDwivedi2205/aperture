export function CandidateScreen() {
  return (
    <div className="cand-content" style={{ background: "#F8FAFC" }}>
      <div className="cand-head">
        <div className="cand-avatar-lg">OC</div>
        <div className="cand-head-info">
          <div className="cand-head-name">Olivia Chen</div>
          <div className="cand-head-role">Sr. Frontend Engineer applicant · Applied 3 days ago</div>
        </div>
        <div className="cand-head-actions">
          <button className="cand-action-btn" style={{ background: "#EFF6FF", color: "#1D4ED8" }}>Download Report</button>
          <button className="cand-action-btn" style={{ background: "#3B82F6", color: "#fff" }}>Move to Offer →</button>
        </div>
      </div>
      <div className="cand-body">
        <div className="cand-scores">
          <div className="cand-overall">
            <div className="cand-overall-val">94</div>
            <div className="cand-overall-label">Strong Fit</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <ScoreBar label="ATS Score" value={95} />
            <ScoreBar label="Interview" value={93} />
            <ScoreBar label="Communication" value={91} />
            <ScoreBar label="Technical Depth" value={96} />
          </div>
          <div>
            <div style={{ fontSize: 10, fontWeight: 700, color: "#94A3B8", textTransform: "uppercase", letterSpacing: ".05em", marginBottom: 6 }}>Strengths</div>
            <div className="tag-row">
              <span className="tag tag-green">System Design</span>
              <span className="tag tag-green">TypeScript</span>
              <span className="tag tag-blue">Leadership</span>
              <span className="tag tag-blue">React</span>
              <span className="tag tag-amber">Startup exp.</span>
            </div>
          </div>
        </div>
        <div className="cand-interview">
          <div>
            <div className="interview-label">Interview summary</div>
            <div className="interview-a">
              Olivia demonstrated exceptional depth in frontend architecture and clearly articulated her experience leading cross-functional teams at scale. Her design-system work at Stripe was particularly impressive.
            </div>
          </div>
          <div style={{ borderTop: "1px solid #E2E8F0", paddingTop: 10 }}>
            <div className="interview-label">Q: How would you architect a design system for 200+ engineers?</div>
            <div className="interview-a" style={{ marginTop: 4 }}>
              &quot;I&apos;d start with a token-first approach — semantic color, spacing, and type tokens that abstract the visual decisions from the implementation...&quot;
            </div>
          </div>
          <div style={{ borderTop: "1px solid #E2E8F0", paddingTop: 10 }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: "#94A3B8", textTransform: "uppercase", letterSpacing: ".05em", marginBottom: 6 }}>Flags to verify</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
              <div className="flag-item"><div className="flag-dot" style={{ background: "#22C55E" }} />7 years experience — matches LinkedIn</div>
              <div className="flag-item"><div className="flag-dot" style={{ background: "#F59E0B" }} />Claims Stripe design system lead — verify with ref</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ScoreBar({ label, value }: { label: string; value: number }) {
  return (
    <div className="score-row">
      <span className="score-label">{label}</span>
      <div className="score-bar-track">
        <div className="score-bar-fill" style={{ width: `${value}%` }} />
      </div>
      <span className="score-val">{value}</span>
    </div>
  );
}
