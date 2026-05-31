/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as admin from "../admin.js";
import type * as applications from "../applications.js";
import type * as artifacts from "../artifacts.js";
import type * as auditLog from "../auditLog.js";
import type * as auth from "../auth.js";
import type * as candidateNotes from "../candidateNotes.js";
import type * as candidateProfile from "../candidateProfile.js";
import type * as companies from "../companies.js";
import type * as crons from "../crons.js";
import type * as dashboard from "../dashboard.js";
import type * as deleteCascade from "../deleteCascade.js";
import type * as demoSeed from "../demoSeed.js";
import type * as emailActions from "../emailActions.js";
import type * as emailMutations from "../emailMutations.js";
import type * as emailRecords from "../emailRecords.js";
import type * as emailTemplates from "../emailTemplates.js";
import type * as finalRoundActions from "../finalRoundActions.js";
import type * as finalRoundValidators from "../finalRoundValidators.js";
import type * as finalRounds from "../finalRounds.js";
import type * as http from "../http.js";
import type * as interviewPlanVoice from "../interviewPlanVoice.js";
import type * as interviewSessions from "../interviewSessions.js";
import type * as interviews from "../interviews.js";
import type * as llmAlerts from "../llmAlerts.js";
import type * as llmJobLabels from "../llmJobLabels.js";
import type * as llmJobs from "../llmJobs.js";
import type * as llmProvider from "../llmProvider.js";
import type * as llmRunner from "../llmRunner.js";
import type * as llmSchemas from "../llmSchemas.js";
import type * as pipeline from "../pipeline.js";
import type * as resumeProcessor from "../resumeProcessor.js";
import type * as retention from "../retention.js";
import type * as roles from "../roles.js";
import type * as storage from "../storage.js";
import type * as validators from "../validators.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  admin: typeof admin;
  applications: typeof applications;
  artifacts: typeof artifacts;
  auditLog: typeof auditLog;
  auth: typeof auth;
  candidateNotes: typeof candidateNotes;
  candidateProfile: typeof candidateProfile;
  companies: typeof companies;
  crons: typeof crons;
  dashboard: typeof dashboard;
  deleteCascade: typeof deleteCascade;
  demoSeed: typeof demoSeed;
  emailActions: typeof emailActions;
  emailMutations: typeof emailMutations;
  emailRecords: typeof emailRecords;
  emailTemplates: typeof emailTemplates;
  finalRoundActions: typeof finalRoundActions;
  finalRoundValidators: typeof finalRoundValidators;
  finalRounds: typeof finalRounds;
  http: typeof http;
  interviewPlanVoice: typeof interviewPlanVoice;
  interviewSessions: typeof interviewSessions;
  interviews: typeof interviews;
  llmAlerts: typeof llmAlerts;
  llmJobLabels: typeof llmJobLabels;
  llmJobs: typeof llmJobs;
  llmProvider: typeof llmProvider;
  llmRunner: typeof llmRunner;
  llmSchemas: typeof llmSchemas;
  pipeline: typeof pipeline;
  resumeProcessor: typeof resumeProcessor;
  retention: typeof retention;
  roles: typeof roles;
  storage: typeof storage;
  validators: typeof validators;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
