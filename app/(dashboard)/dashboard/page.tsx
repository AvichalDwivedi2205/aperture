"use client";

import { useEffect, useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { useUser } from "@clerk/nextjs";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { AuthControls } from "@/components/AuthControls";
import { C, R, SH } from "@/lib/design-tokens";
import { Icon, Card, MetricDisplay, Btn } from "@/components/ui";
import Link from "next/link";
import { useConvexAuthReady } from "@/lib/useConvexAuthReady";

type RoleStats = {
  applicants: number;
  atsPassed: number;
  interviewsSent: number;
  interviewsCompleted: number;
  strongFits: number;
};

type RoleWithStats = Doc<"roles"> & { stats: RoleStats };

function useCompanyBootstrap() {
  const { user, isLoaded } = useUser();
  const { isAuthReady } = useConvexAuthReady();
  const company = useQuery(api.companies.getMyCompany, isAuthReady ? {} : "skip");
  const upsertCompany = useMutation(api.companies.upsertCompany);
  const [bootstrapping, setBootstrapping] = useState(false);

  useEffect(() => {
    if (!isLoaded || !user || company !== null || bootstrapping) return;
    if (company === undefined) return;
    setBootstrapping(true);
    const orgName = user.organizationMemberships?.[0]?.organization?.name
      ?? user.fullName ?? user.primaryEmailAddress?.emailAddress ?? "My Company";
    const slug = orgName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    upsertCompany({ name: orgName, slug }).finally(() => setBootstrapping(false));
  }, [isLoaded, user, company, bootstrapping, upsertCompany]);

  return { company, bootstrapping };
}

export default function DashboardPage() {
  const { isAuthReady } = useConvexAuthReady();
  const { company, bootstrapping } = useCompanyBootstrap();
  const metrics = useQuery(api.dashboard.getDashboardMetrics, isAuthReady ? {} : "skip");
  const roles = useQuery(api.dashboard.getCompanyRolesWithStats, isAuthReady ? {} : "skip");

  if (bootstrapping || company === undefined) {
    return <p style={{ padding: 32, color: C.textTer }}>Setting up your workspace...</p>;
  }

  const overviewCards = [
    { label: 'Total Applicants', value: metrics?.totalApplicants ?? 0, icon: 'users', color: C.primary },
    { label: 'ATS Passed', value: metrics?.atsPassed ?? 0, icon: 'shield', color: C.teal },
    { label: 'Interviews Done', value: metrics?.interviewsCompleted ?? 0, icon: 'mic', color: C.purple },
    { label: 'Strong Fits', value: metrics?.strongFits ?? 0, icon: 'star', color: C.green },
  ];

  return (
    <div style={{ padding: 32, animation: 'fadeIn 0.3s ease' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 28 }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700, color: C.text, letterSpacing: '-0.02em' }}>Dashboard</h1>
          <p style={{ fontSize: 14, color: C.textTer, marginTop: 4 }}>Overview of your recruiting pipeline</p>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <Link href="/roles/new" style={{ textDecoration: 'none' }}>
            <Btn variant="primary" icon="plus">New Role</Btn>
          </Link>
          <AuthControls />
        </div>
      </div>

      {(metrics?.failedPipelineSteps ?? 0) > 0 && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            marginBottom: 24,
            padding: "12px 16px",
            borderRadius: R.lg,
            background: C.redLight,
            border: `1px solid ${C.red}35`,
          }}
        >
          <Icon name="alert-tri" size={18} color={C.redDark} />
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 14, fontWeight: 600, color: C.redDark }}>
              {metrics?.failedPipelineSteps} pipeline step{metrics?.failedPipelineSteps === 1 ? "" : "s"} need attention
            </div>
            <div style={{ fontSize: 13, color: C.textSec, marginTop: 2 }}>
              Background AI jobs failed for one or more candidates. Open the role pipeline to review and retry.
            </div>
          </div>
          <Link href="/roles" style={{ textDecoration: "none" }}>
            <Btn variant="secondary" icon="chevron-right">View roles</Btn>
          </Link>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 32 }}>
        {overviewCards.map((c, i) => (
          <Card key={i} style={{ padding: 20 }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
              <MetricDisplay label={c.label} value={c.value} />
              <div style={{ width: 40, height: 40, borderRadius: R.lg, background: c.color + '12', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={c.icon} size={20} color={c.color} />
              </div>
            </div>
          </Card>
        ))}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <h3 style={{ fontSize: 15, fontWeight: 600, color: C.text }}>Active Roles</h3>
        <Link href="/roles" style={{ textDecoration: 'none' }}>
          <Btn variant="ghost" size="sm" icon="chevron-right">View all</Btn>
        </Link>
      </div>

      {roles && roles.length === 0 && (
        <p style={{ fontSize: 13, color: C.textTer }}>
          No roles yet. <Link href="/roles/new" style={{ color: C.primary }}>Create your first role</Link>.
        </p>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 16, marginBottom: 32 }}>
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

  const miniStats = [
    { label: 'Applicants', value: s.applicants },
    { label: 'ATS Passed', value: s.atsPassed },
    { label: 'Interviews', value: s.interviewsCompleted },
    { label: 'Strong Fits', value: s.strongFits },
  ];

  return (
    <Link href={`/roles/${role._id}`} style={{ textDecoration: 'none' }}>
      <Card hover>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 16 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <h3 style={{ fontSize: 15, fontWeight: 600, color: C.text }}>{role.title}</h3>
              <span style={{
                fontSize: 11, fontWeight: 500, padding: '2px 8px', borderRadius: R.pill,
                background: role.status === 'active' ? C.greenLight : C.amberLight,
                color: role.status === 'active' ? C.greenDark : C.amberDark,
              }}>
                {role.status === 'active' ? 'Active' : role.status.charAt(0).toUpperCase() + role.status.slice(1)}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 13, color: C.textTer }}>
              <span>{role.companyName}</span>
              <span style={{ color: C.textMuted }}>·</span>
              <span>{role.location || 'Remote'}</span>
              {role.compensation && (
                <>
                  <span style={{ color: C.textMuted }}>·</span>
                  <span>{role.compensation}</span>
                </>
              )}
            </div>
          </div>
          <Icon name="chevron-right" size={18} color={C.textMuted} />
        </div>

        <div style={{ marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
            <span style={{ fontSize: 12, color: C.textTer }}>Pipeline progress</span>
            <span style={{ fontSize: 12, fontWeight: 600, color: C.primary }}>{passRate}% pass rate</span>
          </div>
          <div style={{ height: 4, borderRadius: R.pill, background: C.borderLight, overflow: 'hidden' }}>
            <div style={{ display: 'flex', height: '100%' }}>
              <div style={{ width: `${(s.strongFits / total) * 100}%`, background: C.green, transition: 'width 0.6s' }} />
              <div style={{ width: `${(s.interviewsCompleted / total) * 100}%`, background: C.purple, transition: 'width 0.6s' }} />
              <div style={{ width: `${((s.atsPassed - s.interviewsCompleted) / total) * 100}%`, background: C.primary, transition: 'width 0.6s' }} />
            </div>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
          {miniStats.map((m, i) => (
            <div key={i} style={{ textAlign: 'center', padding: '8px 4px', borderRadius: R.md, background: C.bg }}>
              <div style={{ fontSize: 16, fontWeight: 700, color: C.text }}>{m.value}</div>
              <div style={{ fontSize: 11, color: C.textTer, marginTop: 2 }}>{m.label}</div>
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 14, paddingTop: 14, borderTop: `1px solid ${C.borderLight}` }}>
          <Icon name="calendar" size={14} color={C.textTer} />
          <span style={{ fontSize: 12, color: C.textTer }}>Created {new Date(role.createdAt).toLocaleDateString()}</span>
        </div>
      </Card>
    </Link>
  );
}
