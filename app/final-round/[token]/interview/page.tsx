"use client";

import { use, useCallback, useEffect, useRef, useState } from "react";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { FinalRoundInterviewRoom } from "@/components/FinalRoundInterviewRoom";
import { Btn, Card, Icon } from "@/components/ui";
import { C, R } from "@/lib/design-tokens";
import { enterFullscreen } from "@/lib/fullscreen";

async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

type Session = {
  sessionId: Id<"finalRoundSessions">;
  roomName: string;
  assignment: { type: "tech" | "sales" };
  role: { title: string } | null;
};

export default function FinalRoundInterviewPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const createSession = useMutation(api.finalRounds.validateInviteAndCreateSession);
  const previewStream = useRef<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [tokenHash, setTokenHash] = useState("");
  const [livekitToken, setLivekitToken] = useState("");
  const [livekitUrl, setLivekitUrl] = useState("");
  const [devicesReady, setDevicesReady] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => () => previewStream.current?.getTracks().forEach((track) => track.stop()), []);

  const testDevices = useCallback(async () => {
    try {
      setError("");
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
      previewStream.current?.getTracks().forEach((track) => track.stop());
      previewStream.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      const hash = await sha256(token);
      const nextSession = await createSession({ tokenHash: hash });
      setTokenHash(hash);
      setSession(nextSession as Session);
      setDevicesReady(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Camera and microphone access are required.");
    }
  }, [createSession, token]);

  const join = async () => {
    if (!session || !tokenHash) return;
    try {
      await enterFullscreen();
      previewStream.current?.getTracks().forEach((track) => track.stop());
      previewStream.current = null;
      const response = await fetch("/api/final-round/livekit/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: session.sessionId, tokenHash }),
      });
      if (!response.ok) throw new Error("Could not join the final-round room");
      const payload = await response.json() as { token: string; url: string };
      setLivekitToken(payload.token);
      setLivekitUrl(payload.url);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not join the final-round room");
    }
  };

  const retryAgentDispatch = useCallback(async () => {
    if (!session || !tokenHash) return;
    const response = await fetch("/api/final-round/livekit/dispatch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId: session.sessionId, tokenHash }),
    });
    if (!response.ok) {
      throw new Error("Failed to retry final-round agent dispatch");
    }
  }, [session, tokenHash]);

  if (livekitToken && livekitUrl && session) {
    return (
      <FinalRoundInterviewRoom
        token={livekitToken}
        serverUrl={livekitUrl}
        sessionId={session.sessionId}
        tokenHash={tokenHash}
        finalRoundType={session.assignment.type}
        roleName={session.role?.title ?? "Final round"}
        onRetryAgent={retryAgentDispatch}
      />
    );
  }

  return (
    <main style={{ minHeight: "100vh", background: C.bg, padding: "40px 20px" }}>
      <Card style={{ maxWidth: 760, margin: "0 auto", padding: 28 }}>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <div style={{ width: 38, height: 38, display: "grid", placeItems: "center", borderRadius: R.md, background: C.primaryLight }}><Icon name="shield" color={C.primary} /></div>
          <div>
            <h1 style={{ margin: 0, fontSize: 22, color: C.text }}>Final-round device check</h1>
            <p style={{ margin: "4px 0 0", color: C.textTer, fontSize: 13 }}>Camera and microphone must stay on during the round.</p>
          </div>
        </div>
        <video ref={videoRef} autoPlay muted playsInline style={{ width: "100%", maxHeight: 360, objectFit: "cover", background: C.borderLight, borderRadius: R.lg, marginTop: 20 }} />
        <div style={{ marginTop: 14, padding: 13, borderRadius: R.md, background: C.primaryLight, color: C.primaryDark, fontSize: 13, lineHeight: 1.6 }}>
          Aperture flags camera-off, tab-hidden, and window-focus changes. Interview continues after a flag. Video is not recorded or retained.
        </div>
        {error && <p style={{ color: C.redDark, fontSize: 13 }}>{error}</p>}
        <div style={{ marginTop: 18, display: "flex", gap: 10 }}>
          <Btn variant="secondary" icon="eye" onClick={testDevices}>{devicesReady ? "Retest devices" : "Allow camera and mic"}</Btn>
          <Btn variant="primary" icon="play" disabled={!devicesReady} onClick={join}>Join final round</Btn>
        </div>
      </Card>
    </main>
  );
}

