"use client";

import { C, R } from "@/lib/design-tokens";
import { Icon, Btn } from "@/components/ui";

export type LlmJobIssue = {
  id: string;
  kind: string;
  label: string;
  status: "failed" | "retrying" | "running" | "queued" | "succeeded";
  attemptCount: number;
  maxAttempts: number;
  lastError?: string;
  updatedAt: number;
};

export function LlmJobBanner({
  jobs,
  onRetry,
  retrying,
  compact,
}: {
  jobs: LlmJobIssue[];
  onRetry: (kind?: string) => void;
  retrying?: boolean;
  compact?: boolean;
}) {
  if (jobs.length === 0) return null;

  const failed = jobs.filter((job) => job.status === "failed");
  const inProgress = jobs.filter((job) => job.status === "retrying" || job.status === "running");

  if (failed.length === 0 && inProgress.length === 0) return null;

  const primary = failed[0] ?? inProgress[0];
  if (!primary) return null;

  const isFailed = primary.status === "failed";

  return (
    <div
      style={{
        display: "flex",
        alignItems: compact ? "center" : "flex-start",
        justifyContent: "space-between",
        gap: 16,
        flexWrap: "wrap",
        padding: compact ? "10px 14px" : "14px 16px",
        borderRadius: R.lg,
        background: isFailed ? C.redLight : C.amberLight,
        border: `1px solid ${isFailed ? C.red + "35" : C.amber + "35"}`,
        marginBottom: compact ? 0 : 20,
      }}
    >
      <div style={{ display: "flex", gap: 12, alignItems: "flex-start", flex: 1, minWidth: 240 }}>
        <Icon
          name="alert-tri"
          size={18}
          color={isFailed ? C.redDark : C.amberDark}
          style={{ marginTop: 2, flexShrink: 0 }}
        />
        <div>
          <div
            style={{
              fontSize: compact ? 13 : 14,
              fontWeight: 600,
              color: isFailed ? C.redDark : C.amberDark,
            }}
          >
            {isFailed ? `${primary.label} failed` : `${primary.label} retrying`}
          </div>
          {!compact && (
            <p style={{ fontSize: 13, color: C.textSec, margin: "4px 0 0", lineHeight: 1.5 }}>
              {isFailed
                ? "Automatic processing stopped after multiple attempts. Retry to re-queue the job."
                : "The system is retrying in the background. This usually resolves within a few minutes."}
            </p>
          )}
          {isFailed && primary.lastError && !compact && (
            <p
              style={{
                fontSize: 12,
                color: C.textTer,
                margin: "8px 0 0",
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                lineHeight: 1.45,
                wordBreak: "break-word",
              }}
            >
              {primary.lastError}
            </p>
          )}
          {jobs.length > 1 && (
            <p style={{ fontSize: 12, color: C.textTer, margin: "6px 0 0" }}>
              +{jobs.length - 1} other job{jobs.length - 1 === 1 ? "" : "s"} affected
            </p>
          )}
        </div>
      </div>
      {isFailed && (
        <Btn
          variant="secondary"
          icon="repeat"
          onClick={() => onRetry(primary.kind)}
          disabled={retrying}
        >
          {retrying ? "Retrying…" : "Retry"}
        </Btn>
      )}
    </div>
  );
}

export function LlmJobPipelineBadge({ jobs }: { jobs: LlmJobIssue[] }) {
  const failed = jobs.find((job) => job.status === "failed");
  const retrying = jobs.find((job) => job.status === "retrying" || job.status === "running");
  const issue = failed ?? retrying;
  if (!issue) return null;

  const isFailed = issue.status === "failed";
  return (
    <span
      title={issue.lastError ?? issue.label}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 4,
        marginTop: 6,
        padding: "2px 8px",
        borderRadius: R.pill,
        fontSize: 10,
        fontWeight: 600,
        background: isFailed ? C.redLight : C.amberLight,
        color: isFailed ? C.redDark : C.amberDark,
      }}
    >
      <Icon name="alert-tri" size={10} color={isFailed ? C.redDark : C.amberDark} />
      {isFailed ? "Job failed" : "Retrying"}
    </span>
  );
}
