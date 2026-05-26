"use client";

import { useRef, useState } from "react";
import { SignInButton } from "@clerk/nextjs";

const waveBars = [
  { h: "6px", d: ".9s", dl: "0s" },
  { h: "20px", d: ".6s", dl: ".08s" },
  { h: "14px", d: ".75s", dl: ".16s" },
  { h: "28px", d: ".5s", dl: ".05s" },
  { h: "18px", d: ".8s", dl: ".2s" },
  { h: "32px", d: ".55s", dl: ".12s" },
  { h: "22px", d: ".7s", dl: ".25s" },
  { h: "10px", d: ".9s", dl: ".03s" },
  { h: "26px", d: ".6s", dl: ".18s" },
  { h: "16px", d: ".72s", dl: ".07s" },
  { h: "30px", d: ".5s", dl: ".22s" },
  { h: "12px", d: ".85s", dl: ".1s" },
  { h: "24px", d: ".65s", dl: ".15s" },
  { h: "8px", d: ".9s", dl: ".28s" },
];

export function HeroSection() {
  const questionRef = useRef<HTMLDivElement>(null);
  const statusRef = useRef<HTMLSpanElement>(null);
  const [hovered, setHovered] = useState(false);

  const handleEnter = () => {
    setHovered(true);
    const q = questionRef.current;
    const s = statusRef.current;
    if (q && s) {
      q.style.opacity = "0";
      s.style.opacity = "0";
      setTimeout(() => {
        q.innerHTML =
          'Walk me through your approach to building scalable systems.<span class="orb-cursor"></span>';
        s.textContent = "Sarah Chen is responding...";
        q.style.opacity = "1";
        s.style.opacity = "1";
      }, 200);
    }
  };

  const handleLeave = () => {
    setHovered(false);
    const q = questionRef.current;
    const s = statusRef.current;
    if (q && s) {
      q.style.opacity = "0";
      s.style.opacity = "0";
      setTimeout(() => {
        q.innerHTML =
          'Tell me about a challenging project you led recently.<span class="orb-cursor"></span>';
        s.textContent = "Interviewing Sarah Chen";
        q.style.opacity = "1";
        s.style.opacity = "1";
      }, 200);
    }
  };

  return (
    <section className="hero">
      <div className="hero-grid" />
      <div className="hero-aura" />
      <div className="hero-aura2" />
      <div className="hero-inner">
        <div className="hero-left">
          <div className="hero-badge">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
            </svg>
            AI-powered recruiting
          </div>
          <h1 className="hero-h1">
            Hiring on
            <br />
            <em>autopilot.</em>
          </h1>
          <p className="hero-sub">
            Stop drowning in resumes. Aperture screens, interviews, and ranks
            your candidates automatically — so you only meet the ones worth your
            time.
          </p>
          <div className="hero-actions">
            <SignInButton mode="modal">
              <button className="btn-hero">
                Get Started{" "}
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </button>
            </SignInButton>
            <button
              className="hero-ghost-link"
              onClick={() =>
                document.getElementById("how")?.scrollIntoView({ behavior: "smooth" })
              }
            >
              See how it works →
            </button>
          </div>
        </div>
        <div className="hero-right">
          <div
            className="orb-scene"
            onMouseEnter={handleEnter}
            onMouseLeave={handleLeave}
          >
            <div className="orb-glow" />
            <div className="orb-ring-outer" />
            <div className="orb-ring-inner" />
            <div className="orb" />
            <div className="orb-wave">
              {waveBars.map((b, i) => (
                <div
                  key={i}
                  className="wb"
                  style={
                    { "--h": b.h, "--d": b.d, "--dl": b.dl } as React.CSSProperties
                  }
                />
              ))}
            </div>
            <div className="orb-bubble">
              <div className="orb-bubble-label">Aperture is asking</div>
              <div
                ref={questionRef}
                className="orb-bubble-text"
                style={{ transition: "opacity .2s" }}
              >
                Tell me about a challenging project you led recently.
                <span className="orb-cursor" />
              </div>
            </div>
            <div className="orb-badge">
              <div className="orb-badge-score">91</div>
              <div className="orb-badge-label">Strong Fit · James Liu</div>
            </div>
            <div className="orb-status">
              <div className="orb-status-dot" />
              <span
                ref={statusRef}
                className="orb-status-text"
                style={{ transition: "opacity .2s" }}
              >
                Interviewing Sarah Chen
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
