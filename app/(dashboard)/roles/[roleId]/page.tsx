"use client";

import { use, useState, useRef, useEffect } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { C, R, SH, STAGES } from "@/lib/design-tokens";
import { Icon, Avatar, StageBadge, ScoreBadge, RecBadge, Btn, FilterPill } from "@/components/ui";
import { LlmJobPipelineBadge, type LlmJobIssue } from "@/components/LlmJobBanner";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useConvexAuthReady } from "@/lib/useConvexAuthReady";

type ViewMode = "kanban" | "table";
type ApplicationStatus = Doc<"applications">["status"];
type PipelineCandidate = Doc<"applications"> & {
  candidateName: string;
  candidateEmail: string;
  llmIssues: LlmJobIssue[];
};

export default function RolePipelinePage({ params }: { params: Promise<{ roleId: string }> }) {
  const { roleId } = use(params);
  const { isAuthReady } = useConvexAuthReady();
  const detail = useQuery(
    api.pipeline.getRoleDetail,
    isAuthReady ? { roleId: roleId as Id<"roles"> } : "skip"
  );
  const pipeline = useQuery(
    api.pipeline.getRolePipeline,
    isAuthReady ? { roleId: roleId as Id<"roles"> } : "skip"
  );
  const bulkUpdate = useMutation(api.applications.bulkUpdateStatus);
  const deleteApplication = useMutation(api.applications.deleteApplication);
  const deleteRole = useMutation(api.roles.deleteRole);
  const router = useRouter();
  const [view, setView] = useState<ViewMode>("kanban");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");
  const [selectedStage, setSelectedStage] = useState("all");
  const [deletingRole, setDeletingRole] = useState(false);

  async function handleDeleteRole() {
    if (!detail) return;
    const ok = window.confirm(
      `Delete "${detail.title}"? This permanently removes the role and all ${pipeline?.length ?? 0} applications, resumes, interviews, and reports tied to it. Cannot be undone.`
    );
    if (!ok) return;
    setDeletingRole(true);
    try {
      await deleteRole({ roleId: roleId as Id<"roles"> });
      router.push("/roles");
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to delete role");
      setDeletingRole(false);
    }
  }

  if (detail === undefined || pipeline === undefined) {
    return <p style={{ padding: 32, color: C.textTer }}>Loading...</p>;
  }
  if (detail === null) {
    return <p style={{ padding: 32, color: C.textTer }}>Role not found.</p>;
  }

  const filtered = pipeline.filter(c => {
    if (search && !c.candidateName.toLowerCase().includes(search.toLowerCase())) return false;
    if (selectedStage !== 'all' && c.status !== selectedStage) return false;
    return true;
  });

  const stageCounts: Record<string, number> = {};
  STAGES.forEach(s => { stageCounts[s.key] = pipeline.filter(c => c.status === s.key).length; });

  const toggleSelect = (id: string) => {
    const next = new Set(selected);
    next.has(id) ? next.delete(id) : next.add(id);
    setSelected(next);
  };

  const handleBulkAction = async (status: ApplicationStatus) => {
    if (selected.size === 0) return;
    await bulkUpdate({
      updates: Array.from(selected).map((applicationId) => ({
        applicationId: applicationId as Id<"applications">,
        status
      }))
    });
    setSelected(new Set());
  };

  const handleBulkDelete = async () => {
    if (selected.size === 0) return;
    const ok = window.confirm(
      `Delete ${selected.size} candidate${selected.size === 1 ? "" : "s"}? This permanently removes their applications, resumes, interviews, and reports. Cannot be undone.`
    );
    if (!ok) return;
    for (const applicationId of selected) {
      await deleteApplication({ applicationId: applicationId as Id<"applications"> });
    }
    setSelected(new Set());
  };

  const handleDeleteOne = async (applicationId: Id<"applications">, candidateName: string) => {
    const ok = window.confirm(
      `Delete ${candidateName}? This permanently removes their application, resume, interviews, and reports. Cannot be undone.`
    );
    if (!ok) return;
    await deleteApplication({ applicationId });
  };

  const failedJobCandidates = pipeline.filter((c) =>
    c.llmIssues.some((job) => job.status === "failed")
  ).length;

  return (
    <div style={{ padding: 32, height: '100%', display: 'flex', flexDirection: 'column', animation: 'fadeIn 0.3s ease' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 6 }}>
        <Link href="/roles" style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4, borderRadius: R.md, display: 'flex', textDecoration: 'none' }}>
          <Icon name="arrow-left" size={18} color={C.textTer} />
        </Link>
        <div style={{ flex: 1 }}>
          <h1 style={{ fontSize: 22, fontWeight: 700, color: C.text, letterSpacing: '-0.02em' }}>{detail.title}</h1>
          <p style={{ fontSize: 13, color: C.textTer, marginTop: 2 }}>
            {detail.companyName} · {detail.location || 'Remote'} · {pipeline.length} candidates
          </p>
        </div>
        <Btn
          variant="secondary"
          icon="link"
          onClick={() => {
            const url = `${window.location.origin}/apply/${detail.publicSlug}`;
            navigator.clipboard.writeText(url);
          }}
        >
          Copy Apply Link
        </Btn>
        <Btn variant="secondary" icon="send" onClick={() => {}}>Bulk Invite</Btn>
        <Btn variant="secondary" icon="download" onClick={() => {}}>Export</Btn>
        <button
          type="button"
          onClick={handleDeleteRole}
          disabled={deletingRole}
          title="Delete role"
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 6,
            fontSize: 13, fontWeight: 500, fontFamily: 'inherit',
            padding: '7px 12px', borderRadius: R.md,
            background: 'transparent', color: C.red,
            border: `1px solid ${C.red}40`,
            cursor: deletingRole ? 'not-allowed' : 'pointer',
            opacity: deletingRole ? 0.5 : 1,
            transition: 'background 0.12s',
          }}
          onMouseEnter={(e) => { if (!deletingRole) e.currentTarget.style.background = C.redLight; }}
          onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
        >
          <Icon name="trash" size={14} />
          {deletingRole ? 'Deleting…' : 'Delete'}
        </button>
        <div style={{ display: 'flex', gap: 4 }}>
          <Btn variant={view === 'kanban' ? 'primary' : 'secondary'} size="sm" onClick={() => setView('kanban')}>Kanban</Btn>
          <Btn variant={view === 'table' ? 'primary' : 'secondary'} size="sm" onClick={() => setView('table')}>Table</Btn>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 16, marginBottom: 20 }}>
        <div style={{ position: 'relative', flex: 1, maxWidth: 320 }}>
          <Icon name="search" size={16} color={C.textTer} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }} />
          <input
            value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Search candidates..."
            style={{ width: '100%', height: 36, paddingLeft: 36, paddingRight: 12, border: `1px solid ${C.border}`, borderRadius: R.md, fontSize: 13, fontFamily: 'inherit', outline: 'none', background: C.surface, color: C.text }}
          />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, overflow: 'auto' }}>
          <FilterPill label="All" count={pipeline.length} active={selectedStage === 'all'} onClick={() => setSelectedStage('all')} />
          {STAGES.map(s => (
            <FilterPill key={s.key} label={s.label} count={stageCounts[s.key]} active={selectedStage === s.key} onClick={() => setSelectedStage(s.key)} />
          ))}
        </div>
      </div>

      {failedJobCandidates > 0 && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            marginBottom: 16,
            padding: "10px 14px",
            borderRadius: R.lg,
            background: C.redLight,
            border: `1px solid ${C.red}35`,
            fontSize: 13,
            color: C.redDark,
          }}
        >
          <Icon name="alert-tri" size={16} color={C.redDark} />
          <span>
            {failedJobCandidates} candidate{failedJobCandidates === 1 ? "" : "s"} have failed
            background jobs — open their profile to retry.
          </span>
        </div>
      )}

      <div style={{ flex: 1, overflow: "hidden", position: "relative" }}>
        {view === 'kanban' ? (
          <KanbanView
            candidates={filtered}
            selected={selected}
            toggleSelect={toggleSelect}
            onDelete={handleDeleteOne}
          />
        ) : (
          <TableView candidates={filtered} selected={selected} setSelected={setSelected} />
        )}
      </div>

      {selected.size > 0 && (
        <div style={{
          position: 'absolute', bottom: 24, left: '50%', transform: 'translateX(-50%)',
          display: 'flex', alignItems: 'center', gap: 12, padding: '10px 20px',
          background: C.text, borderRadius: R.xl, boxShadow: SH.lg,
          animation: 'fadeIn 0.2s ease', zIndex: 50,
        }}>
          <span style={{ fontSize: 13, fontWeight: 600, color: '#fff' }}>{selected.size} selected</span>
          <div style={{ width: 1, height: 20, background: 'rgba(255,255,255,0.2)' }} />
          <BulkBtn icon="chevron-right" label="Move Forward" onClick={() => handleBulkAction("Moved Forward")} />
          <BulkBtn icon="send" label="Send Invite" onClick={() => handleBulkAction("Interview Invited")} />
          <BulkBtn icon="x" label="Reject" danger onClick={() => handleBulkAction("Rejected")} />
          <BulkBtn icon="trash" label="Delete" danger onClick={() => void handleBulkDelete()} />
          <div style={{ width: 1, height: 20, background: 'rgba(255,255,255,0.2)' }} />
          <button onClick={() => setSelected(new Set())} style={{ background: 'rgba(255,255,255,0.1)', border: 'none', borderRadius: R.md, padding: '5px 10px', cursor: 'pointer', fontSize: 12, color: 'rgba(255,255,255,0.7)', fontFamily: 'inherit' }}>Clear</button>
        </div>
      )}
    </div>
  );
}

function BulkBtn({ icon, label, danger, onClick }: { icon: string; label: string; danger?: boolean; onClick?: () => void }) {
  const [hov, setHov] = useState(false);
  return (
    <button onClick={onClick} onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)} style={{
      display: 'flex', alignItems: 'center', gap: 5, padding: '5px 10px', borderRadius: R.md,
      background: hov ? (danger ? 'rgba(239,68,68,0.3)' : 'rgba(255,255,255,0.15)') : 'transparent',
      border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 500,
      color: danger ? '#FCA5A5' : 'rgba(255,255,255,0.9)', fontFamily: 'inherit', transition: 'all 0.12s',
    }}>
      <Icon name={icon} size={14} color={danger ? '#FCA5A5' : 'rgba(255,255,255,0.8)'} />
      {label}
    </button>
  );
}

function KanbanView({
  candidates,
  selected,
  toggleSelect,
  onDelete,
}: {
  candidates: PipelineCandidate[];
  selected: Set<string>;
  toggleSelect: (id: string) => void;
  onDelete: (applicationId: Id<"applications">, candidateName: string) => Promise<void>;
}) {
  const kanbanRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const checkScroll = () => {
    const el = kanbanRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 10);
    setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 10);
  };

  useEffect(() => {
    const el = kanbanRef.current;
    if (el) {
      checkScroll();
      el.addEventListener('scroll', checkScroll);
      return () => el.removeEventListener('scroll', checkScroll);
    }
  }, []);

  const scrollBy = (dir: number) => {
    kanbanRef.current?.scrollBy({ left: dir * 280, behavior: 'smooth' });
  };

  return (
    <div style={{ position: 'relative', height: '100%' }}>
      {canScrollLeft && <ScrollArrow direction="left" onClick={() => scrollBy(-1)} />}
      {canScrollRight && <ScrollArrow direction="right" onClick={() => scrollBy(1)} />}

      <div ref={kanbanRef} style={{ display: 'flex', gap: 10, height: '100%', overflowX: 'auto', paddingBottom: 8, scrollBehavior: 'smooth' }}>
        {STAGES.map(stage => {
          const items = candidates.filter(c => c.status === stage.key);
          return (
            <div key={stage.key} style={{ minWidth: 232, maxWidth: 248, flex: '0 0 232px', display: 'flex', flexDirection: 'column', borderRadius: R.lg }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 4px', marginBottom: 8 }}>
                <span style={{ width: 8, height: 8, borderRadius: R.pill, background: stage.color, flexShrink: 0 }} />
                <span style={{ fontSize: 12, fontWeight: 600, color: C.text }}>{stage.label}</span>
                <span style={{ fontSize: 11, fontWeight: 500, color: C.textTer, marginLeft: 'auto' }}>{items.length}</span>
              </div>
              <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6, paddingRight: 4 }}>
                {items.length === 0 ? (
                  <div style={{ padding: '20px 14px', textAlign: 'center', fontSize: 12, color: C.textMuted, borderRadius: R.md, border: `1px dashed ${C.border}` }}>No candidates</div>
                ) : items.map(c => (
                  <KanbanCard
                    key={c._id}
                    candidate={c}
                    isSelected={selected.has(c._id)}
                    onToggleSelect={() => toggleSelect(c._id)}
                    onDelete={() => void onDelete(c._id, c.candidateName)}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ScrollArrow({ direction, onClick }: { direction: 'left' | 'right'; onClick: () => void }) {
  const isLeft = direction === 'left';
  return (
    <button onClick={onClick} style={{
      position: 'absolute', top: '50%', transform: 'translateY(-50%)',
      [isLeft ? 'left' : 'right']: -4, zIndex: 10,
      width: 32, height: 32, borderRadius: R.pill,
      background: C.surface, border: `1px solid ${C.border}`, boxShadow: SH.md,
      cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
    }}>
      <Icon name={isLeft ? 'chevron-left' : 'chevron-right'} size={16} color={C.textSec} />
    </button>
  );
}

function KanbanCard({
  candidate: c,
  isSelected,
  onToggleSelect,
  onDelete,
}: {
  candidate: PipelineCandidate;
  isSelected: boolean;
  onToggleSelect: () => void;
  onDelete: () => void;
}) {
  const [hov, setHov] = useState(false);
  return (
    <div onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)} style={{
      background: isSelected ? C.primary + '08' : C.surface, borderRadius: R.md,
      border: `1px solid ${isSelected ? C.primary + '40' : hov ? C.primary + '30' : C.border}`,
      padding: 12, cursor: 'pointer', transition: 'all 0.15s',
      boxShadow: hov ? SH.md : SH.sm,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
        <input type="checkbox" checked={isSelected} onChange={onToggleSelect} onClick={e => e.stopPropagation()}
          style={{ accentColor: C.primary, width: 14, height: 14, cursor: 'pointer', opacity: hov || isSelected ? 1 : 0, transition: 'opacity 0.15s' }}
        />
        <Link href={`/candidates/${c._id}`} style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 0, textDecoration: 'none' }}>
          <Avatar name={c.candidateName} size={28} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.candidateName}</div>
            <div style={{ fontSize: 11, color: C.textTer }}>{c.candidateEmail?.split('@')[0]}</div>
          </div>
        </Link>
        {(hov || isSelected) && (
          <button
            type="button"
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); onDelete(); }}
            title="Delete candidate"
            style={{
              background: 'transparent', border: 'none', cursor: 'pointer', padding: 4,
              borderRadius: R.sm, display: 'flex', opacity: 0.8,
            }}
          >
            <Icon name="trash" size={14} color={C.red} />
          </button>
        )}
      </div>
      <Link href={`/candidates/${c._id}`} style={{ textDecoration: 'none' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: 11, color: C.textTer }}>ATS</span>
          <ScoreBadge value={c.atsScore} size="sm" />
          {c.interviewScore != null && (
            <>
              <span style={{ fontSize: 11, color: C.textTer, marginLeft: 2 }}>IV</span>
              <ScoreBadge value={c.interviewScore} size="sm" />
            </>
          )}
        </div>
        {c.llmIssues.length > 0 && <LlmJobPipelineBadge jobs={c.llmIssues} />}
      </Link>
    </div>
  );
}

function TableView({
  candidates,
  selected,
  setSelected,
}: {
  candidates: PipelineCandidate[];
  selected: Set<string>;
  setSelected: (s: Set<string>) => void;
}) {
  const allSelected = candidates.length > 0 && selected.size === candidates.length;
  const toggleAll = () => {
    if (allSelected) setSelected(new Set());
    else setSelected(new Set(candidates.map((c) => c._id)));
  };
  const toggleOne = (id: string) => {
    const next = new Set(selected);
    next.has(id) ? next.delete(id) : next.add(id);
    setSelected(next);
  };

  const thStyle: React.CSSProperties = { fontSize: 12, fontWeight: 500, color: C.textTer, padding: '10px 14px', textAlign: 'left', borderBottom: `1px solid ${C.border}`, whiteSpace: 'nowrap', position: 'sticky', top: 0, background: C.surface, zIndex: 1 };
  const tdStyle: React.CSSProperties = { fontSize: 13, padding: '12px 14px', borderBottom: `1px solid ${C.borderLight}`, verticalAlign: 'middle' };

  return (
    <div style={{ height: '100%', overflow: 'auto', borderRadius: R.lg, border: `1px solid ${C.border}`, background: C.surface }}>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr>
            <th style={{ ...thStyle, width: 40 }}>
              <input type="checkbox" checked={allSelected} onChange={toggleAll} style={{ accentColor: C.primary }} />
            </th>
            <th style={thStyle}>Candidate</th>
            <th style={thStyle}>Stage</th>
            <th style={thStyle}>ATS Score</th>
            <th style={thStyle}>Interview</th>
            <th style={thStyle}>Applied</th>
          </tr>
        </thead>
        <tbody>
          {candidates.map((c) => {
            const isSelected = selected.has(c._id);
            return (
              <tr key={c._id} style={{ background: isSelected ? C.primaryLight : undefined, cursor: 'pointer', transition: 'background 0.1s' }}>
                <td style={tdStyle} onClick={e => { e.stopPropagation(); toggleOne(c._id); }}>
                  <input type="checkbox" checked={isSelected} onChange={() => toggleOne(c._id)} style={{ accentColor: C.primary }} />
                </td>
                <td style={tdStyle}>
                  <Link href={`/candidates/${c._id}`} style={{ display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none' }}>
                    <Avatar name={c.candidateName} size={30} />
                    <div>
                      <div style={{ fontWeight: 500, color: C.text }}>{c.candidateName}</div>
                      <div style={{ fontSize: 12, color: C.textTer }}>{c.candidateEmail}</div>
                    </div>
                  </Link>
                </td>
                <td style={tdStyle}><StageBadge stage={c.status} small /></td>
                <td style={tdStyle}><ScoreBadge value={c.atsScore} size="sm" /></td>
                <td style={tdStyle}><ScoreBadge value={c.interviewScore} size="sm" /></td>
                <td style={{ ...tdStyle, color: C.textTer, fontSize: 13 }}>{new Date(c.createdAt).toLocaleDateString()}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {candidates.length === 0 && (
        <div style={{ padding: 48, textAlign: 'center', color: C.textTer, fontSize: 13 }}>No candidates match your filters.</div>
      )}
    </div>
  );
}
