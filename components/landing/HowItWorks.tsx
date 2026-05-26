"use client";

import { useReveal } from "./useReveal";

const CheckSvg = () => (
  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#3B82F6" strokeWidth="3" strokeLinecap="round">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

const XSvg = () => (
  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#EF4444" strokeWidth="3" strokeLinecap="round">
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

const SuccessCheck = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#16A34A" strokeWidth="2.5" strokeLinecap="round">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

const miniWaveBars = [
  { h: "6px", d: ".9s", dl: "0s" }, { h: "16px", d: ".6s", dl: ".1s" },
  { h: "10px", d: ".75s", dl: ".2s" }, { h: "20px", d: ".5s", dl: ".05s" },
  { h: "14px", d: ".8s", dl: ".15s" }, { h: "22px", d: ".55s", dl: ".1s" },
  { h: "12px", d: ".7s", dl: ".25s" }, { h: "8px", d: ".9s", dl: ".05s" },
];

export function HowItWorks() {
  useReveal();

  return (
    <section className="how-section" id="how">
      <div className="container">
        <div className="how-header reveal fade-up">
          <div className="section-label">How it works</div>
          <h2 className="section-h2">
            From job post to offer in days,
            <br />
            not weeks.
          </h2>
          <p className="section-sub">
            Each step removes a manual bottleneck. By the end, you&apos;re only
            talking to people who&apos;ve already proven they belong.
          </p>
        </div>

        {/* Step 1 */}
        <div className="story-step reveal fade-up">
          <div className="story-text">
            <div className="story-num">01</div>
            <h3 className="story-title">Post your role.<br />Get a rubric instantly.</h3>
            <p className="story-desc">Paste your job description. Aperture reads it and generates a structured screening rubric — required skills, experience thresholds, deal-breakers — in under 10 seconds.</p>
          </div>
          <div className="story-visual">
            <div className="sv-card sv1">
              <div className="sv1-header">
                <div className="sv1-icon">📋</div>
                <div>
                  <div className="sv1-title">Senior Frontend Engineer</div>
                  <div className="sv1-sub">Engineering · Full-time · $150K–$190K</div>
                </div>
              </div>
              <div className="sv1-criteria">
                <div className="sv1-crit"><div className="sv1-crit-dot"><CheckSvg /></div>5+ years React / TypeScript</div>
                <div className="sv1-crit"><div className="sv1-crit-dot"><CheckSvg /></div>System design knowledge</div>
                <div className="sv1-crit"><div className="sv1-crit-dot"><CheckSvg /></div>Previous startup experience</div>
                <div className="sv1-crit"><div className="sv1-crit-dot" style={{ background: "#FEF2F2" }}><XSvg /></div><span style={{ color: "#EF4444" }}>Agency-only background</span></div>
              </div>
              <div className="sv1-success"><SuccessCheck />Screening criteria generated · 4 signals detected</div>
            </div>
          </div>
        </div>

        {/* Step 2 */}
        <div className="story-step flip reveal fade-up">
          <div className="story-text">
            <div className="story-num">02</div>
            <h3 className="story-title">Applications come in.<br />ATS scores them all.</h3>
            <p className="story-desc">Your branded job page goes live. Every applicant gets an ATS score against your rubric within minutes of applying — automatically.</p>
          </div>
          <div className="story-visual">
            <div className="sv-card sv2">
              {[
                { initials: "OC", name: "Olivia Chen", exp: "7y · System Design", score: "95", scoreBg: "#F0FDF4", scoreColor: "#16A34A", hue: 220, delay: ".1s" },
                { initials: "NK", name: "Nina Kowalski", exp: "8y · GraphQL", score: "92", scoreBg: "#F0FDF4", scoreColor: "#16A34A", hue: 280, delay: ".25s" },
                { initials: "SC", name: "Sarah Chen", exp: "4y · React", score: "91", scoreBg: "#F0FDF4", scoreColor: "#16A34A", hue: 160, delay: ".4s" },
                { initials: "MJ", name: "Marcus Johnson", exp: "5y · Node.js", score: "85", scoreBg: "#FFFBEB", scoreColor: "#92400E", hue: 40, delay: ".55s" },
                { initials: "AR", name: "Alex Rivera", exp: "2y · JavaScript", score: "62", scoreBg: "#FEF2F2", scoreColor: "#991B1B", hue: 0, delay: ".7s", dim: true },
              ].map((c) => (
                <div
                  key={c.initials}
                  className="cand-card-mini"
                  style={{
                    animation: `l-stackIn .4s ease both ${c.delay}`,
                    ...(c.dim ? { opacity: 0.55 } : {}),
                  }}
                >
                  <div
                    className="cc-avatar-mini"
                    style={{
                      background: c.dim ? "#F1F5F9" : `oklch(0.92 0.04 ${c.hue})`,
                      color: c.dim ? "#94A3B8" : `oklch(0.45 0.08 ${c.hue})`,
                    }}
                  >
                    {c.initials}
                  </div>
                  <div>
                    <div className="cc-name">{c.name}</div>
                    <div className="cc-exp">{c.exp}</div>
                  </div>
                  <div className="cc-score" style={{ background: c.scoreBg, color: c.scoreColor }}>{c.score}</div>
                </div>
              ))}
              <div style={{ padding: "9px 13px", fontSize: 10, color: "#94A3B8", borderTop: "1px solid #F1F5F9" }}>
                142 total · 89 passed ATS · scored in 4 min
              </div>
            </div>
          </div>
        </div>

        {/* Step 3 */}
        <div className="story-step reveal fade-up">
          <div className="story-text">
            <div className="story-num">03</div>
            <h3 className="story-title">AI conducts the<br />interview. 24/7.</h3>
            <p className="story-desc">Shortlisted candidates get a structured voice interview — conducted by Aperture, not you. Same questions for everyone. No scheduling, no bias, no bottleneck.</p>
          </div>
          <div className="story-visual">
            <div className="sv-card sv3">
              <div className="mini-orb" />
              <div className="mini-wave">
                {miniWaveBars.map((b, i) => (
                  <div key={i} className="mini-wb" style={{ "--h": b.h, "--d": b.d, "--dl": b.dl } as React.CSSProperties} />
                ))}
              </div>
              <div className="mini-transcript">
                <div className="mini-transcript-q">Aperture asks</div>
                Walk me through how you&apos;d architect a design system used by 200+ engineers.
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, color: "#475569" }}>
                <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#22C55E", boxShadow: "0 0 6px #22C55E", flexShrink: 0 }} />
                Sarah Chen · responding · 2:14 elapsed
              </div>
            </div>
          </div>
        </div>

        {/* Step 4 */}
        <div className="story-step flip reveal fade-up">
          <div className="story-text">
            <div className="story-num">04</div>
            <h3 className="story-title">You review the best.<br />Not all 200.</h3>
            <p className="story-desc">Every candidate ranked, scored, and summarized. Strengths, concerns, claims to verify — all waiting in your dashboard.</p>
          </div>
          <div className="story-visual">
            <div className="sv-card sv4">
              <div style={{ padding: "11px 15px", borderBottom: "1px solid #F1F5F9", fontSize: 11, fontWeight: 700, color: "#0F172A" }}>Ranked Shortlist · Sr. Frontend Engineer</div>
              {[
                { n: "01", initials: "OC", name: "Olivia Chen", sub: "ATS 95 · IV 93", badge: "Strong Fit", hue: 220, highlight: true },
                { n: "02", initials: "NK", name: "Nina Kowalski", sub: "ATS 92 · IV 88", badge: "Strong Fit", hue: 280, highlight: true },
                { n: "03", initials: "SC", name: "Sarah Chen", sub: "ATS 91 · IV 82", badge: "Strong Fit", hue: 160, highlight: false },
                { n: "04", initials: "MJ", name: "Marcus Johnson", sub: "ATS 85 · IV 71", badge: "Maybe", hue: 40, highlight: false, dim: true },
              ].map((r) => (
                <div key={r.n} className="rank-item" style={r.dim ? { opacity: 0.55 } : undefined}>
                  <div className="rank-n" style={r.highlight ? { color: "#3B82F6" } : undefined}>{r.n}</div>
                  <div className="rank-avatar" style={{ background: `oklch(0.92 0.04 ${r.hue})`, color: `oklch(0.45 0.08 ${r.hue})` }}>{r.initials}</div>
                  <div>
                    <div className="rank-name">{r.name}</div>
                    <div style={{ fontSize: 10, color: "#94A3B8" }}>{r.sub}</div>
                  </div>
                  <span className={`rank-badge ${r.badge === "Strong Fit" ? "badge-strong" : "badge-maybe"}`}>{r.badge}</span>
                </div>
              ))}
              <div style={{ padding: "9px 15px", fontSize: 10, color: "#94A3B8", borderTop: "1px solid #F1F5F9" }}>
                Showing top 4 of 89 screened · 22 interviewed
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
