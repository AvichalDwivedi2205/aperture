import {
  AccessToken,
  AgentDispatchClient,
  type AgentDispatch,
  JobRestartPolicy,
  RoomServiceClient,
  TrackSource,
  type ParticipantInfo,
} from "livekit-server-sdk";

const INTERVIEW_AGENT_NAME = "aperture-interviewer-v2";
const FINAL_ROUND_AGENT_NAME = "aperture-final-round-v1";
const INTERVIEW_AGENT_JOIN_GRACE_MS = 15_000;
const LIVEKIT_PARTICIPANT_KIND_AGENT = 4;

function getLiveKitConfig() {
  const url = process.env.LIVEKIT_URL;
  const apiKey = process.env.LIVEKIT_API_KEY;
  const apiSecret = process.env.LIVEKIT_API_SECRET;
  if (!url || !apiKey || !apiSecret) {
    throw new Error("Missing LIVEKIT_URL, LIVEKIT_API_KEY, or LIVEKIT_API_SECRET");
  }
  return { url, apiKey, apiSecret };
}

export async function createCandidateRoomToken({
  roomName,
  identity,
  name
}: {
  roomName: string;
  identity: string;
  name?: string;
}) {
  const { apiKey, apiSecret } = getLiveKitConfig();

  const token = new AccessToken(apiKey, apiSecret, {
    identity,
    name,
    ttl: "45m"
  });

  token.addGrant({
    room: roomName,
    roomJoin: true,
    canPublish: true,
    canSubscribe: true,
    canPublishData: true
  });

  return token.toJwt();
}

export async function createFinalRoundCandidateRoomToken({
  roomName,
  identity,
  name,
}: {
  roomName: string;
  identity: string;
  name?: string;
}) {
  const { apiKey, apiSecret } = getLiveKitConfig();
  const token = new AccessToken(apiKey, apiSecret, { identity, name, ttl: "60m" });
  token.addGrant({
    room: roomName,
    roomJoin: true,
    canPublish: true,
    canSubscribe: true,
    canPublishData: true,
    canPublishSources: [TrackSource.CAMERA, TrackSource.MICROPHONE],
  });
  return token.toJwt();
}

function isUnsetTimestamp(value: unknown) {
  return value === undefined || value === null || value === 0 || value === "0" || value === 0n;
}

function jobStatusName(status: unknown) {
  if (typeof status === "string") return status;
  if (typeof status === "number") {
    if (status === 0) return "JS_PENDING";
    if (status === 1) return "JS_RUNNING";
    if (status === 2) return "JS_SUCCESS";
    if (status === 3) return "JS_FAILED";
  }
  return "";
}

export function isActiveInterviewDispatch(dispatch: Pick<AgentDispatch, "agentName" | "state">) {
  return isActiveNamedAgentDispatch(INTERVIEW_AGENT_NAME, dispatch);
}

export function isActiveFinalRoundDispatch(dispatch: Pick<AgentDispatch, "agentName" | "state">) {
  return isActiveNamedAgentDispatch(FINAL_ROUND_AGENT_NAME, dispatch);
}

function isActiveNamedAgentDispatch(
  agentName: string,
  dispatch: Pick<AgentDispatch, "agentName" | "state">,
) {
  if (dispatch.agentName !== agentName) return false;
  if (!isUnsetTimestamp(dispatch.state?.deletedAt)) return false;

  const jobs = dispatch.state?.jobs ?? [];
  if (jobs.length === 0) return true;

  return jobs.some((job) => {
    if (isUnsetTimestamp(job.state?.endedAt)) return true;
    const status = jobStatusName(job.state?.status);
    return status === "JS_PENDING" || status === "JS_RUNNING";
  });
}

function timestampToMs(value: unknown) {
  if (isUnsetTimestamp(value)) return null;
  const raw = typeof value === "bigint" ? value : BigInt(String(value));
  if (raw > 100_000_000_000_000n) return Number(raw / 1_000_000n);
  if (raw > 100_000_000_000n) return Number(raw);
  return Number(raw * 1000n);
}

export function isInterviewAgentParticipant(
  participant: Pick<ParticipantInfo, "identity" | "kind"> & { agent?: boolean },
) {
  return (
    participant.kind === LIVEKIT_PARTICIPANT_KIND_AGENT ||
    participant.agent === true ||
    /agent|interviewer|assistant/i.test(participant.identity)
  );
}

export function duplicateInterviewAgentParticipants(
  participants: Array<
    Pick<ParticipantInfo, "identity" | "kind" | "joinedAt" | "joinedAtMs"> & { agent?: boolean }
  >,
) {
  const agents = participants.filter(isInterviewAgentParticipant);
  if (agents.length <= 1) return [];

  return agents
    .slice()
    .sort((a, b) => {
      const aJoinedAt = timestampToMs(a.joinedAtMs) ?? timestampToMs(a.joinedAt) ?? 0;
      const bJoinedAt = timestampToMs(b.joinedAtMs) ?? timestampToMs(b.joinedAt) ?? 0;
      return aJoinedAt - bJoinedAt || a.identity.localeCompare(b.identity);
    })
    .slice(1);
}

export function isDispatchWithinJoinGrace(
  dispatch: Pick<AgentDispatch, "agentName" | "state">,
  nowMs = Date.now(),
  graceMs = INTERVIEW_AGENT_JOIN_GRACE_MS,
) {
  const active =
    isActiveInterviewDispatch(dispatch) || isActiveFinalRoundDispatch(dispatch);
  if (!active) return false;
  const createdAtMs = timestampToMs(dispatch.state?.createdAt);
  if (createdAtMs === null) return true;
  return nowMs - createdAtMs < graceMs;
}

export async function ensureInterviewAgentDispatched(
  roomName: string,
  metadata: Record<string, string>,
  options: { joinGraceMs?: number } = {},
) {
  const { url, apiKey, apiSecret } = getLiveKitConfig();
  const dispatchClient = new AgentDispatchClient(url, apiKey, apiSecret);
  const roomClient = new RoomServiceClient(url, apiKey, apiSecret);
  const joinGraceMs = options.joinGraceMs ?? INTERVIEW_AGENT_JOIN_GRACE_MS;

  try {
    const participants = await roomClient.listParticipants(roomName);
    const duplicateAgents = duplicateInterviewAgentParticipants(participants);
    await Promise.all(
      duplicateAgents.map((participant) =>
        roomClient.removeParticipant(roomName, participant.identity).catch(() => undefined)
      )
    );
    if (participants.some(isInterviewAgentParticipant)) return;
  } catch {
    // Missing room is fine; createDispatch creates it.
  }

  try {
    const existing = await dispatchClient.listDispatch(roomName);
    const interviewDispatches = existing.filter(
      (dispatch) => dispatch.agentName === INTERVIEW_AGENT_NAME,
    );
    const activeDispatchStillJoining = interviewDispatches.some((dispatch) =>
      isDispatchWithinJoinGrace(dispatch, Date.now(), joinGraceMs)
    );
    if (activeDispatchStillJoining) return;

    await Promise.all(
      interviewDispatches.map((dispatch) =>
        dispatchClient.deleteDispatch(dispatch.id, roomName).catch(() => undefined)
      )
    );
  } catch {
    // Missing room is fine; createDispatch creates it.
  }

  await dispatchClient.createDispatch(roomName, INTERVIEW_AGENT_NAME, {
    metadata: JSON.stringify(metadata),
    restartPolicy: JobRestartPolicy.JRP_NEVER,
  });
}

export async function ensureFinalRoundAgentDispatched(
  roomName: string,
  metadata: Record<string, string>,
  options: { joinGraceMs?: number } = {},
) {
  await ensureInterviewAgentDispatched(roomName, metadata, options);
}
