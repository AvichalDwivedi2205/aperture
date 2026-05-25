"use client";

import { useConvexAuth } from "convex/react";

export function useConvexAuthReady() {
  const { isLoading, isAuthenticated } = useConvexAuth();
  return {
    isAuthLoading: isLoading,
    isAuthenticated,
    isAuthReady: !isLoading && isAuthenticated,
  };
}
