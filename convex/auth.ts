import type { MutationCtx, QueryCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";

type AuthCtx = QueryCtx | MutationCtx;

export async function getIdentityOrNull(ctx: AuthCtx) {
  return await ctx.auth.getUserIdentity();
}

export async function requireIdentity(ctx: AuthCtx) {
  const identity = await getIdentityOrNull(ctx);
  if (!identity) {
    throw new Error("Unauthorized");
  }
  return identity;
}

export async function getCompanyAccessOrNull(ctx: AuthCtx, companyId: Id<"companies">) {
  const identity = await getIdentityOrNull(ctx);
  if (!identity) return null;
  const recruiter = await ctx.db
    .query("recruiters")
    .withIndex("by_clerk_user", (q) => q.eq("clerkUserId", identity.tokenIdentifier))
    .first();
  if (!recruiter || recruiter.companyId !== companyId) {
    return null;
  }
  return { identity, recruiter };
}

export async function requireCompanyAccess(ctx: AuthCtx, companyId: Id<"companies">) {
  const access = await getCompanyAccessOrNull(ctx, companyId);
  if (!access) {
    const identity = await getIdentityOrNull(ctx);
    if (!identity) {
      throw new Error("Unauthorized");
    }
    throw new Error("Forbidden: no access to this company");
  }
  return access;
}

export async function getRecruiterForIdentity(ctx: AuthCtx) {
  const identity = await getIdentityOrNull(ctx);
  if (!identity) {
    return { identity: null, recruiter: null };
  }
  const recruiter = await ctx.db
    .query("recruiters")
    .withIndex("by_clerk_user", (q) => q.eq("clerkUserId", identity.tokenIdentifier))
    .first();
  return { identity, recruiter };
}

