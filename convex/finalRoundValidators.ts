import { v } from "convex/values";

export const finalRoundType = v.union(
  v.literal("tech"),
  v.literal("sales"),
);

export const finalRoundAssignmentStatus = v.union(
  v.literal("draft"),
  v.literal("submission_invited"),
  v.literal("materials_submitted"),
  v.literal("analyzing"),
  v.literal("dossier_ready"),
  v.literal("defense_invited"),
  v.literal("roleplay_invited"),
  v.literal("in_progress"),
  v.literal("evaluating"),
  v.literal("packet_ready"),
  v.literal("failed"),
  v.literal("revoked"),
);

export const finalRoundInvitePurpose = v.union(
  v.literal("submission"),
  v.literal("interview"),
);

export const finalRoundInviteStatus = v.union(
  v.literal("created"),
  v.literal("opened"),
  v.literal("started"),
  v.literal("completed"),
  v.literal("expired"),
  v.literal("revoked"),
);

export const finalRoundSessionMode = v.union(
  v.literal("tech_defense"),
  v.literal("sales_roleplay"),
);

export const finalRoundSessionStatus = v.union(
  v.literal("created"),
  v.literal("started"),
  v.literal("completed"),
  v.literal("failed"),
);

export const finalRecommendation = v.union(
  v.literal("Strong Hire"),
  v.literal("Hire"),
  v.literal("Hold"),
  v.literal("Reject"),
);

export const finalRoundIntegrityKind = v.union(
  v.literal("camera_off"),
  v.literal("camera_restored"),
  v.literal("tab_hidden"),
  v.literal("window_blur"),
  v.literal("window_focus"),
);

export const finalRoundJobStatus = v.union(
  v.literal("queued"),
  v.literal("running"),
  v.literal("succeeded"),
  v.literal("failed"),
);

