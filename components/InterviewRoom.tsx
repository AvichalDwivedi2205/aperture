"use client";

import { useCallback, useEffect, useState } from "react";
import {
  LiveKitRoom,
  useRoomContext,
  RoomAudioRenderer,
  useConnectionState,
  useLocalParticipant,
  useMediaDeviceSelect,
  useRemoteParticipants,
  useTrackVolume,
} from "@livekit/components-react";
import {
  ConnectionState,
  ParticipantEvent,
  RoomEvent,
  type LocalAudioTrack,
  type RemoteParticipant,
} from "livekit-client";
import { C, R } from "@/lib/design-tokens";
import { Btn, Icon } from "@/components/ui";
import type { InterviewPlan } from "@/convex/llmSchemas";

type InterviewRoomProps = {
  token: string;
  serverUrl: string;
  roleName: string;
  companyName?: string;
  interviewPlan?: InterviewPlan | null;
  startedAt?: number;
  onSessionStart?: () => void;
  onDisconnect?: () => void;
  onError?: (message: string) => void;
  onRetryAgent?: () => Promise<void>;
  onEndInterview?: () => Promise<void>;
  onEnd?: () => void;
  sessionFinalized?: boolean;
};

const CONTROL_TOPIC = "aperture.interview.control";
const STATE_TOPIC = "aperture.interview.state";
const COMMIT_FALLBACK_MS = 3500;

type AgentSessionState = "initializing" | "idle" | "listening" | "thinking" | "speaking";

export function InterviewRoom({
  token,
  serverUrl,
  roleName,
  companyName = "Aperture Technologies",
  interviewPlan,
  startedAt,
  onSessionStart,
  onDisconnect,
  onError,
  onRetryAgent,
  onEndInterview,
  onEnd,
  sessionFinalized = false,
}: InterviewRoomProps) {
  return (
    <LiveKitRoom
      token={token}
      serverUrl={serverUrl}
      connect={true}
      audio={{
        noiseSuppression: true,
        echoCancellation: true,
        autoGainControl: true,
      }}
      video={false}
      onConnected={onSessionStart}
      onDisconnected={onDisconnect}
      onError={(error) => onError?.(error.message)}
      onMediaDeviceFailure={(failure, kind) => {
        onError?.(`${kind ?? "Media device"} failed: ${failure ?? "unknown error"}`);
      }}
    >
      <InterviewView
        roleName={roleName}
        companyName={companyName}
        interviewPlan={interviewPlan}
        startedAt={startedAt}
        onRetryAgent={onRetryAgent}
        onEndInterview={onEndInterview}
        onEnd={onEnd}
        sessionFinalized={sessionFinalized}
      />
    </LiveKitRoom>
  );
}

function getPlanQuestions(interviewPlan?: InterviewPlan | null): string[] {
  const questions = interviewPlan?.questions?.map((q) => q.question).filter(Boolean) ?? [];
  if (questions.length > 0) return questions;
  return [
    "Tell me about your experience and how it connects to this role.",
    "Walk me through a project you are proud of. What decisions did you make?",
    "How do you approach solving ambiguous technical or product problems?",
    "Describe a challenging collaboration moment. How did you handle it?",
    "What interests you about this role, and where do you see yourself contributing most?",
  ];
}

function InterviewView({
  roleName,
  companyName,
  interviewPlan,
  startedAt,
  onRetryAgent,
  onEndInterview,
  onEnd,
  sessionFinalized = false,
}: {
  roleName: string;
  companyName: string;
  interviewPlan?: InterviewPlan | null;
  startedAt?: number;
  onRetryAgent?: () => Promise<void>;
  onEndInterview?: () => Promise<void>;
  onEnd?: () => void;
  sessionFinalized?: boolean;
}) {
  const room = useRoomContext();
  const connectionState = useConnectionState();
  const remoteParticipants = useRemoteParticipants();
  const { microphoneTrack, isMicrophoneEnabled, lastMicrophoneError } = useLocalParticipant();
  const localMicVolume = useTrackVolume(microphoneTrack?.track as LocalAudioTrack | undefined);
  const candidateSpeaking = useSmoothedSpeaking(localMicVolume, 0.16, 0.08, 700);
  const [elapsed, setElapsed] = useState(() =>
    startedAt ? Math.max(0, Math.floor((Date.now() - startedAt) / 1000)) : 0
  );
  const [livekitAgentSpeaking, setLivekitAgentSpeaking] = useState(false);
  const [agentSessionState, setAgentSessionState] = useState<AgentSessionState | null>(null);
  const [agentRetryCount, setAgentRetryCount] = useState(0);
  const [hasStartedInterview, setHasStartedInterview] = useState(false);
  const [turnCommitted, setTurnCommitted] = useState(false);
  const [interviewFinalizing, setInterviewFinalizing] = useState(sessionFinalized);
  const [controlError, setControlError] = useState("");
  const questions = getPlanQuestions(interviewPlan);
  const totalDuration = (interviewPlan?.totalMinutes ?? 8) * 60;
  const progress = Math.min(elapsed / totalDuration, 1);
  const agentParticipant =
    remoteParticipants.find((participant) =>
      /agent|interviewer|assistant/i.test(participant.identity)
    ) ?? remoteParticipants[0];
  const agentParticipantIdentity = agentParticipant?.identity ?? "";
  const agentJoined = Boolean(agentParticipant);
  const hasAgentState = agentSessionState !== null;
  const stableLivekitAgentSpeaking = useHeldBoolean(livekitAgentSpeaking, 650);
  const agentSpeaking = hasAgentState ? agentSessionState === "speaking" : stableLivekitAgentSpeaking;
  const agentBusy = hasAgentState
    ? agentSessionState === "initializing" || agentSessionState === "thinking" || agentSessionState === "speaking"
    : stableLivekitAgentSpeaking;
  const doneButtonLabel = hasStartedInterview ? "Done answering" : "I'm ready";
  const status = getInterviewStatus({
    connectionState,
    agentJoined,
    agentSpeaking,
    agentBusy,
    candidateSpeaking,
    micEnabled: isMicrophoneEnabled,
    micError: lastMicrophoneError?.message,
    hasStartedInterview,
    turnCommitted,
    interviewFinalizing,
  });

  useEffect(() => {
    if (sessionFinalized) {
      setInterviewFinalizing(true);
    }
  }, [sessionFinalized]);

  useEffect(() => {
    if (!interviewFinalizing || !isMicrophoneEnabled) return;
    void room.localParticipant.setMicrophoneEnabled(false).catch(() => undefined);
  }, [interviewFinalizing, isMicrophoneEnabled, room]);

  useEffect(() => {
    if (turnCommitted && hasAgentState && (agentSessionState === "thinking" || agentSessionState === "speaking")) {
      setTurnCommitted(false);
    }
  }, [agentSessionState, hasAgentState, turnCommitted]);

  useEffect(() => {
    if (turnCommitted && !hasAgentState && livekitAgentSpeaking) {
      setTurnCommitted(false);
    }
  }, [hasAgentState, livekitAgentSpeaking, turnCommitted]);

  useEffect(() => {
    if (!turnCommitted || hasAgentState) return;
    const timeout = window.setTimeout(() => setTurnCommitted(false), COMMIT_FALLBACK_MS);
    return () => window.clearTimeout(timeout);
  }, [hasAgentState, turnCommitted]);

  useEffect(() => {
    const interval = setInterval(() => {
      setElapsed((current) =>
        startedAt ? Math.max(0, Math.floor((Date.now() - startedAt) / 1000)) : current + 1
      );
    }, 1000);
    return () => clearInterval(interval);
  }, [startedAt]);

  useEffect(() => {
    const updateAgentSpeaking = () => {
      const nextSpeaking = Boolean(agentParticipant?.isSpeaking);
      setLivekitAgentSpeaking((current) => (current === nextSpeaking ? current : nextSpeaking));
    };
    updateAgentSpeaking();
    if (!agentParticipant) return;

    agentParticipant.on(ParticipantEvent.IsSpeakingChanged, updateAgentSpeaking);
    room.on(RoomEvent.ActiveSpeakersChanged, updateAgentSpeaking);
    return () => {
      agentParticipant.off(ParticipantEvent.IsSpeakingChanged, updateAgentSpeaking);
      room.off(RoomEvent.ActiveSpeakersChanged, updateAgentSpeaking);
    };
  }, [agentParticipant, agentParticipantIdentity, room]);

  useEffect(() => {
    const decoder = new TextDecoder();
    const handleData = (
      payload: Uint8Array,
      participant?: RemoteParticipant,
      _kind?: unknown,
      topic?: string
    ) => {
      if (topic !== STATE_TOPIC || !participant || !/agent|interviewer|assistant/i.test(participant.identity)) {
        return;
      }
      try {
        const message = JSON.parse(decoder.decode(payload)) as { type?: string; state?: string };
        if (message.type === "interview_closing") {
          setInterviewFinalizing(true);
          setTurnCommitted(false);
          return;
        }
        if (message.type === "interview_completed") {
          setInterviewFinalizing(true);
          void (async () => {
            await onEndInterview?.();
            room.disconnect();
            onEnd?.();
          })();
          return;
        }
        if (
          message.type === "agent_state" &&
          (message.state === "initializing" ||
            message.state === "idle" ||
            message.state === "listening" ||
            message.state === "thinking" ||
            message.state === "speaking")
        ) {
          setAgentSessionState(message.state);
        }
      } catch {
        // Ignore non-Aperture data packets.
      }
    };
    room.on(RoomEvent.DataReceived, handleData);
    return () => {
      room.off(RoomEvent.DataReceived, handleData);
    };
  }, [onEnd, onEndInterview, room]);

  useEffect(() => {
    if (sessionFinalized || !onRetryAgent || agentJoined || connectionState !== ConnectionState.Connected || agentRetryCount >= 3) {
      return;
    }
    const timeout = window.setTimeout(() => {
      setAgentRetryCount((count) => count + 1);
      void onRetryAgent().catch(() => undefined);
    }, agentRetryCount === 0 ? 8000 : 12000);
    return () => window.clearTimeout(timeout);
  }, [agentJoined, agentRetryCount, connectionState, onRetryAgent, sessionFinalized]);

  const handleDoneAnswering = () => {
    const action = hasStartedInterview ? "done_answering" : "ready_to_begin";
    setControlError("");
    setHasStartedInterview(true);
    setTurnCommitted(true);
    void room.localParticipant.publishData(
      new TextEncoder().encode(JSON.stringify({ type: action })),
      { reliable: true, topic: CONTROL_TOPIC }
    ).catch(() => {
      setTurnCommitted(false);
      setControlError("Could not send your response. Check the connection and try again.");
    });
  };

  return (
    <div style={{ minHeight: "100vh", background: "#FAFBFE", display: "flex", flexDirection: "column", animation: "fadeIn 0.3s ease" }}>
      <RoomAudioRenderer />

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 16, padding: "16px 24px", borderBottom: `1px solid ${C.borderLight}` }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 32, height: 32, borderRadius: R.md, background: C.primary, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <span style={{ fontSize: 14, fontWeight: 700, color: "#fff" }}>A</span>
          </div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 600, color: C.text }}>{roleName}</div>
            <div style={{ fontSize: 12, color: C.textTer }}>{companyName}</div>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", justifyContent: "flex-end", gap: 10, minWidth: 0 }}>
          <StatusPill label={connectionLabel(connectionState)} active={connectionState === ConnectionState.Connected} />
          <StatusPill label={isMicrophoneEnabled ? "Mic live" : "Mic off"} active={isMicrophoneEnabled} />
          <StatusPill label={agentJoined ? "AI joined" : "Waiting for AI"} active={agentJoined} />
          <div style={{ width: 100, height: 4, borderRadius: R.pill, background: C.borderLight }}>
            <div style={{ width: `${progress * 100}%`, height: "100%", borderRadius: R.pill, background: C.primary, transition: "width 0.4s ease" }} />
          </div>
        </div>
      </div>

      <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "24px 32px", gap: 32 }}>
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: 18, width: "min(760px, 100%)" }}>
          <ParticipantPanel
            title="AI interviewer"
            subtitle={agentParticipant?.identity ?? "Joining room"}
            state={agentJoined ? (agentSpeaking ? "Speaking" : "Ready") : "Waiting"}
            icon="zap"
            active={agentJoined}
            level={agentSpeaking ? 0.75 : agentJoined ? 0.28 : 0.08}
          />
          <ParticipantPanel
            title="You"
            subtitle={room.localParticipant.identity || "Candidate"}
            state={isMicrophoneEnabled ? (candidateSpeaking ? "Speaking" : "Mic live") : "Mic off"}
            icon="mic"
            active={isMicrophoneEnabled}
            level={Math.max(localMicVolume, isMicrophoneEnabled ? 0.08 : 0.02)}
          />
        </div>

        <div style={{ position: "relative", width: 150, height: 150 }}>
          <div style={{
            position: "absolute", inset: -20, borderRadius: R.pill,
            background: `radial-gradient(circle, ${status.color}18 0%, transparent 70%)`,
            animation: "breathe 3s ease-in-out infinite",
          }} />
          <div style={{
            position: "absolute", inset: -8, borderRadius: R.pill,
            background: `radial-gradient(circle, ${status.color}22 0%, transparent 60%)`,
            animation: "breathe 3s ease-in-out infinite 0.5s",
          }} />

          <div style={{
            width: 150, height: 150, borderRadius: R.pill, position: "relative",
            background: `radial-gradient(circle at 40% 35%, #fff, ${status.bg} 52%, ${status.color}40 100%)`,
            boxShadow: `0 0 40px 10px ${status.color}18, inset 0 -4px 12px ${status.color}24`,
            animation: "breathe 3s ease-in-out infinite",
            display: "flex", alignItems: "center", justifyContent: "center",
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: 2.5 }}>
              {Array.from({ length: 8 }, (_, i) => {
                const baseLevel = agentSpeaking ? 0.72 : candidateSpeaking ? Math.max(localMicVolume, 0.35) : agentJoined ? 0.22 : 0.08;
                const level = Math.max(0.08, baseLevel - Math.abs(i - 4) * 0.06);
                return (
                  <div key={i} style={{
                    width: 3,
                    borderRadius: 2,
                    height: Math.max(6, level * 50),
                    background: `rgba(255,255,255,${0.5 + level})`,
                    transition: "height 0.15s ease",
                  }} />
                );
              })}
            </div>
          </div>
        </div>

        <div style={{ fontSize: 13, fontWeight: 600, color: status.color, display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{
            width: 8, height: 8, borderRadius: R.pill,
            background: status.color,
            animation: "pulse 1.5s ease-in-out infinite",
          }} />
          {status.label}
        </div>

        <div style={{ maxWidth: 680, textAlign: "center" }}>
          <p style={{ fontSize: 18, fontWeight: 600, color: C.text, lineHeight: 1.55, animation: "fadeIn 0.4s ease" }}>
            {status.help}
          </p>
          {lastMicrophoneError?.message && (
            <p style={{ marginTop: 10, fontSize: 13, color: C.redDark }}>
              Microphone error: {lastMicrophoneError.message}
            </p>
          )}
          {controlError && (
            <p style={{ marginTop: 10, fontSize: 13, color: C.redDark }}>
              {controlError}
            </p>
          )}
          {!agentJoined && connectionState === ConnectionState.Connected && (
            <p style={{ marginTop: 10, fontSize: 13, color: C.textTer }}>
              Room connected. Agent dispatch requested. If this stays here, the agent job has not joined or exited early.
            </p>
          )}
          {questions.length > 0 && (
            <p style={{ marginTop: 14, fontSize: 13, color: C.textTer }}>
              Plan loaded with {questions.length} interview question{questions.length === 1 ? "" : "s"}.
            </p>
          )}
        </div>
      </div>

      <div style={{ padding: "0 24px 18px" }}>
        <div style={{ maxWidth: 760, margin: "0 auto", display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 10 }}>
          <HealthItem label="LiveKit room" value={connectionLabel(connectionState)} good={connectionState === ConnectionState.Connected} />
          <HealthItem label="Candidate audio" value={isMicrophoneEnabled ? "Publishing" : "Not publishing"} good={isMicrophoneEnabled} />
          <HealthItem label="AI participant" value={agentJoined ? "Joined" : "Not joined"} good={agentJoined} />
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", flexWrap: "wrap", gap: 12, padding: "20px 24px", borderTop: `1px solid ${C.borderLight}` }}>
        <MicDeviceControl
          enabled={isMicrophoneEnabled}
          onError={setControlError}
          disabled={interviewFinalizing}
        />
        <Btn
          variant="primary"
          icon="check"
          disabled={interviewFinalizing || agentBusy || !agentJoined || turnCommitted}
          onClick={handleDoneAnswering}
        >
          {doneButtonLabel}
        </Btn>
        <Btn
          variant="danger"
          size="sm"
          icon="x"
          disabled={interviewFinalizing}
          onClick={() => {
            setInterviewFinalizing(true);
            void (async () => {
              await onEndInterview?.();
              room.disconnect();
              onEnd?.();
            })();
          }}
        >
          End Interview
        </Btn>
      </div>
    </div>
  );
}

function useHeldBoolean(value: boolean, holdMs: number) {
  const [held, setHeld] = useState(value);

  useEffect(() => {
    if (value) {
      setHeld(true);
      return;
    }
    const timeout = window.setTimeout(() => setHeld(false), holdMs);
    return () => window.clearTimeout(timeout);
  }, [holdMs, value]);

  return held;
}

function useSmoothedSpeaking(level: number, startThreshold: number, stopThreshold: number, holdMs: number) {
  const [speaking, setSpeaking] = useState(false);
  const [smoothed, setSmoothed] = useState(level);

  useEffect(() => {
    setSmoothed((current) => current * 0.7 + level * 0.3);
  }, [level]);

  useEffect(() => {
    if (smoothed >= startThreshold) {
      setSpeaking(true);
      return;
    }
    if (smoothed > stopThreshold) return;
    const timeout = window.setTimeout(() => setSpeaking(false), holdMs);
    return () => window.clearTimeout(timeout);
  }, [holdMs, smoothed, startThreshold, stopThreshold]);

  return speaking;
}

function MicDeviceControl({
  enabled,
  onError,
  disabled = false,
}: {
  enabled: boolean;
  onError: (message: string) => void;
  disabled?: boolean;
}) {
  const room = useRoomContext();
  const [pending, setPending] = useState(false);
  const handleDeviceError = useCallback((error: Error) => {
    onError(error.message);
  }, [onError]);
  const { devices, activeDeviceId, setActiveMediaDevice } = useMediaDeviceSelect({
    kind: "audioinput",
    room,
    requestPermissions: false,
    onError: handleDeviceError,
  });

  const toggleMic = useCallback(() => {
    setPending(true);
    void room.localParticipant.setMicrophoneEnabled(!enabled)
      .catch((error: Error) => onError(error.message))
      .finally(() => setPending(false));
  }, [enabled, onError, room]);

  const changeMic = useCallback((deviceId: string) => {
    setPending(true);
    void setActiveMediaDevice(deviceId, { exact: deviceId !== "default" })
      .catch((error: Error) => onError(error.message))
      .finally(() => setPending(false));
  }, [onError, setActiveMediaDevice]);

  return (
    <div style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: 6, border: `1px solid ${C.borderLight}`, borderRadius: R.md, background: "#fff" }}>
      <Btn
        variant={enabled ? "secondary" : "danger"}
        size="sm"
        icon={enabled ? "mic" : "x"}
        disabled={disabled || pending}
        onClick={toggleMic}
      >
        {enabled ? "Mic on" : "Mic off"}
      </Btn>
      <label style={{ fontSize: 12, fontWeight: 600, color: C.textTer }} htmlFor="interview-mic-select">
        Mic
      </label>
      <select
        id="interview-mic-select"
        value={activeDeviceId ?? "default"}
        disabled={disabled || pending || devices.length === 0}
        onChange={(event) => changeMic(event.target.value)}
        style={{
          minWidth: 180,
          maxWidth: 260,
          height: 32,
          border: `1px solid ${C.border}`,
          borderRadius: R.sm,
          background: C.surface,
          color: C.text,
          fontSize: 12,
          fontFamily: "inherit",
          padding: "0 8px",
        }}
      >
        <option value="default">System default</option>
        {devices.map((device, index) => (
          <option key={device.deviceId || index} value={device.deviceId}>
            {device.label || `Microphone ${index + 1}`}
          </option>
        ))}
      </select>
    </div>
  );
}

function getInterviewStatus({
  connectionState,
  agentJoined,
  agentSpeaking,
  agentBusy,
  candidateSpeaking,
  micEnabled,
  micError,
  hasStartedInterview,
  turnCommitted,
  interviewFinalizing,
}: {
  connectionState: ConnectionState;
  agentJoined: boolean;
  agentSpeaking: boolean;
  agentBusy: boolean;
  candidateSpeaking: boolean;
  micEnabled: boolean;
  micError?: string;
  hasStartedInterview: boolean;
  turnCommitted: boolean;
  interviewFinalizing: boolean;
}) {
  if (micError) {
    return {
      label: "Microphone problem",
      help: "Browser cannot publish your microphone. Fix permissions, then refresh and rejoin.",
      color: C.red,
      bg: C.redLight,
    };
  }
  if (connectionState !== ConnectionState.Connected) {
    return {
      label: connectionLabel(connectionState),
      help: "Connecting to live interview room...",
      color: C.amber,
      bg: C.amberLight,
    };
  }
  if (interviewFinalizing) {
    return {
      label: "Wrapping up interview",
      help: "The AI interviewer is ending the interview and saving your responses.",
      color: C.primary,
      bg: C.primaryLight,
    };
  }
  if (!micEnabled) {
    return {
      label: "Microphone not publishing",
      help: "Allow microphone access so interviewer can hear you.",
      color: C.red,
      bg: C.redLight,
    };
  }
  if (!agentJoined) {
    return {
      label: "Waiting for AI interviewer",
      help: "Room is live. Waiting for AI interviewer to join.",
      color: C.amber,
      bg: C.amberLight,
    };
  }
  if (agentSpeaking) {
    return {
      label: "AI interviewer speaking",
      help: "Listen to the question, then answer when prompted.",
      color: C.primary,
      bg: C.primaryLight,
    };
  }
  if (turnCommitted || agentBusy) {
    return {
      label: "Answer submitted",
      help: "The AI interviewer is preparing a response.",
      color: C.primary,
      bg: C.primaryLight,
    };
  }
  if (candidateSpeaking) {
    return {
      label: "You are speaking",
      help: "Keep answering, then tap Done answering when finished.",
      color: C.green,
      bg: C.greenLight,
    };
  }
  return {
    label: turnCommitted ? "Answer submitted" : hasStartedInterview ? "Your turn" : "Getting started",
    help: turnCommitted
      ? "The AI interviewer is preparing a response."
      : hasStartedInterview
        ? "Answer at your own pace, then tap Done answering."
        : "Listen to the welcome, then tap I'm ready when you want to begin.",
    color: C.green,
    bg: C.greenLight,
  };
}

function connectionLabel(state: ConnectionState) {
  if (state === ConnectionState.Connected) return "Connected";
  if (state === ConnectionState.Connecting) return "Connecting";
  if (state === ConnectionState.Reconnecting || state === ConnectionState.SignalReconnecting) return "Reconnecting";
  return "Disconnected";
}

function StatusPill({ label, active }: { label: string; active: boolean }) {
  return (
    <span style={{
      display: "inline-flex",
      alignItems: "center",
      gap: 6,
      minHeight: 28,
      padding: "0 10px",
      borderRadius: R.pill,
      background: active ? C.greenLight : C.amberLight,
      color: active ? C.greenDark : C.amberDark,
      fontSize: 12,
      fontWeight: 600,
      whiteSpace: "nowrap",
    }}>
      <span style={{ width: 6, height: 6, borderRadius: R.pill, background: active ? C.green : C.amber }} />
      {label}
    </span>
  );
}

function ParticipantPanel({
  title,
  subtitle,
  state,
  icon,
  active,
  level,
}: {
  title: string;
  subtitle: string;
  state: string;
  icon: string;
  active: boolean;
  level: number;
}) {
  const color = active ? C.primary : C.textTer;
  return (
    <div style={{ border: `1px solid ${active ? C.primaryMid : C.borderLight}`, borderRadius: R.lg, background: "#fff", padding: 16, display: "flex", alignItems: "center", gap: 14, minWidth: 0 }}>
      <div style={{ width: 42, height: 42, borderRadius: R.md, background: active ? C.primaryLight : C.bg, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <Icon name={icon} size={20} color={color} />
      </div>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: C.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{title}</div>
          <span style={{ fontSize: 12, fontWeight: 600, color: active ? C.greenDark : C.textTer, flexShrink: 0 }}>{state}</span>
        </div>
        <div style={{ fontSize: 12, color: C.textTer, marginTop: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{subtitle}</div>
        <div style={{ display: "flex", alignItems: "center", gap: 3, height: 22, marginTop: 8 }}>
          {Array.from({ length: 12 }, (_, i) => {
            const bar = Math.max(0.04, level - Math.abs(i - 5.5) * 0.055);
            return (
              <span key={i} style={{
                width: 3,
                height: Math.max(4, bar * 24),
                borderRadius: 2,
                background: active ? C.primary : C.border,
                opacity: active ? 0.5 + Math.min(bar, 0.5) : 0.7,
                transition: "height 0.12s ease",
              }} />
            );
          })}
        </div>
      </div>
    </div>
  );
}

function HealthItem({ label, value, good }: { label: string; value: string; good: boolean }) {
  return (
    <div style={{ background: "#fff", border: `1px solid ${C.borderLight}`, borderRadius: R.md, padding: "10px 12px", minWidth: 0 }}>
      <div style={{ fontSize: 11, fontWeight: 600, color: C.textTer, marginBottom: 4 }}>{label}</div>
      <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 700, color: C.text }}>
        <span style={{ width: 7, height: 7, borderRadius: R.pill, background: good ? C.green : C.amber, flexShrink: 0 }} />
        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{value}</span>
      </div>
    </div>
  );
}
