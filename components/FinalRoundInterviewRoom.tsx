"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LiveKitRoom, RoomAudioRenderer, useConnectionState, useLocalParticipant, useParticipants, useRoomContext } from "@livekit/components-react";
import { ConnectionState, ParticipantEvent, RoomEvent, Track } from "livekit-client";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Btn, Icon } from "@/components/ui";
import { C, R } from "@/lib/design-tokens";
import { enterFullscreen, exitFullscreen, isFullscreenActive } from "@/lib/fullscreen";

type FinalRoundInterviewRoomProps = {
  token: string;
  serverUrl: string;
  sessionId: Id<"finalRoundSessions">;
  tokenHash: string;
  finalRoundType: "tech" | "sales";
  roleName: string;
  onRetryAgent?: () => Promise<void>;
};

export function FinalRoundInterviewRoom(props: FinalRoundInterviewRoomProps) {
  return (
    <LiveKitRoom token={props.token} serverUrl={props.serverUrl} connect audio video>
      <FinalRoundRoomInner {...props} />
    </LiveKitRoom>
  );
}

function FinalRoundRoomInner({
  sessionId,
  tokenHash,
  finalRoundType,
  roleName,
  onRetryAgent,
}: FinalRoundInterviewRoomProps) {
  const { localParticipant, isCameraEnabled, isMicrophoneEnabled } = useLocalParticipant();
  const room = useRoomContext();
  const connectionState = useConnectionState();
  const participants = useParticipants();
  const recordIntegrity = useMutation(api.finalRounds.recordIntegrityEvent);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const previousCameraEnabled = useRef(true);
  const [warning, setWarning] = useState("");
  const [fullscreenNeeded, setFullscreenNeeded] = useState(false);
  const [agentRetryCount, setAgentRetryCount] = useState(0);
  const [agentState, setAgentState] = useState("AI final-round interviewer joining");
  const [nextPersona, setNextPersona] = useState("");
  const agent = participants.find((participant) => /agent|interviewer|assistant/i.test(participant.identity));
  const agentJoined = Boolean(agent);

  const logIntegrity = useCallback((kind: "camera_off" | "camera_restored" | "tab_hidden" | "window_blur" | "window_focus", detail?: string) => {
    void recordIntegrity({ sessionId, tokenHash, kind, detail }).catch(() => undefined);
  }, [recordIntegrity, sessionId, tokenHash]);

  useEffect(() => {
    const publication = localParticipant.getTrackPublication(Track.Source.Camera);
    const track = publication?.track;
    const node = videoRef.current;
    if (!track || !node) return;
    track.attach(node);
    return () => { track.detach(node); };
  }, [isCameraEnabled, localParticipant]);

  useEffect(() => {
    if (!isCameraEnabled && previousCameraEnabled.current) {
      setWarning("Camera turned off. This integrity event was flagged. Turn camera back on to continue cleanly.");
      logIntegrity("camera_off");
    }
    if (isCameraEnabled && !previousCameraEnabled.current) {
      setWarning("");
      logIntegrity("camera_restored");
    }
    previousCameraEnabled.current = isCameraEnabled;
  }, [isCameraEnabled, logIntegrity]);

  useEffect(() => {
    if (!onRetryAgent || agentJoined || connectionState !== ConnectionState.Connected || agentRetryCount >= 3) {
      return;
    }
    const timeout = window.setTimeout(() => {
      setAgentRetryCount((count) => count + 1);
      void onRetryAgent().catch(() => undefined);
    }, agentRetryCount === 0 ? 8000 : 12000);
    return () => window.clearTimeout(timeout);
  }, [agentJoined, agentRetryCount, connectionState, onRetryAgent]);

  useEffect(() => {
    setFullscreenNeeded(!isFullscreenActive());
    const onFullscreenChange = () => setFullscreenNeeded(!isFullscreenActive());
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => {
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      void exitFullscreen();
    };
  }, []);

  const requestFullscreen = async () => {
    const entered = await enterFullscreen();
    setFullscreenNeeded(!entered);
  };

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) {
        setWarning("Tab switch detected. This integrity event was flagged.");
        logIntegrity("tab_hidden");
      }
    };
    const onBlur = () => {
      setWarning("Window focus changed. This integrity event was flagged.");
      logIntegrity("window_blur");
    };
    const onFocus = () => logIntegrity("window_focus");
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", onFocus);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", onFocus);
    };
  }, [logIntegrity]);

  useEffect(() => {
    const decoder = new TextDecoder();
    const onData = (payload: Uint8Array, _participant?: unknown, _kind?: unknown, topic?: string) => {
      if (topic !== "aperture.final-round.state") return;
      try {
        const message = JSON.parse(decoder.decode(payload)) as { label?: string; scenarioReady?: boolean; nextPersona?: string };
        if (message.label) setAgentState(message.label);
        if (message.scenarioReady) setNextPersona(message.nextPersona || "Next buyer");
      } catch {
        // Ignore unrelated packets.
      }
    };
    room.on(RoomEvent.DataReceived, onData);
    return () => { room.off(RoomEvent.DataReceived, onData); };
  }, [room]);

  useEffect(() => {
    const update = () => setAgentState(agent?.isSpeaking ? "AI buyer speaking" : agent ? "Listening" : "AI final-round interviewer joining");
    update();
    agent?.on(ParticipantEvent.IsSpeakingChanged, update);
    return () => { agent?.off(ParticipantEvent.IsSpeakingChanged, update); };
  }, [agent]);

  const doneAnswering = () => {
    void localParticipant.publishData(
      new TextEncoder().encode(JSON.stringify({ type: "done_answering" })),
      { reliable: true, topic: "aperture.final-round.control" },
    );
  };

  const startNextScenario = () => {
    setNextPersona("");
    setAgentState("Starting next buyer persona");
    void localParticipant.publishData(
      new TextEncoder().encode(JSON.stringify({ type: "start_next_scenario" })),
      { reliable: true, topic: "aperture.final-round.control" },
    );
  };

  const accent = finalRoundType === "tech" ? C.primary : C.teal;
  return (
    <div style={{ minHeight: "100vh", background: "#FAFBFE", display: "flex", flexDirection: "column" }}>
      <RoomAudioRenderer />
      <header style={{ padding: "16px 24px", background: C.surface, borderBottom: `1px solid ${C.border}`, display: "flex", justifyContent: "space-between", gap: 16, alignItems: "center" }}>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <div style={{ width: 32, height: 32, borderRadius: R.md, background: C.primary, color: "#fff", display: "grid", placeItems: "center", fontWeight: 700 }}>A</div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: C.text }}>{roleName}</div>
            <div style={{ fontSize: 12, color: C.textTer }}>{finalRoundType === "tech" ? "Project Defense Final Round" : "AI Buyer Roleplay Final Round"}</div>
          </div>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Status label={isCameraEnabled ? "Camera monitored" : "Camera off"} ok={isCameraEnabled} />
          <Status label={isMicrophoneEnabled ? "Mic live" : "Mic off"} ok={isMicrophoneEnabled} />
          <Status label={agent ? "AI joined" : "Waiting for AI"} ok={Boolean(agent)} />
        </div>
      </header>

      {fullscreenNeeded && (
        <div style={{ padding: "10px 24px", background: C.primaryLight, borderBottom: `1px solid ${C.primary}33`, color: C.primaryDark, fontSize: 13, display: "flex", gap: 10, alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}>
          <span>Enter fullscreen for the final-round interview. Browsers require a click to allow it.</span>
          <Btn variant="primary" size="sm" icon="external" onClick={requestFullscreen}>Enter fullscreen</Btn>
        </div>
      )}

      {warning && (
        <div style={{ padding: "10px 24px", background: C.amberLight, borderBottom: `1px solid ${C.amber}55`, color: C.amberDark, fontSize: 13, display: "flex", gap: 8, alignItems: "center" }}>
          <Icon name="alert-tri" size={16} /> {warning}
        </div>
      )}

      <main style={{ flex: 1, display: "grid", gridTemplateColumns: "minmax(0, 1fr) 280px", gap: 24, padding: 28, alignItems: "center" }}>
        <div style={{ display: "grid", placeItems: "center", gap: 18 }}>
          <div style={{ width: 168, height: 168, borderRadius: R.pill, display: "grid", placeItems: "center", background: `radial-gradient(circle at 40% 35%, #fff, ${accent}33 56%, ${accent}88)`, boxShadow: `0 0 48px ${accent}35`, animation: "breathe 3s ease-in-out infinite" }}>
            <Icon name={finalRoundType === "tech" ? "zap" : "message"} size={36} color={accent} />
          </div>
          <div style={{ fontSize: 16, fontWeight: 700, color: C.text }}>{agentState}</div>
          <p style={{ color: C.textSec, fontSize: 14, textAlign: "center", maxWidth: 560, lineHeight: 1.7 }}>
            {finalRoundType === "tech"
              ? "Defend your project decisions with concrete evidence. Aperture asks from your submitted demo and technical document."
              : "Treat each persona like a real prospect. Listen, adapt, handle pushback, and ask clearly for the next step."}
          </p>
          {!agentJoined && connectionState === ConnectionState.Connected && (
            <p style={{ color: C.textTer, fontSize: 13, textAlign: "center", maxWidth: 560 }}>
              Room connected. Final-round agent dispatch requested.
              {onRetryAgent ? " Retrying automatically if the agent has not joined." : " Start the LiveKit agent worker if this stays here."}
            </p>
          )}
          {finalRoundType === "tech" && (
            <Btn variant="primary" icon="check" onClick={doneAnswering}>Done answering</Btn>
          )}
          {finalRoundType === "sales" && nextPersona && (
            <div style={{ padding: 16, border: `1px solid ${C.teal}44`, borderRadius: R.lg, background: C.tealLight, textAlign: "center" }}>
              <div style={{ fontSize: 13, color: C.teal, fontWeight: 700 }}>Next buyer: {nextPersona}</div>
              <Btn style={{ marginTop: 10 }} variant="primary" icon="play" onClick={startNextScenario}>Start next scenario</Btn>
            </div>
          )}
        </div>

        <aside style={{ alignSelf: "start", background: C.surface, border: `1px solid ${C.border}`, borderRadius: R.lg, padding: 12 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: C.text, marginBottom: 10 }}>Camera preview</div>
          <video ref={videoRef} autoPlay muted playsInline style={{ display: "block", width: "100%", aspectRatio: "4 / 3", borderRadius: R.md, objectFit: "cover", background: C.borderLight }} />
          <div style={{ marginTop: 10, fontSize: 11, lineHeight: 1.55, color: C.textTer }}>
            Camera presence and focus changes are monitored live. Video is not recorded or retained.
          </div>
        </aside>
      </main>
    </div>
  );
}

function Status({ label, ok }: { label: string; ok: boolean }) {
  return (
    <span style={{ display: "inline-flex", gap: 6, alignItems: "center", padding: "5px 9px", borderRadius: R.pill, background: ok ? C.greenLight : C.redLight, color: ok ? C.greenDark : C.redDark, fontSize: 11, fontWeight: 700 }}>
      <span style={{ width: 6, height: 6, borderRadius: R.pill, background: "currentColor" }} /> {label}
    </span>
  );
}
