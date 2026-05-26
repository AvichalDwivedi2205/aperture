"use client";

import { useEffect, useRef } from "react";
import { useReveal } from "./useReveal";

const stats = [
  { target: 2400, suffix: "+", label: "Interviews conducted", sub: "and growing every week" },
  { target: 87, suffix: "%", label: "Faster time-to-screen", sub: "vs. manual review" },
  { target: 4.2, suffix: "x", label: "More qualified candidates", sub: "reaching the interview stage", float: true },
];

function runCountUp(el: HTMLElement, target: number, suffix: string, isFloat: boolean) {
  const dur = 1600;
  const t0 = performance.now();
  function tick(now: number) {
    const p = Math.min((now - t0) / dur, 1);
    const e = 1 - Math.pow(1 - p, 3);
    el.textContent =
      (isFloat ? (target * e).toFixed(1) : Math.round(target * e).toLocaleString()) + suffix;
    if (p < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

export function StatsSection() {
  useReveal();
  const numsRef = useRef<(HTMLDivElement | null)[]>([]);
  const startedRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const idx = numsRef.current.indexOf(entry.target as HTMLDivElement);
          if (idx >= 0 && !startedRef.current.has(idx)) {
            startedRef.current.add(idx);
            const s = stats[idx];
            runCountUp(entry.target as HTMLElement, s.target, s.suffix, !!s.float);
          }
          io.unobserve(entry.target);
        });
      },
      { threshold: 0.18 },
    );
    numsRef.current.forEach((el) => {
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, []);

  return (
    <section className="stats-section">
      <div className="container">
        <div className="stats-inner reveal scale-in">
          {stats.map((s, i) => (
            <div key={i} className="stat-item">
              <div
                className="stat-num"
                ref={(el) => { numsRef.current[i] = el; }}
              >
                {s.float ? "0.0" : "0"}{s.suffix}
              </div>
              <div className="stat-label">{s.label}</div>
              <div className="stat-sub">{s.sub}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
