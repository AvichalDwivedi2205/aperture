"use client";

import { ClerkProvider, useAuth } from "@clerk/nextjs";
import { ConvexProviderWithClerk } from "convex/react-clerk";
import { ConvexProvider, ConvexReactClient } from "convex/react";
import type { ReactNode } from "react";

let convexClient: ConvexReactClient | null = null;

function getConvexClient() {
  const url = process.env.NEXT_PUBLIC_CONVEX_URL;
  if (!url) return null;
  convexClient ??= new ConvexReactClient(url);
  return convexClient;
}

export function Providers({ children }: { children: ReactNode }) {
  const convex = getConvexClient();
  const clerkKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;

  if (clerkKey && convex) {
    return (
      <ClerkProvider publishableKey={clerkKey}>
        <ConvexProviderWithClerk client={convex} useAuth={useAuth}>
          {children}
        </ConvexProviderWithClerk>
      </ClerkProvider>
    );
  }

  if (clerkKey) {
    return <ClerkProvider publishableKey={clerkKey}>{children}</ClerkProvider>;
  }

  if (convex) {
    return <ConvexProvider client={convex}>{children}</ConvexProvider>;
  }

  return children;
}
