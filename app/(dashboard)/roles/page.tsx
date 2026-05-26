"use client";

import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import Link from "next/link";
import { useState } from "react";
import { C, R, SH } from "@/lib/design-tokens";
import { Icon, Card, Btn, ScoreBadge } from "@/components/ui";
import { useConvexAuthReady } from "@/lib/useConvexAuthReady";

type RoleStats = {
  applicants: number;
  atsPassed: number;
  interviewsSent: number;
  interviewsCompleted: number;
  strongFits: number;
};

type RoleWithStats = Doc<"roles"> & { stats: RoleStats };

export default function RolesPage() {
  const { isAuthReady } = useConvexAuthReady();
  const roles = useQuery(api.dashboard.getCompanyRolesWithStats, isAuthReady ? {} : "skip");

  return (
    <div style={{ padding: 32, animation: "fadeIn 0.3s ease" }}>
      {/* Page header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 28,
        }}
      >
        <div>
          <h1
            style={{
              fontSize: 22,
              fontWeight: 700,
              color: C.text,
              letterSpacing: "-0.02em",
            }}
          >
            Roles
          </h1>
          <p style={{ fontSize: 14, color: C.textTer, marginTop: 4 }}>
            Manage your open and draft positions
          </p>
        </div>
        <Link href="/roles/new" style={{ textDecoration: "none" }}>
          <Btn variant="primary" icon="plus">
            New Role
          </Btn>
        </Link>
      </div>

      {/* Loading state */}
      {roles === undefined && (
        <p style={{ padding: "24px 0", color: C.textTer, fontSize: 14 }}>
          Loading...
        </p>
      )}

      {/* Empty state */}
      {roles?.length === 0 && (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            minHeight: "calc(100vh - 200px)",
            textAlign: "center",
          }}
        >
          <div
            style={{
              width: 72,
              height: 72,
              borderRadius: R.xl,
              background: C.primaryLight,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              marginBottom: 20,
            }}
          >
            <Icon name="briefcase" size={34} color={C.primary} />
          </div>
          <div
            style={{ fontSize: 18, fontWeight: 600, color: C.text, marginBottom: 8 }}
          >
            No roles yet
          </div>
          <p
            style={{
              fontSize: 14,
              color: C.textTer,
              marginBottom: 24,
              maxWidth: 320,
              lineHeight: 1.5,
            }}
          >
            Create your first role to start receiving applications and tracking
            candidates.
          </p>
          <Link href="/roles/new" style={{ textDecoration: "none" }}>
            <Btn variant="primary" icon="plus">
              New Role
            </Btn>
          </Link>
        </div>
      )}

      {/* Role list */}
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {roles?.map((role) => (
          <RoleCard key={role._id} role={role} />
        ))}
      </div>
    </div>
  );
}

function RoleCard({ role }: { role: RoleWithStats }) {
  const s = role.stats;
  const total = s.applicants || 1;
  const passRate = Math.round((s.atsPassed / total) * 100);

  const isActive = role.status === "active";
  const deleteRole = useMutation(api.roles.deleteRole);
  const [deleting, setDeleting] = useState(false);

  async function handleDelete(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    const ok = window.confirm(
      `Delete "${role.title}"? This permanently removes the role and all ${s.applicants} applications, resumes, interviews, and reports tied to it. Cannot be undone.`
    );
    if (!ok) return;
    setDeleting(true);
    try {
      await deleteRole({ roleId: role._id });
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to delete role");
      setDeleting(false);
    }
  }

  const miniStats = [
    { label: "Applicants", value: s.applicants, color: C.primary },
    { label: "ATS Passed", value: s.atsPassed, color: C.teal },
    { label: "Interviews", value: s.interviewsSent, color: C.purple },
    { label: "Strong Fits", value: s.strongFits, color: C.green },
  ];

  return (
    <Link href={`/roles/${role._id}`} style={{ textDecoration: "none", position: "relative", display: "block" }}>
      <button
        type="button"
        onClick={handleDelete}
        disabled={deleting}
        title="Delete role"
        aria-label="Delete role"
        style={{
          position: "absolute",
          top: 12,
          right: 44,
          width: 28,
          height: 28,
          borderRadius: R.md,
          background: "transparent",
          border: "none",
          cursor: deleting ? "not-allowed" : "pointer",
          color: C.textTer,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 0,
          zIndex: 1,
          transition: "background 0.12s, color 0.12s",
          opacity: deleting ? 0.5 : 1,
        }}
        onMouseEnter={(e) => {
          if (deleting) return;
          e.currentTarget.style.background = C.redLight;
          e.currentTarget.style.color = C.red;
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.background = "transparent";
          e.currentTarget.style.color = C.textTer;
        }}
      >
        <Icon name="trash" size={14} />
      </button>
      <Card hover>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 16 }}>
          {/* Role icon */}
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: R.lg,
              background: C.primaryLight,
              border: `1px solid ${C.primaryMid}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <Icon name="briefcase" size={20} color={C.primary} />
          </div>

          {/* Main content */}
          <div style={{ flex: 1, minWidth: 0 }}>
            {/* Title row */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 4,
              }}
            >
              <div
                style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}
              >
                <h2
                  style={{
                    fontSize: 15,
                    fontWeight: 600,
                    color: C.text,
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {role.title}
                </h2>
                {/* Status badge */}
                <span
                  style={{
                    flexShrink: 0,
                    fontSize: 11,
                    fontWeight: 500,
                    padding: "2px 8px",
                    borderRadius: R.pill,
                    background: isActive ? C.greenLight : C.amberLight,
                    color: isActive ? C.greenDark : C.amberDark,
                  }}
                >
                  {isActive ? "Active" : "Draft"}
                </span>
              </div>
              <Icon name="chevron-right" size={16} color={C.textMuted} style={{ flexShrink: 0, marginLeft: 8 }} />
            </div>

            {/* Metadata */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                fontSize: 13,
                color: C.textTer,
                marginBottom: 14,
              }}
            >
              <span>{role.companyName}</span>
              <span style={{ color: C.textMuted }}>·</span>
              <Icon name="map-pin" size={12} color={C.textMuted} />
              <span>{role.location || "Remote"}</span>
            </div>

            {/* Progress bar */}
            <div style={{ marginBottom: 14 }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  marginBottom: 6,
                }}
              >
                <span style={{ fontSize: 12, color: C.textTer }}>
                  Pipeline progress
                </span>
                <span
                  style={{ fontSize: 12, fontWeight: 600, color: C.primary }}
                >
                  {passRate}% pass rate
                </span>
              </div>
              <div
                style={{
                  height: 4,
                  borderRadius: R.pill,
                  background: C.borderLight,
                  overflow: "hidden",
                }}
              >
                <div style={{ display: "flex", height: "100%" }}>
                  <div
                    style={{
                      width: `${(s.strongFits / total) * 100}%`,
                      background: C.green,
                      transition: "width 0.6s ease",
                    }}
                  />
                  <div
                    style={{
                      width: `${(s.interviewsCompleted / total) * 100}%`,
                      background: C.purple,
                      transition: "width 0.6s ease",
                    }}
                  />
                  <div
                    style={{
                      width: `${Math.max(0, (s.atsPassed - s.interviewsCompleted) / total) * 100}%`,
                      background: C.primary,
                      transition: "width 0.6s ease",
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Mini stats */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(4, 1fr)",
                gap: 8,
              }}
            >
              {miniStats.map((m) => (
                <div
                  key={m.label}
                  style={{
                    textAlign: "center",
                    padding: "8px 4px",
                    borderRadius: R.md,
                    background: C.bg,
                    border: `1px solid ${C.borderLight}`,
                  }}
                >
                  <div
                    style={{
                      fontSize: 16,
                      fontWeight: 700,
                      color: m.value > 0 ? m.color : C.textMuted,
                    }}
                  >
                    {m.value}
                  </div>
                  <div style={{ fontSize: 11, color: C.textTer, marginTop: 2 }}>
                    {m.label}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Card>
    </Link>
  );
}
