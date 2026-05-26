"use client";

import { useReveal } from "./useReveal";

const XIcon = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#EF4444" strokeWidth="2.5" strokeLinecap="round">
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

const CheckIcon = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#3B82F6" strokeWidth="2.5" strokeLinecap="round">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

const problems = [
  { title: "Reviewing 200+ resumes eats your week", desc: "Hours of manual triage for roles that should take minutes to screen." },
  { title: "Phone screens are inconsistent", desc: "Different interviewers, different standards. Your hiring is only as good as your mood that day." },
  { title: "Great candidates move on in days", desc: "Top talent moves fast. A 5-day review cycle means they've already accepted elsewhere." },
  { title: "No data to justify decisions", desc: "Gut feel isn't a strategy. You can't audit who you hired or why." },
];

const solutions = [
  { title: "ATS auto-filters by skills and fit", desc: "Every resume scored against your criteria in seconds. You only see the shortlist." },
  { title: "AI interviews everyone, fairly", desc: "Same structured interview for every candidate. Consistent, bias-aware, 24/7." },
  { title: "Ranked results, nothing missed", desc: "Every candidate scored and surfaced. Review the top 10%, not all 200." },
  { title: "Full reports on every decision", desc: "Scores, summaries, red flags, verified claims. Every hire, documented." },
];

export function ProblemSection() {
  useReveal();

  return (
    <section className="problem-section">
      <div className="container">
        <div className="problem-intro reveal fade-up">
          <div className="section-label">The problem</div>
          <h2 className="section-h2">Recruiting is broken.</h2>
          <p className="section-sub">
            Manual hiring is slow, inconsistent, and expensive — and top
            candidates don't wait around.
          </p>
        </div>
        <div className="problem-grid">
          <div>
            <div className="prob-col-label bad reveal fade-left" style={{ "--delay": "40ms" } as React.CSSProperties}>
              Without Aperture
            </div>
            {problems.map((item, i) => (
              <div
                key={i}
                className="prob-item reveal fade-left"
                style={{ "--delay": `${80 + i * 50}ms` } as React.CSSProperties}
              >
                <div className="prob-icon bad"><XIcon /></div>
                <div>
                  <div className="prob-title">{item.title}</div>
                  <div className="prob-desc">{item.desc}</div>
                </div>
              </div>
            ))}
          </div>
          <div>
            <div className="prob-col-label good reveal fade-right" style={{ "--delay": "40ms" } as React.CSSProperties}>
              With Aperture
            </div>
            {solutions.map((item, i) => (
              <div
                key={i}
                className="prob-item reveal fade-right"
                style={{ "--delay": `${80 + i * 50}ms` } as React.CSSProperties}
              >
                <div className="prob-icon good"><CheckIcon /></div>
                <div>
                  <div className="prob-title">{item.title}</div>
                  <div className="prob-desc">{item.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
