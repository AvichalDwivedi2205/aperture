import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

crons.interval("process LLM jobs", { seconds: 15 }, internal.llmRunner.processNextJob, {});
crons.interval("recover expired leases", { seconds: 60 }, internal.llmJobs.recoverExpiredLeases, {});
crons.interval("cleanup stale jobs", { hours: 24 }, internal.retention.cleanupStaleJobs, {});

export default crons;
