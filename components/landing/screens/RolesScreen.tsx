export function RolesScreen() {
  return (
    <div className="roles-content" style={{ background: "#F8FAFC" }}>
      <div className="db-header-row">
        <div>
          <div className="db-title">Roles</div>
          <div className="db-subtitle">3 active · 1 draft</div>
        </div>
        <button className="db-new-btn">
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>{" "}
          New Role
        </button>
      </div>

      <RoleRow
        icon={<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#3B82F6" strokeWidth="2" strokeLinecap="round"><polyline points="16 18 22 12 16 6" /><polyline points="8 6 2 12 8 18" /></svg>}
        title="Senior Frontend Engineer"
        meta="Engineering · Remote · $150K–$190K · Posted 12 days ago"
        applied={142} interviewed={46} strong={8} fill={62} status="Active"
      />
      <RoleRow
        icon={<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#3B82F6" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="10" /><circle cx="12" cy="10" r="3" /><path d="M7 20.662V19a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v1.662" /></svg>}
        title="Product Designer"
        meta="Design · Hybrid NYC · $120K–$150K · Posted 8 days ago"
        applied={89} interviewed={22} strong={5} fill={45} status="Active"
      />
      <RoleRow
        icon={<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#3B82F6" strokeWidth="2" strokeLinecap="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2" /></svg>}
        title="Growth Lead"
        meta="Marketing · Remote · $100K–$130K · Posted 2 days ago"
        applied={31} interviewed={0} strong={0} fill={12} status="Active"
      />
      <div className="role-item" style={{ opacity: 0.55 }}>
        <div className="role-item-icon" style={{ background: "#F1F5F9" }}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="12" y1="18" x2="12" y2="12" />
            <line x1="9" y1="15" x2="15" y2="15" />
          </svg>
        </div>
        <div className="role-item-info">
          <div className="role-item-title" style={{ color: "#64748B" }}>Head of Engineering</div>
          <div className="role-item-meta">Leadership · Remote · Draft — not published</div>
        </div>
        <div className="role-item-right">
          <span className="role-badge" style={{ background: "#F1F5F9", color: "#64748B" }}>Draft</span>
        </div>
      </div>
    </div>
  );
}

function RoleRow({ icon, title, meta, applied, interviewed, strong, fill, status }: {
  icon: React.ReactNode; title: string; meta: string;
  applied: number; interviewed: number; strong: number; fill: number; status: string;
}) {
  return (
    <div className="role-item">
      <div className="role-item-icon">{icon}</div>
      <div className="role-item-info">
        <div className="role-item-title">{title}</div>
        <div className="role-item-meta">{meta}</div>
      </div>
      <div className="role-item-right">
        <div className="role-mini-stat"><strong>{applied}</strong>Applied</div>
        <div className="role-mini-stat"><strong>{interviewed}</strong>Interviewed</div>
        <div className="role-mini-stat"><strong style={{ color: "#16A34A" }}>{strong}</strong>Strong fits</div>
        <div className="role-progress-wrap">
          <div className="role-progress-label">Pipeline fill</div>
          <div className="role-progress-track"><div className="role-progress-fill" style={{ width: `${fill}%` }} /></div>
        </div>
        <span className="role-badge" style={{ background: "#F0FDF4", color: "#16A34A" }}>{status}</span>
      </div>
    </div>
  );
}
