// @ts-nocheck -- Bun's test module is available at runtime but not in this app's TS config.
import { describe, expect, test } from "bun:test";
import { isActiveInterviewDispatch } from "./token";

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
