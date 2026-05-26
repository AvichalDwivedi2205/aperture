export function DashboardScreen() {
  return (
    <div className="db-content" style={{ background: "#F8FAFC" }}>
      <div className="db-header-row">
        <div>
          <div className="db-title">Dashboard</div>
          <div className="db-subtitle">All roles · May 2026</div>
        </div>
        <button className="db-new-btn">
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>{" "}
          New Role
        </button>
      </div>
      <div className="db-metrics">
        <MetricCard label="Total Applicants" value="332" color="#0F172A" iconBg="#EFF6FF"
          icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#3B82F6" strokeWidth="2" strokeLinecap="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></svg>}
        />
        <MetricCard label="ATS Passed" value="199" color="#1D4ED8" iconBg="#EFF6FF"
          icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#3B82F6" strokeWidth="2" strokeLinecap="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></svg>}
        />
        <MetricCard label="Interviews Done" value="46" color="#1D4ED8" iconBg="#DBEAFE"
          icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#3B82F6" strokeWidth="2" strokeLinecap="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" /><path d="M19 10v2a7 7 0 0 1-14 0v-2" /></svg>}
        />
        <MetricCard label="Strong Fits" value="18" color="#16A34A" iconBg="#F0FDF4"
          icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#22C55E" strokeWidth="2" strokeLinecap="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" /></svg>}
        />
      </div>
      <div className="db-sec-label">Active Roles</div>
      <div className="db-roles-grid">
        <RoleCard title="Senior Frontend Engineer" meta="Engineering · San Francisco · Remote" applied={142} screened={89} strong={8} />
        <RoleCard title="Product Designer" meta="Design · New York · Hybrid" applied={89} screened={52} strong={5} />
      </div>
    </div>
  );
}

function MetricCard({ label, value, color, iconBg, icon }: { label: string; value: string; color: string; iconBg: string; icon: React.ReactNode }) {
  return (
    <div className="db-metric-card">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <div className="db-metric-label">{label}</div>
          <div className="db-metric-val" style={{ color }}>{value}</div>
        </div>
        <div className="db-metric-icon" style={{ background: iconBg }}>{icon}</div>
      </div>
    </div>
  );
}

function RoleCard({ title, meta, applied, screened, strong }: { title: string; meta: string; applied: number; screened: number; strong: number }) {
  return (
    <div className="db-role-card">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <div className="db-role-title">{title}</div>
          <div className="db-role-meta">{meta}</div>
        </div>
        <span style={{ fontSize: 9, fontWeight: 700, padding: "2px 7px", borderRadius: 999, background: "#F0FDF4", color: "#16A34A", whiteSpace: "nowrap" }}>Active</span>
      </div>
      <div className="db-role-stats">
        <div className="db-role-stat"><span>{applied}</span> applied</div>
        <div className="db-role-stat"><span>{screened}</span> screened</div>
        <div className="db-role-stat"><span>{strong}</span> strong fits</div>
      </div>
    </div>
  );
}
