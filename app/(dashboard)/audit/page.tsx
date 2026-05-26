"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { C, R, SH } from "@/lib/design-tokens";
import { Icon, Card } from "@/components/ui";
import { useConvexAuthReady } from "@/lib/useConvexAuthReady";

export default function AuditPage() {
  const { isAuthReady } = useConvexAuthReady();
  const company = useQuery(api.companies.getMyCompany, isAuthReady ? {} : "skip");
  const logs = useQuery(
    api.auditLog.listAuditLogs,
    isAuthReady && company?._id ? { companyId: company._id, limit: 100 } : "skip"
  );

  if (!company) return <p style={{ padding: 32, color: C.textTer }}>Loading...</p>;

  return (
    <div style={{ padding: 32, maxWidth: 1000, margin: '0 auto', animation: 'fadeIn 0.3s ease' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 28 }}>
        <div style={{ width: 40, height: 40, borderRadius: R.lg, background: C.purple + '12', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="list" size={20} color={C.purple} />
        </div>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700, color: C.text, letterSpacing: '-0.02em' }}>Audit Log</h1>
          <p style={{ fontSize: 14, color: C.textTer }}>Activity history for {company.name}</p>
        </div>
      </div>

      <div style={{ borderRadius: R.lg, border: `1px solid ${C.border}`, background: C.surface, overflow: 'hidden' }}>
        <table style={{ width: '100%', fontSize: 13, borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              {['Time', 'Action', 'Entity', 'Actor'].map(h => (
                <th key={h} style={{ fontSize: 12, fontWeight: 500, color: C.textTer, padding: '10px 14px', textAlign: 'left', borderBottom: `1px solid ${C.border}`, background: C.surface }}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {logs === undefined && (
              <tr><td colSpan={4} style={{ padding: 24, color: C.textTer, textAlign: 'center' }}>Loading...</td></tr>
            )}
            {logs?.length === 0 && (
              <tr><td colSpan={4} style={{ padding: 48, color: C.textTer, textAlign: 'center' }}>
                <Icon name="list" size={32} color={C.textMuted} style={{ display: 'block', margin: '0 auto 8px' }} />
                No audit events yet.
              </td></tr>
            )}
            {logs?.map((log) => (
              <tr key={log._id} style={{ borderBottom: `1px solid ${C.borderLight}` }}>
                <td style={{ padding: '10px 14px', color: C.textTer, fontSize: 12 }}>
                  {new Date(log.createdAt).toLocaleString()}
                </td>
                <td style={{ padding: '10px 14px', fontWeight: 500 }}>{log.action}</td>
                <td style={{ padding: '10px 14px', color: C.textSec }}>
                  {log.entityType}{log.entityId ? ` #${log.entityId.slice(-6)}` : ""}
                </td>
                <td style={{ padding: '10px 14px', color: C.textTer }}>
                  {log.actorId ? log.actorId.slice(-8) : "system"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
