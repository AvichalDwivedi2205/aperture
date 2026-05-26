export function PipelineScreen() {
  return (
    <div className="pipeline-content" style={{ background: "#F8FAFC" }}>
      <div className="db-header-row">
        <div>
          <div className="db-title">Pipeline</div>
          <div className="db-subtitle">Sr. Frontend Engineer · 142 candidates total</div>
        </div>
        <div style={{ display: "flex", gap: 7, alignItems: "center" }}>
          <div style={{ fontSize: 10, color: "#94A3B8", background: "#fff", border: "1px solid #E2E8F0", padding: "4px 10px", borderRadius: 6, fontWeight: 600 }}>Filter</div>
          <div style={{ fontSize: 10, color: "#94A3B8", background: "#fff", border: "1px solid #E2E8F0", padding: "4px 10px", borderRadius: 6, fontWeight: 600 }}>Sort: Score ↓</div>
        </div>
      </div>
      <div className="pipeline-board">
        <PipelineCol title="Applied" count={142}>
          <PipelineCard name="Marcus Johnson" sub="5y exp · Node.js" score="ATS: pending" scoreBg="#EFF6FF" scoreColor="#1D4ED8" />
          <PipelineCard name="Priya Sharma" sub="3y exp · React" score="ATS: pending" scoreBg="#EFF6FF" scoreColor="#1D4ED8" />
          <div className="pipeline-more">+140 more</div>
        </PipelineCol>
        <PipelineCol title="ATS Screened" count={89}>
          <PipelineCard name="Nina Kowalski" sub="8y exp · GraphQL" score="ATS: 92" scoreBg="#F0FDF4" scoreColor="#16A34A" />
          <PipelineCard name="James Liu" sub="6y exp · TypeScript" score="ATS: 88" scoreBg="#F0FDF4" scoreColor="#16A34A" />
          <div className="pipeline-more">+87 more</div>
        </PipelineCol>
        <PipelineCol title="AI Interviewed" count={46}>
          <PipelineCard name="Sarah Chen" sub="4y exp · React" score="IV: 91" scoreBg="#DBEAFE" scoreColor="#1D4ED8" />
          <PipelineCard name="Alex Rivera" sub="5y exp · Vue, React" score="IV: 84" scoreBg="#DBEAFE" scoreColor="#1D4ED8" />
          <div className="pipeline-more">+44 more</div>
        </PipelineCol>
        <PipelineCol title="Shortlisted" count={18}>
          <PipelineCard name="Olivia Chen" sub="7y exp · System Design" score="Overall: 94" scoreBg="#F0FDF4" scoreColor="#16A34A" borderColor="rgba(59,130,246,.25)" />
          <PipelineCard name="Nina Kowalski" sub="8y exp · GraphQL" score="Overall: 91" scoreBg="#F0FDF4" scoreColor="#16A34A" borderColor="rgba(59,130,246,.25)" />
          <div className="pipeline-more">+16 more</div>
        </PipelineCol>
        <PipelineCol title="Offer" count={3}>
          <div className="pipeline-card" style={{ borderColor: "rgba(34,197,94,.3)", background: "#F0FDF4" }}>
            <div className="pipeline-card-name" style={{ color: "#166534" }}>James Liu</div>
            <div className="pipeline-card-sub" style={{ color: "#4ADE80" }}>Offer sent</div>
            <div className="pipeline-card-score" style={{ background: "#dcfce7", color: "#15803d" }}>Pending reply</div>
          </div>
          <div className="pipeline-more">+2 more</div>
        </PipelineCol>
      </div>
    </div>
  );
}

function PipelineCol({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  return (
    <div className="pipeline-col">
      <div className="pipeline-col-head">
        <span className="pipeline-col-title">{title}</span>
        <span className="pipeline-col-count">{count}</span>
      </div>
      {children}
    </div>
  );
}

function PipelineCard({ name, sub, score, scoreBg, scoreColor, borderColor }: { name: string; sub: string; score: string; scoreBg: string; scoreColor: string; borderColor?: string }) {
  return (
    <div className="pipeline-card" style={borderColor ? { borderColor } : undefined}>
      <div className="pipeline-card-name">{name}</div>
      <div className="pipeline-card-sub">{sub}</div>
      <div className="pipeline-card-score" style={{ background: scoreBg, color: scoreColor }}>{score}</div>
    </div>
  );
}
