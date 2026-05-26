"use client";

import { SignInButton, UserButton, useAuth } from "@clerk/nextjs";
import { C, R } from "@/lib/design-tokens";

export function AuthControls() {
  const { isLoaded, isSignedIn } = useAuth();
  if (!isLoaded) return null;

  if (!isSignedIn) {
    return (
      <SignInButton mode="modal">
        <button style={{
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
          minHeight: 36, border: `1px solid ${C.border}`, borderRadius: R.md,
          background: C.surface, color: C.text, padding: '0 14px',
          fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
        }}>Sign in</button>
      </SignInButton>
    );
  }

  return (
    <div style={{ display: "grid", placeItems: "center", width: 36 }}>
      <UserButton />
    </div>
  );
}

