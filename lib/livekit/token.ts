import {
  AccessToken,
  AgentDispatchClient,
  type AgentDispatch,
  JobRestartPolicy,
} from "livekit-server-sdk";

const INTERVIEW_AGENT_NAME = "aperture-interviewer-v2";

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
  if (dispatch.agentName !== INTERVIEW_AGENT_NAME) return false;
  if (!isUnsetTimestamp(dispatch.state?.deletedAt)) return false;

  const jobs = dispatch.state?.jobs ?? [];
  if (jobs.length === 0) return true;

  return jobs.some((job) => {
    if (isUnsetTimestamp(job.state?.endedAt)) return true;
    const status = jobStatusName(job.state?.status);
    return status === "JS_PENDING" || status === "JS_RUNNING";
  });
}

export async function ensureInterviewAgentDispatched(roomName: string, metadata: Record<string, string>) {
  const { url, apiKey, apiSecret } = getLiveKitConfig();
  const client = new AgentDispatchClient(url, apiKey, apiSecret);

  try {
    const existing = await client.listDispatch(roomName);
    const activeDispatch = existing.some(isActiveInterviewDispatch);
    if (activeDispatch) return;

    await Promise.all(
      existing
        .filter((dispatch) => dispatch.agentName === INTERVIEW_AGENT_NAME)
        .map((dispatch) => client.deleteDispatch(dispatch.id, roomName).catch(() => undefined))
    );
  } catch {
    // Missing room is fine; createDispatch creates it.
  }

  await client.createDispatch(roomName, INTERVIEW_AGENT_NAME, {
    metadata: JSON.stringify(metadata),
    restartPolicy: JobRestartPolicy.JRP_NEVER,
  });
}
