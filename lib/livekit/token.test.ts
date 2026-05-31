// @ts-nocheck -- Bun's test module is available at runtime but not in this app's TS config.
import { describe, expect, test } from "bun:test";
import {
  duplicateInterviewAgentParticipants,
  isActiveInterviewDispatch,
  isDispatchWithinJoinGrace,
  isInterviewAgentParticipant,
} from "./token";

describe("isActiveInterviewDispatch", () => {
  test("treats pending dispatch with no jobs as active", () => {
    expect(
      isActiveInterviewDispatch({
        agentName: "aperture-interviewer-v2",
        state: { jobs: [], deletedAt: 0 },
      } as any)
    ).toBe(true);
  });

  test("treats pending and running jobs as active", () => {
    expect(
      isActiveInterviewDispatch({
        agentName: "aperture-interviewer-v2",
        state: { jobs: [{ state: { status: 0, endedAt: 0 } }], deletedAt: 0 },
      } as any)
    ).toBe(true);

    expect(
      isActiveInterviewDispatch({
        agentName: "aperture-interviewer-v2",
        state: { jobs: [{ state: { status: "JS_RUNNING", endedAt: "0" } }], deletedAt: 0 },
      } as any)
    ).toBe(true);
  });

  test("ignores terminal and deleted dispatches", () => {
    expect(
      isActiveInterviewDispatch({
        agentName: "aperture-interviewer-v2",
        state: { jobs: [{ state: { status: "JS_FAILED", endedAt: 123 } }], deletedAt: 0 },
      } as any)
    ).toBe(false);

    expect(
      isActiveInterviewDispatch({
        agentName: "aperture-interviewer-v2",
        state: { jobs: [], deletedAt: 123 },
      } as any)
    ).toBe(false);
  });
});

describe("isDispatchWithinJoinGrace", () => {
  test("keeps recent active dispatches while agent joins", () => {
    expect(
      isDispatchWithinJoinGrace(
        {
          agentName: "aperture-interviewer-v2",
          state: {
            createdAt: 1_780_000_000_000_000_000n,
            deletedAt: 0,
            jobs: [{ state: { status: "JS_RUNNING", endedAt: 0 } }],
          },
        } as any,
        1_780_000_000_010,
        15_000,
      )
    ).toBe(true);
  });

  test("does not keep stale running dispatches without a joined participant", () => {
    expect(
      isDispatchWithinJoinGrace(
        {
          agentName: "aperture-interviewer-v2",
          state: {
            createdAt: 1_780_000_000_000_000_000n,
            deletedAt: 0,
            jobs: [{ state: { status: "JS_RUNNING", endedAt: 0 } }],
          },
        } as any,
        1_780_000_030_000,
        15_000,
      )
    ).toBe(false);
  });
});

describe("isInterviewAgentParticipant", () => {
  test("recognizes LiveKit agent participant kind and interview identity", () => {
    expect(isInterviewAgentParticipant({ identity: "worker", kind: 4 } as any)).toBe(true);
    expect(isInterviewAgentParticipant({ identity: "aperture-interviewer-v2", kind: 0 } as any)).toBe(true);
    expect(isInterviewAgentParticipant({ identity: "candidate:abc", kind: 0 } as any)).toBe(false);
  });
});

describe("duplicateInterviewAgentParticipants", () => {
  test("keeps oldest agent and removes later duplicate workers", () => {
    expect(
      duplicateInterviewAgentParticipants([
        { identity: "candidate:abc", kind: 0, joinedAt: 100n, joinedAtMs: 100_000n },
        { identity: "agent-newest", kind: 4, joinedAt: 103n, joinedAtMs: 103_000n },
        { identity: "agent-oldest", kind: 4, joinedAt: 101n, joinedAtMs: 101_000n },
        { identity: "agent-middle", kind: 4, joinedAt: 102n, joinedAtMs: 102_000n },
      ] as any)
    ).toEqual([
      expect.objectContaining({ identity: "agent-middle" }),
      expect.objectContaining({ identity: "agent-newest" }),
    ]);
  });

  test("returns no duplicates for one agent", () => {
    expect(
      duplicateInterviewAgentParticipants([
        { identity: "agent-only", kind: 4, joinedAt: 101n, joinedAtMs: 101_000n },
      ] as any)
    ).toEqual([]);
  });
});
