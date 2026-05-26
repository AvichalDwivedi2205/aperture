import { NextResponse } from "next/server";
import { api } from "@/convex/_generated/api";
import { getConvexServerClient } from "@/lib/convex/server";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });

  const convex = getConvexServerClient();
  const role = await convex.query(api.roles.getRoleBySlug, { publicSlug: String(body.roleSlug) });
  if (!role) return NextResponse.json({ error: "Role not found" }, { status: 404 });

  const applicationId = await convex.mutation(api.applications.createApplication, {
    companyId: role.companyId,
    roleId: role._id,
    name: String(body.name || ""),
    email: String(body.email || ""),
    phone: body.phone ? String(body.phone) : undefined,
    linkedinUrl: body.linkedinUrl ? String(body.linkedinUrl) : undefined,
    githubUrl: body.githubUrl ? String(body.githubUrl) : undefined,
    portfolioUrl: body.portfolioUrl ? String(body.portfolioUrl) : undefined,
    location: body.location ? String(body.location) : undefined,
    availability: body.availability ? String(body.availability) : undefined,
    customAnswers: body.customAnswers ?? {}
  });

  return NextResponse.json({ applicationId, roleId: role._id });
}
