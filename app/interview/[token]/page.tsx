"use client";

import { use, useState, useCallback, useEffect, useRef } from "react";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { InterviewRoom, type InterviewEndOutcome } from "@/components/InterviewRoom";
import { Btn, Icon } from "@/components/ui";
import { C, R } from "@/lib/design-tokens";
import type { Id } from "@/convex/_generated/dataModel";
import type { InterviewPlan } from "@/convex/llmSchemas";

type SessionData = {
  sessionId: Id<"interviewSessions">;
  roomName: string;
  participantIdentity: string;
  roleName: string;
  candidateName: string;
  interviewPlan: InterviewPlan | null;
  status: "created" | "started" | "completed" | "failed";
  startedAt?: number;
  serverNow: number;
};

type FinalizeResult = {
  ok: boolean;
  reason?: string;
  sessionStatus?: string;
  applicationStatus?: string;
};

async function hashInviteToken(inviteToken: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(inviteToken);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (!(error instanceof Error)) return fallback;
  if (error.message.includes("Invalid invite")) return "Invalid or expired invite.";
  return error.message;
}

function outcomeFromFinalize(result: FinalizeResult | null | undefined): InterviewEndOutcome {
  if (!result || result.ok) return "completed";
  if (result.reason === "missing_candidate_transcript" || result.applicationStatus === "Evaluation Failed") {
    return "evaluation_failed";
  }
  return "connection_lost";
}

export default function InterviewPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const validateInvite = useMutation(api.interviewSessions.validateInviteAndCreateSession);
  const requestComplete = useMutation(api.interviewSessions.requestSessionComplete);
  const completionRequestedRef = useRef(false);
  const disconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const explicitEndRef = useRef(false);

  const [stage, setStage] = useState<"loading" | "ready" | "live" | "done" | "error">("loading");
  const [session, setSession] = useState<SessionData | null>(null);
  const [tokenHash, setTokenHash] = useState("");
  const [livekitToken, setLivekitToken] = useState("");
  const [livekitUrl, setLivekitUrl] = useState("");
  const [error, setError] = useState("");
  const [micOk, setMicOk] = useState(false);
  const [setupStep, setSetupStep] = useState<"pre" | "mic-test">("pre");
  const [micLevel, setMicLevel] = useState(0);
  const [sessionFinalized, setSessionFinalized] = useState(false);
  const [doneOutcome, setDoneOutcome] = useState<InterviewEndOutcome>("completed");
  const [finalizeError, setFinalizeError] = useState<string | null>(null);
  const micTestCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      micTestCleanupRef.current?.();
      if (disconnectTimerRef.current) {
        clearTimeout(disconnectTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const nextTokenHash = await hashInviteToken(token);

        const result = await validateInvite({ tokenHash: nextTokenHash });
        if (!cancelled) {
          const sessionData = result as SessionData;
          setSession(sessionData);
          setTokenHash(nextTokenHash);
          if (sessionData.status === "completed") {
            setDoneOutcome("completed");
            setStage("done");
          } else if (sessionData.status === "failed") {
            setDoneOutcome("evaluation_failed");
            setStage("done");
          } else {
            setStage(sessionData.status === "started" ? "live" : "ready");
          }
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setError(getErrorMessage(err, "Invalid or expired invite"));
          setStage("error");
        }
      }
    })();
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const testMic = async () => {
    try {
      micTestCleanupRef.current?.();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const audioContext = new AudioContext();
      const source = audioContext.createMediaStreamSource(stream);
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.65;
      source.connect(analyser);

      const data = new Uint8Array(analyser.frequencyBinCount);
      const interval = window.setInterval(() => {
        analyser.getByteFrequencyData(data);
        const rms = Math.sqrt(data.reduce((sum, value) => sum + value * value, 0) / data.length) / 255;
        setMicLevel(Math.min(1, rms * 2.2));
      }, 80);

      micTestCleanupRef.current = () => {
        window.clearInterval(interval);
        source.disconnect();
        void audioContext.close();
        stream.getTracks().forEach((track) => track.stop());
      };
      setMicOk(true);
      setSetupStep("mic-test");
    } catch {
      setError("Microphone access denied.");
    }
  };

  const enterInterview = useCallback(async () => {
    if (!session || !tokenHash) return;
    try {
      micTestCleanupRef.current?.();
      micTestCleanupRef.current = null;
      const resp = await fetch("/api/livekit/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: session.sessionId, tokenHash })
      });
      if (!resp.ok) throw new Error("Failed to get room token");
      const data = await resp.json();
      setLivekitToken(data.token);
      setLivekitUrl(data.url);
      setStage("live");
    } catch (err: unknown) {
      setError(getErrorMessage(err, "Failed to join interview room"));
    }
  }, [session, tokenHash]);

  const retryAgentDispatch = useCallback(async () => {
    if (!session || !tokenHash || completionRequestedRef.current || session.status === "completed") {
      return;
    }
    const resp = await fetch("/api/livekit/dispatch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId: session.sessionId, tokenHash })
    });
    if (!resp.ok) {
      throw new Error("Failed to retry AI interviewer dispatch");
    }
  }, [session, tokenHash]);

  const finalizeSession = useCallback(async (): Promise<FinalizeResult | null> => {
    if (!session || !tokenHash) return null;
    if (completionRequestedRef.current) return null;
    completionRequestedRef.current = true;
    setSessionFinalized(true);
    setFinalizeError(null);
    try {
      const result = (await requestComplete({
        sessionId: session.sessionId,
        tokenHash,
      })) as FinalizeResult;
      if (!result?.ok) {
        setFinalizeError(
          result?.reason === "missing_candidate_transcript"
            ? "We could not capture enough spoken responses to score this interview."
            : "We could not confirm interview completion on the server.",
        );
      }
      return result;
    } catch (err: unknown) {
      const message = getErrorMessage(err, "Failed to finalize interview session");
      setFinalizeError(message);
      console.error(message);
      return { ok: false, reason: "finalize_error" };
    }
  }, [requestComplete, session, tokenHash]);

  const handleInterviewEnded = useCallback((outcome: InterviewEndOutcome) => {
    explicitEndRef.current = true;
    if (disconnectTimerRef.current) {
      clearTimeout(disconnectTimerRef.current);
      disconnectTimerRef.current = null;
    }
    setDoneOutcome(outcome);
    setStage("done");
  }, []);

  const handleDisconnect = useCallback(() => {
    if (explicitEndRef.current || completionRequestedRef.current) {
      return;
    }
    if (disconnectTimerRef.current) {
      clearTimeout(disconnectTimerRef.current);
    }
    disconnectTimerRef.current = setTimeout(() => {
      void (async () => {
        const result = await finalizeSession();
        handleInterviewEnded(outcomeFromFinalize(result) ?? "connection_lost");
      })();
    }, 10000);
  }, [finalizeSession, handleInterviewEnded]);

  const handleEndInterview = useCallback(async () => {
    const result = await finalizeSession();
    return result ?? { ok: false };
  }, [finalizeSession]);

  useEffect(() => {
    if (stage === "live" && session?.status === "started" && (!livekitToken || !livekitUrl)) {
      void enterInterview();
    }
  }, [enterInterview, livekitToken, livekitUrl, session?.status, stage]);

  if (stage === "error") {
    return (
      <CenteredInterviewState
        icon="alert-tri"
        iconBg={C.redLight}
        iconColor={C.redDark}
        title="Interview Unavailable"
        description={error}
      />
    );
  }

  if (stage === "done") {
    const doneCopy = getDoneScreenCopy(doneOutcome, session?.roleName, finalizeError);
    return (
      <CenteredInterviewState
        icon={doneCopy.icon}
        iconBg={doneCopy.iconBg}
        iconColor={doneCopy.iconColor}
        title={doneCopy.title}
        description={doneCopy.description}
      />
    );
  }

  if (stage === "live" && livekitToken && livekitUrl) {
    return (
      <InterviewRoom
        token={livekitToken}
        serverUrl={livekitUrl}
        roleName={session?.roleName ?? "Role"}
        interviewPlan={session?.interviewPlan}
        startedAt={session?.startedAt}
        sessionId={session?.sessionId}
        tokenHash={tokenHash}
        onDisconnect={handleDisconnect}
        onError={(message) => setError(message)}
        onRetryAgent={retryAgentDispatch}
        onEndInterview={handleEndInterview}
        onEnd={handleInterviewEnded}
        sessionFinalized={sessionFinalized || session?.status === "completed"}
      />
    );
  }

  return (
    <div style={{ minHeight: "100vh", background: C.surface, display: "flex", flexDirection: "column", animation: "fadeIn 0.3s ease" }}>
      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
        <div style={{ maxWidth: 520, width: "100%", textAlign: "center" }}>
          <ApertureLogo size={48} fontSize={20} margin="0 auto 24px" />

          <h1 style={{ fontSize: 24, fontWeight: 700, color: C.text, marginBottom: 6, letterSpacing: "-0.02em" }}>
            AI Interview
          </h1>
          <p style={{ fontSize: 15, color: C.textSec, marginBottom: 32 }}>
            {session?.roleName ? `${session.roleName} at Aperture` : "Validating invite..."}
          </p>

          {stage === "loading" && <p style={{ fontSize: 14, color: C.textTer }}>Validating invite...</p>}
          {stage === "live" && (!livekitToken || !livekitUrl) && <p style={{ fontSize: 14, color: C.textTer }}>Rejoining active interview...</p>}

          {stage === "ready" && session && setupStep === "pre" && (
            <>
              <div style={{ background: C.bg, borderRadius: R.xl, padding: 28, textAlign: "left", marginBottom: 28 }}>
                <h3 style={{ fontSize: 15, fontWeight: 600, color: C.text, marginBottom: 16 }}>Before you begin</h3>
                <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                  <InstructionItem icon="clock" text="This interview takes approximately 5-10 minutes" />
                  <InstructionItem icon="mic" text="You'll be speaking with an AI interviewer - please use a microphone" />
                  <InstructionItem icon="message" text="Answer naturally, then tap Done answering when you finish each response" />
                  <InstructionItem icon="shield" text="Your responses are confidential and reviewed only by the hiring team" />
                </div>
              </div>

              <Btn variant="primary" size="lg" onClick={testMic} style={{ width: "100%", justifyContent: "center" }}>
                Test Microphone
              </Btn>
            </>
          )}

          {stage === "ready" && session && setupStep === "mic-test" && (
            <>
              <div style={{ background: C.bg, borderRadius: R.xl, padding: 32, marginBottom: 28 }}>
                <div style={{ width: 80, height: 80, borderRadius: R.pill, background: C.primaryLight, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 20px" }}>
                  <Icon name="mic" size={32} color={C.primary} />
                </div>
                <h3 style={{ fontSize: 15, fontWeight: 600, color: C.text, marginBottom: 8 }}>Microphone Test</h3>
                <p style={{ fontSize: 14, color: C.textTer, marginBottom: 20 }}>Speak to test your microphone</p>
                <MicLevelBars micLevel={micLevel} />
                <div style={{ fontSize: 13, color: C.green, fontWeight: 500 }}>
                  <Icon name="check" size={14} color={C.green} style={{ marginRight: 4 }} />
                  {micOk ? "Microphone detected" : "Waiting for microphone"}
                </div>
              </div>

              <Btn variant="primary" size="lg" onClick={enterInterview} disabled={!micOk} style={{ width: "100%", justifyContent: "center" }}>
                Begin Interview
              </Btn>
            </>
          )}

          {error && <p style={{ color: C.redDark, marginTop: 12, fontSize: 13 }}>{error}</p>}
        </div>
      </div>
    </div>
  );
}

function getDoneScreenCopy(
  outcome: InterviewEndOutcome,
  roleName?: string,
  finalizeError?: string | null,
) {
  const roleSuffix = roleName ? ` for ${roleName}` : "";
  if (outcome === "evaluation_failed") {
    return {
      icon: "alert-tri",
      iconBg: C.redLight,
      iconColor: C.redDark,
      title: "Interview Could Not Be Scored",
      description:
        finalizeError ??
        `We received your session${roleSuffix}, but not enough spoken responses were captured to generate a score. The recruiting team has been notified.`,
    };
  }
  if (outcome === "connection_lost") {
    return {
      icon: "alert-tri",
      iconBg: C.redLight,
      iconColor: C.redDark,
      title: "Interview Ended Early",
      description:
        finalizeError ??
        `Your connection dropped before we could fully confirm completion${roleSuffix}. If you were not finished, contact the recruiting team for a new invite.`,
    };
  }
  return {
    icon: "check",
    iconBg: C.greenLight,
    iconColor: C.greenDark,
    title: "Interview Complete",
    description:
      finalizeError
        ? `${finalizeError} Your session${roleSuffix} was still recorded where possible.`
        : `Thank you for completing the AI interview${roleSuffix}. Your responses have been recorded and will be reviewed by the hiring team.`,
  };
}

function ApertureLogo({ size, fontSize, margin }: { size: number; fontSize: number; margin?: string }) {
  return (
    <div style={{ width: size, height: size, borderRadius: R.lg, background: C.primary, display: "flex", alignItems: "center", justifyContent: "center", margin }}>
      <span style={{ fontSize, fontWeight: 700, color: "#fff" }}>A</span>
    </div>
  );
}

function InstructionItem({ icon, text }: { icon: string; text: string }) {
  return (
    <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
      <div style={{ width: 32, height: 32, borderRadius: R.md, background: C.primaryLight, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <Icon name={icon} size={16} color={C.primary} />
      </div>
      <span style={{ fontSize: 14, color: C.textSec, lineHeight: 1.5, paddingTop: 5 }}>{text}</span>
    </div>
  );
}

function MicLevelBars({ micLevel }: { micLevel: number }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 3, height: 40, marginBottom: 16 }}>
      {Array.from({ length: 20 }, (_, i) => {
        const barLevel = Math.max(0, micLevel - Math.abs(i - 10) * 0.04);
        return (
          <div key={i} style={{
            width: 4,
            borderRadius: 2,
            height: Math.max(4, barLevel * 40),
            background: barLevel > 0.1 ? C.primary : C.border,
            transition: "height 0.1s ease, background 0.1s",
          }} />
        );
      })}
    </div>
  );
}

function CenteredInterviewState({
  icon,
  iconBg,
  iconColor,
  title,
  description,
}: {
  icon: string;
  iconBg: string;
  iconColor: string;
  title: string;
  description: string;
}) {
  return (
    <div style={{ minHeight: "100vh", background: C.surface, display: "flex", alignItems: "center", justifyContent: "center", padding: 24, animation: "fadeIn 0.4s ease" }}>
      <div style={{ maxWidth: 480, textAlign: "center" }}>
        <div style={{ width: 64, height: 64, borderRadius: R.pill, background: iconBg, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 24px" }}>
          <Icon name={icon} size={32} color={iconColor} />
        </div>
        <h1 style={{ fontSize: 24, fontWeight: 700, color: C.text, marginBottom: 8 }}>{title}</h1>
        <p style={{ fontSize: 15, color: C.textSec, lineHeight: 1.6 }}>{description}</p>
      </div>
    </div>
  );
}
