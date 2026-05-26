"use client";

import { useState, useEffect, useCallback } from "react";
import Image from "next/image";
import "./deck.css";

const TOTAL_SLIDES = 4;

export default function DeckPage() {
  const [current, setCurrent] = useState(0);

  const goTo = useCallback((idx: number) => {
    if (idx >= 0 && idx < TOTAL_SLIDES) setCurrent(idx);
  }, []);

  const prev = useCallback(() => goTo(current - 1), [current, goTo]);
  const next = useCallback(() => goTo(current + 1), [current, goTo]);

  /* Keyboard navigation */
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === " ") {
        e.preventDefault();
        next();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        prev();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [next, prev]);

  /* Fullscreen toggle */
  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  }, []);

  return (
    <div className="deck">
      {/* ── Branding ── */}
      <div className="deck-brand">
        <div className="deck-brand-mark">
          <svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <circle cx="12" cy="12" r="4" />
            <line x1="21.17" y1="8" x2="12" y2="8" />
            <line x1="3.95" y1="6.06" x2="8.54" y2="14" />
            <line x1="10.88" y1="21.94" x2="15.46" y2="14" />
          </svg>
        </div>
        <span className="deck-brand-text">Aperture</span>
      </div>

      {/* ── Fullscreen button ── */}
      <button className="deck-fullscreen" onClick={toggleFullscreen} aria-label="Toggle fullscreen">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M8 3H5a2 2 0 00-2 2v3m18 0V5a2 2 0 00-2-2h-3m0 18h3a2 2 0 002-2v-3M3 16v3a2 2 0 002 2h3" />
        </svg>
      </button>

      {/* ── Slides track ── */}
      <div className="deck-track" style={{ transform: `translateX(-${current * 100}vw)` }}>

        {/* ═══ SLIDE 1: The Problem ═══ */}
        <section className="deck-slide" data-active={current === 0}>
          <div className="deck-slide-content">
            <p className="deck-eyebrow">THE PAIN POINT</p>
            <h1 className="deck-title">The Recruiting Bottleneck</h1>
            <p className="deck-subtitle">
              Manual resume screening and scheduling waste 70% of recruiter time
              and lose top-tier talent to latency.
            </p>
            <div className="deck-cards">
              <div className="deck-card">
                <span className="deck-card-icon">📄</span>
                <div className="deck-card-body">
                  <h3>Volume Overload</h3>
                  <p>Recruiters spend hours scanning hundreds of resumes — over 75% of applications are never reviewed.</p>
                </div>
              </div>
              <div className="deck-card">
                <span className="deck-card-icon">📅</span>
                <div className="deck-card-body">
                  <h3>Scheduling Friction</h3>
                  <p>Coordinating initial calls takes days of back-and-forth, leading to candidate drop-off.</p>
                </div>
              </div>
              <div className="deck-card">
                <span className="deck-card-icon">⚖️</span>
                <div className="deck-card-body">
                  <h3>Inconsistent Quality</h3>
                  <p>Fatigue and human bias lead to subjective, poorly structured interview evaluations.</p>
                </div>
              </div>
            </div>
          </div>
          <div className="deck-slide-visual">
            <Image
              src="/images/deck/problem.png"
              alt="Recruiting bottleneck illustration"
              width={520}
              height={380}
              className="deck-slide-image"
              priority
            />
          </div>
        </section>

        {/* ═══ SLIDE 2: Solution & User Journey ═══ */}
        <section className="deck-slide" data-active={current === 1}>
          <div className="deck-slide-content">
            <p className="deck-eyebrow">THE SOLUTION</p>
            <h1 className="deck-title">Autonomous Voice Screening</h1>
            <p className="deck-subtitle">
              Automated screening turns applications into recruiter-ready shortlists.
            </p>
            <div className="deck-journey">
              <div className="deck-journey-step">
                <span className="deck-journey-num">1</span>
                <div className="deck-journey-body">
                  <h3>Candidate Applies</h3>
                  <p>Resume upload with automated profile extraction.</p>
                </div>
              </div>
              <div className="deck-journey-step">
                <span className="deck-journey-num">2</span>
                <div className="deck-journey-body">
                  <h3>ATS Match Scoring</h3>
                  <p>AI parses and scores resume against role rubric.</p>
                </div>
              </div>
              <div className="deck-journey-step">
                <span className="deck-journey-num">3</span>
                <div className="deck-journey-body">
                  <h3>AI Voice Interview</h3>
                  <p>5-10 min live voice session with AI interviewer.</p>
                </div>
              </div>
              <div className="deck-journey-step">
                <span className="deck-journey-num">4</span>
                <div className="deck-journey-body">
                  <h3>Recruiter Shortlist</h3>
                  <p>Structured report with scores and transcript.</p>
                </div>
              </div>
            </div>
          </div>
          <div className="deck-slide-visual">
            <Image
              src="/images/deck/solution.png"
              alt="AI voice screening solution flow"
              width={520}
              height={380}
              className="deck-slide-image"
            />
          </div>
        </section>

        {/* ═══ SLIDE 3: Tech Stack ═══ */}
        <section className="deck-slide" data-active={current === 2}>
          <div className="deck-slide-content">
            <p className="deck-eyebrow">TECHNOLOGY</p>
            <h1 className="deck-title">Engineered for Realtime Scale</h1>
            <p className="deck-subtitle">
              Built on modern, low-latency infrastructure optimized for conversational AI.
            </p>
            <div className="deck-tech-grid">
              <div className="deck-tech-card">
                <span className="deck-tech-card-icon">⚡</span>
                <h3>Next.js &amp; Bun</h3>
                <p>Ultra-fast rendering &amp; serverless endpoints</p>
              </div>
              <div className="deck-tech-card">
                <span className="deck-tech-card-icon">🗄️</span>
                <h3>Convex Cloud</h3>
                <p>Realtime database &amp; durable LLM workflows</p>
              </div>
              <div className="deck-tech-card">
                <span className="deck-tech-card-icon">🎙️</span>
                <h3>LiveKit Cloud</h3>
                <p>WebRTC voice rooms &amp; agent streaming</p>
              </div>
              <div className="deck-tech-card">
                <span className="deck-tech-card-icon">🗣️</span>
                <h3>ElevenLabs</h3>
                <p>Sub-500ms speech-to-text &amp; text-to-speech</p>
              </div>
              <div className="deck-tech-card">
                <span className="deck-tech-card-icon">🧠</span>
                <h3>Gemini &amp; OpenAI</h3>
                <p>Multi-model LLM reasoning &amp; evaluation</p>
              </div>
              <div className="deck-tech-card">
                <span className="deck-tech-card-icon">🔐</span>
                <h3>Clerk Auth</h3>
                <p>Secure organization-level authentication</p>
              </div>
            </div>
          </div>
          <div className="deck-slide-visual">
            <Image
              src="/images/deck/techstack.png"
              alt="Aperture tech stack architecture"
              width={520}
              height={380}
              className="deck-slide-image"
            />
          </div>
        </section>

        {/* ═══ SLIDE 4: Target Audience ═══ */}
        <section className="deck-slide" data-active={current === 3}>
          <div className="deck-slide-content">
            <p className="deck-eyebrow">WHO WE SERVE</p>
            <h1 className="deck-title">Empowering Recruiting Teams</h1>
            <p className="deck-subtitle">
              Reclaiming recruiter time while achieving 100% application coverage.
            </p>
            <div className="deck-cards">
              <div className="deck-card">
                <span className="deck-card-icon">🚀</span>
                <div className="deck-card-body">
                  <h3>High-Growth Startups</h3>
                  <p>Scale hiring rapidly without dedicated HR infrastructure.</p>
                </div>
              </div>
              <div className="deck-card">
                <span className="deck-card-icon">📞</span>
                <div className="deck-card-body">
                  <h3>High-Volume Operations</h3>
                  <p>Customer support, sales &amp; retail roles where velocity is critical.</p>
                </div>
              </div>
              <div className="deck-card">
                <span className="deck-card-icon">🔬</span>
                <div className="deck-card-body">
                  <h3>Engineering &amp; Specialized Teams</h3>
                  <p>Rigorous technical rubrics for precise, unbiased skill screening.</p>
                </div>
              </div>
            </div>
            <div className="deck-stat-bar">
              <div className="deck-stat-item">
                <div className="deck-stat-value">90%</div>
                <div className="deck-stat-label">faster</div>
              </div>
              <div className="deck-stat-item">
                <div className="deck-stat-value">100%</div>
                <div className="deck-stat-label">coverage</div>
              </div>
              <div className="deck-stat-item">
                <div className="deck-stat-value">Zero</div>
                <div className="deck-stat-label">overhead</div>
              </div>
            </div>
          </div>
          <div className="deck-slide-visual">
            <Image
              src="/images/deck/audience.png"
              alt="Target audience: recruiting teams"
              width={520}
              height={380}
              className="deck-slide-image"
            />
          </div>
        </section>
      </div>

      {/* ── Bottom navigation ── */}
      <nav className="deck-nav">
        <button className="deck-nav-btn" onClick={prev} disabled={current === 0} aria-label="Previous slide">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>

        <div className="deck-dots">
          {Array.from({ length: TOTAL_SLIDES }, (_, i) => (
            <button
              key={i}
              className={`deck-dot${i === current ? " active" : ""}`}
              onClick={() => goTo(i)}
              aria-label={`Go to slide ${i + 1}`}
            />
          ))}
        </div>

        <span className="deck-counter">
          {current + 1} / {TOTAL_SLIDES}
        </span>

        <button className="deck-nav-btn" onClick={next} disabled={current === TOTAL_SLIDES - 1} aria-label="Next slide">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 18l6-6-6-6" />
          </svg>
        </button>
      </nav>
    </div>
  );
}
