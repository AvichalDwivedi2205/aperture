"use client";

import { useReveal } from "./useReveal";

const features = [
  {
    title: "ATS Screening",
    desc: "Every resume scored against your role requirements automatically. No manual review needed — ever.",
    iconBg: "#EFF6FF",
    icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#3B82F6" strokeWidth="1.75" strokeLinecap="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></svg>,
  },
  {
    title: "AI Voice Interviews",
    desc: "Structured voice interviews assess depth, communication, and role alignment for every shortlisted candidate.",
    iconBg: "#DBEAFE",
    icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#3B82F6" strokeWidth="1.75" strokeLinecap="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" /><path d="M19 10v2a7 7 0 0 1-14 0v-2" /><line x1="12" y1="19" x2="12" y2="23" /><line x1="8" y1="23" x2="16" y2="23" /></svg>,
  },
  {
    title: "Auto Reports",
    desc: "Detailed candidate reports with scores, strengths, concerns, and claims worth verifying — generated instantly.",
    iconBg: "#EFF6FF",
    icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#3B82F6" strokeWidth="1.75" strokeLinecap="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /></svg>,
  },
  {
    title: "Pipeline Tracking",
    desc: "Real-time view of every candidate's stage, from applied to offer. Nothing falls through the cracks.",
    iconBg: "#DBEAFE",
    icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#3B82F6" strokeWidth="1.75" strokeLinecap="round"><line x1="12" y1="20" x2="12" y2="10" /><line x1="18" y1="20" x2="18" y2="4" /><line x1="6" y1="20" x2="6" y2="16" /></svg>,
  },
];

export function FeaturesSection() {
  useReveal();

  return (
    <section className="features-section">
      <div className="container">
        <div className="reveal fade-up">
          <div className="section-label">Features</div>
          <h2 className="section-h2">Everything your pipeline needs.</h2>
        </div>
        <div className="features-grid">
          {features.map((f, i) => (
            <div
              key={i}
              className="feature-card reveal fade-up"
              style={{ "--delay": `${i * 80}ms` } as React.CSSProperties}
            >
              <div className="feature-icon" style={{ background: f.iconBg }}>{f.icon}</div>
              <div className="feature-title">{f.title}</div>
              <div className="feature-desc">{f.desc}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
