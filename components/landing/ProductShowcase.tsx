"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useReveal } from "./useReveal";
import { DashboardScreen } from "./screens/DashboardScreen";
import { PipelineScreen } from "./screens/PipelineScreen";
import { CandidateScreen } from "./screens/CandidateScreen";
import { RolesScreen } from "./screens/RolesScreen";

const screens = [
  { id: "dashboard", label: "Dashboard", desc: "Metrics & pipeline overview", url: "app.aperture.ai/dashboard", navIdx: 0 },
  { id: "pipeline", label: "Pipeline", desc: "Kanban stage view", url: "app.aperture.ai/pipeline", navIdx: 1 },
  { id: "candidate", label: "Candidate Report", desc: "AI interview analysis", url: "app.aperture.ai/candidates/olivia-chen", navIdx: 2 },
  { id: "roles", label: "Roles", desc: "Active job listings", url: "app.aperture.ai/roles", navIdx: 3 },
];

const navItems = [
  { icon: <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></svg>, label: "Dashboard" },
  { icon: <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="3" y="3" width="4" height="18" rx="1" /><rect x="10" y="6" width="4" height="15" rx="1" /><rect x="17" y="9" width="4" height="12" rx="1" /></svg>, label: "Pipeline" },
  { icon: <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></svg>, label: "Candidates" },
  { icon: <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="2" y="7" width="20" height="14" rx="2" /><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" /></svg>, label: "Roles" },
  { icon: <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /></svg>, label: "Reports" },
];

const CYCLE_MS = 5000;

export function ProductShowcase() {
  useReveal();
  const [current, setCurrent] = useState(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const fillRefs = useRef<(HTMLDivElement | null)[]>([]);

  const goTo = useCallback((idx: number) => {
    setCurrent(idx);
    fillRefs.current.forEach((fill, i) => {
      if (!fill) return;
      fill.style.animation = "none";
      fill.offsetHeight;
      fill.style.animation = "";
      if (i === idx) {
        fill.style.animationDuration = CYCLE_MS + "ms";
      }
    });
  }, []);

  const startCycle = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = setInterval(() => {
      setCurrent((prev) => {
        const next = (prev + 1) % screens.length;
        goTo(next);
        return next;
      });
    }, CYCLE_MS);
  }, [goTo]);

  useEffect(() => {
    goTo(0);
    startCycle();
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [goTo, startCycle]);

  const handleTabClick = (idx: number) => {
    goTo(idx);
    startCycle();
  };

  const screenComponents = [
    <DashboardScreen key="dash" />,
    <PipelineScreen key="pipe" />,
    <CandidateScreen key="cand" />,
    <RolesScreen key="roles" />,
  ];

  return (
    <section className="product-section">
      <div className="container">
        <div className="product-header reveal fade-up">
          <div className="section-label">The platform</div>
          <h2 className="section-h2">Your entire pipeline, one place.</h2>
          <p className="section-sub" style={{ margin: "0 auto" }}>
            From job post to offer letter — every stage tracked, scored, and transparent.
          </p>
        </div>

        <div className="browser-wrap reveal scale-in" style={{ "--delay": "100ms" } as React.CSSProperties}>
          <div className="browser-frame">
            <div className="browser-chrome">
              <div className="browser-dots">
                <div className="browser-dot" style={{ background: "#FF5F57" }} />
                <div className="browser-dot" style={{ background: "#FFBD2E" }} />
                <div className="browser-dot" style={{ background: "#28CA41" }} />
              </div>
              <div className="browser-url">
                <div className="browser-url-inner">
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#94A3B8" strokeWidth="2">
                    <rect x="3" y="11" width="18" height="11" rx="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                  <span>{screens[current].url}</span>
                </div>
              </div>
              <div style={{ width: 68 }} />
            </div>

            <div className="db-layout">
              <div className="db-sidebar">
                <div className="db-logo">
                  <div className="db-logo-mark">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round">
                      <circle cx="12" cy="12" r="3.5" />
                      <path d="M2 12h4M18 12h4M12 2v4M12 18v4" />
                    </svg>
                  </div>
                  Aperture
                </div>
                {navItems.map((item, i) => (
                  <div
                    key={i}
                    className={`db-nav-item${screens[current].navIdx === i ? " active" : ""}`}
                    style={i === 4 ? { marginTop: "auto" } : undefined}
                  >
                    {item.icon}
                    {item.label}
                  </div>
                ))}
              </div>

              <div className="screens-wrap">
                {screenComponents.map((comp, i) => (
                  <div key={i} className={`sc${current === i ? " active" : ""}`}>
                    {comp}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="showcase-tabs">
            {screens.map((s, i) => (
              <div
                key={i}
                className={`stab${current === i ? " active" : ""}`}
                onClick={() => handleTabClick(i)}
              >
                <span className="stab-label">{s.label}</span>
                <span className="stab-desc">{s.desc}</span>
                <div className="stab-bar">
                  <div
                    className="stab-fill"
                    ref={(el) => { fillRefs.current[i] = el; }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
