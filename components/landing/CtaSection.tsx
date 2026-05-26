"use client";

import { SignInButton } from "@clerk/nextjs";
import { useReveal } from "./useReveal";

export function CtaSection() {
  useReveal();

  return (
    <section className="cta-section">
      <div className="cta-inner">
        <div className="container">
          <h2 className="cta-h2 reveal fade-up">Ready to hire faster?</h2>
          <p className="cta-sub reveal fade-up" style={{ "--delay": "80ms" } as React.CSSProperties}>
            Your next great hire is already in the pipeline. Let Aperture find them.
          </p>
          <div className="reveal scale-in" style={{ "--delay": "160ms" } as React.CSSProperties}>
            <SignInButton mode="modal">
              <button className="cta-btn">
                Get Started — it&apos;s free{" "}
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </button>
            </SignInButton>
            <div className="cta-note">No credit card required</div>
          </div>
        </div>
      </div>
    </section>
  );
}
