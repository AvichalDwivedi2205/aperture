"use client";

import type { ReactNode } from "react";
import { SignInButton } from "@clerk/nextjs";
import { Sidebar } from "@/components/Sidebar";
import { C, R } from "@/lib/design-tokens";
import { useConvexAuthReady } from "@/lib/useConvexAuthReady";

export function DashboardAuthGate({ children }: { children: ReactNode }) {
  const { isAuthLoading, isAuthReady } = useConvexAuthReady();

  if (isAuthLoading) {
    return (
      <DashboardChrome>
        <div style={{ padding: 32, color: C.textTer, fontSize: 14 }}>Loading session...</div>
      </DashboardChrome>
    );
  }

  if (!isAuthReady) {
    return (
      <DashboardChrome>
        <div style={{
          flex: 1,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 32,
        }}>
          <div style={{
            maxWidth: 360,
            width: "100%",
            textAlign: "center",
            background: C.surface,
            border: `1px solid ${C.border}`,
            borderRadius: R.xl,
            padding: "32px 28px",
          }}>
            <h1 style={{ fontSize: 20, fontWeight: 700, color: C.text, marginBottom: 8 }}>
              Sign in required
            </h1>
            <p style={{ fontSize: 14, color: C.textSec, marginBottom: 20, lineHeight: 1.5 }}>
              Sign in to access the Aperture recruiting dashboard.
            </p>
            <SignInButton mode="modal">
              <button
                type="button"
                style={{
                  fontSize: 14,
                  fontWeight: 600,
                  fontFamily: "inherit",
                  padding: "10px 18px",
                  borderRadius: R.md,
                  border: "none",
                  background: C.primary,
                  color: "#fff",
                  cursor: "pointer",
                }}
              >
                Sign in
              </button>
            </SignInButton>
          </div>
        </div>
      </DashboardChrome>
    );
  }

  return <DashboardChrome>{children}</DashboardChrome>;
}

function DashboardChrome({ children }: { children: ReactNode }) {
  return (
    <div style={{ display: "flex", height: "100vh", background: C.bg }}>
      <Sidebar />
      <main style={{ flex: 1, overflow: "auto" }}>
        {children}
      </main>
    </div>
  );
}
