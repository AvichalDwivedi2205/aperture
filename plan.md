# Aperture Recruiting V1 Execution Plan

## UI Source Of Truth

`Aperture Standalone.html` is the only UI source of truth.

Every screen must match its visual language:

```txt
white left sidebar
pale slate app background
thin slate borders
compact white cards
blue primary accent
green success badges
small dense operational text
dashboard-first product surface
first screen is the recruiter dashboard
visual system comes from Aperture Standalone.html
```

Before building any new UI, compare it against `Aperture Standalone.html`. If code and standalone design conflict, standalone design wins.

## Product Promise

```txt
automated screening turns applications into recruiter-ready shortlists
```

V1 flow:

```txt
recruiter creates role
  -> system generates public apply link
  -> candidate applies
  -> ATS parses and scores resume
  -> shortlisted candidate receives AI interview link
  -> candidate completes 5-10 minute AI voice interview
  -> system generates recruiter-ready report
  -> recruiter reviews shortlist and schedules human interviews
```

## Final Tech Stack

Use this exact stack for V1:

```txt
Runtime/package manager: Bun
Frontend: Next.js App Router + React
Auth: Clerk organizations
Backend/database/realtime: Convex Cloud
Voice rooms: LiveKit Cloud
Voice agent runtime: LiveKit Cloud Agents
Speech-to-text: ElevenLabs
Text-to-speech: ElevenLabs
Primary LLM: Gemini
Fallback LLM: OpenRouter
Local email: dev email sink
Production email: Resend
File storage: Convex storage
PDF reports: Playwright
Deployment: Vercel + Convex Cloud + LiveKit Cloud Agents
```

V1 infrastructure allowlist:

```txt
Vercel
Convex Cloud
LiveKit Cloud
LiveKit Cloud Agents
Clerk
Resend
ElevenLabs
Gemini
OpenRouter
```

## Deployment

Deploy exactly like this:

```txt
Next.js web app -> Vercel
Convex backend -> Convex Cloud
Voice rooms -> LiveKit Cloud
Voice agent -> LiveKit Cloud Agents
Auth -> Clerk
Email -> Resend when hosted
```

Local development:

```txt
bun install
bun run dev
bunx convex dev
EMAIL_PROVIDER=dev
```

Local email is written to:

```txt
.artifacts/dev-emails.jsonl
```

Production email uses:

```txt
Resend
Convex email job status
```

## Environment Variables

Next.js `.env.local`:

```txt
NEXT_PUBLIC_APP_URL=

NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
CLERK_SECRET_KEY=

NEXT_PUBLIC_CONVEX_URL=
CONVEX_DEPLOYMENT=

CLERK_JWT_ISSUER_DOMAIN=

LIVEKIT_URL=
LIVEKIT_API_KEY=
LIVEKIT_API_SECRET=
```

Convex dashboard env vars:

```txt
CLERK_JWT_ISSUER_DOMAIN=
APERTURE_LLM_PROVIDER=openai
OPENAI_API_KEY=
OPENAI_MODEL=gpt-5-mini
OPENROUTER_API_KEY=
OPENROUTER_MODEL=openai/gpt-5-mini
GEMINI_API_KEY=
GEMINI_MODEL=
OPENROUTER_SITE_URL=
OPENROUTER_APP_NAME=Aperture
EMAIL_PROVIDER=dev
RESEND_API_KEY=
APERTURE_EMAIL_FROM=
```

LiveKit Cloud Agents env vars:

```txt
NEXT_PUBLIC_CONVEX_URL=
CONVEX_DEPLOY_KEY=
LIVEKIT_URL=
LIVEKIT_API_KEY=
LIVEKIT_API_SECRET=
ELEVENLABS_API_KEY=
ELEVENLABS_VOICE_ID=
APERTURE_LLM_PROVIDER=openai
OPENAI_API_KEY=
OPENAI_MODEL=gpt-5-mini
OPENROUTER_API_KEY=
OPENROUTER_MODEL=openai/gpt-5-mini
GEMINI_API_KEY=
GEMINI_MODEL=
OPENROUTER_SITE_URL=
OPENROUTER_APP_NAME=Aperture
```

ElevenLabs API key permissions:

```txt
Text to Speech: Access
Speech to Text: Access
Voices: Read
```

`Voices: Write` is acceptable.

## Auth

Recruiter auth uses Clerk.

```txt
Clerk user = recruiter
Clerk organization = company workspace
Convex company = app-side company record
```

Candidate auth uses signed invite/apply tokens.

Candidate access:

```txt
/apply/{roleSlug}
/interview/{inviteToken}
```

Invite token storage:

```txt
generate raw invite token
hash token server-side
store tokenHash in Convex
send raw token in email link
validate by hashing presented token
```

Convex auth rules:

```txt
Use ConvexProviderWithClerk in Next.js
Use convex/auth.config.ts
Set CLERK_JWT_ISSUER_DOMAIN in Convex dashboard
Use ctx.auth.getUserIdentity() in recruiter-only functions
Use identity.tokenIdentifier as stable auth identity
Derive authorization identity from ctx.auth.getUserIdentity()
```

Roles:

```txt
admin
recruiter
reviewer
```

## Convex Backend Responsibilities

Convex owns durable product state:

```txt
companies
recruiters
roles
roleRubrics
applicationForms
candidates
applications
candidateNotes
resumeFiles
resumeExtracts
atsEvaluations
interviewInvites
interviewSessions
interviewPlans
interviewTurns
interviewEvaluations
reports
llmJobs
emailMessages
emailEvents
settings
auditLogs
```

Convex functions:

```txt
create company
create role
save role rubric
create public application
save resume file metadata
save resume extract
save ATS evaluation
update application status
add candidate manually
bulk update candidate statuses
save recruiter note
save recruiter decision
create interview invite
mark invite sent/opened/started/completed
create interview session
record transcript turn
save interview evaluation
save final report
write audit log
export role candidates
query dashboard metrics
query role pipeline
query candidate profile
enqueue durable LLM jobs
retry failed LLM jobs with backoff
dedupe LLM jobs by entity and input hash
```

Convex owns every durable non-realtime LLM workflow:

```txt
role rubric generation
resume parsing
resume autofill extraction
ATS match scoring
resume consistency analysis
interview plan generation
post-interview evaluation
report generation
email enqueue/send state
```

Durable LLM jobs:

```txt
kind
entityId
entityTable
status: queued | running | succeeded | failed | retrying
attemptCount
maxAttempts
nextRunAt
provider
model
inputHash
inputSnapshot
leaseOwner
leaseExpiresAt
lastError
resultArtifactId
createdAt
updatedAt
```

Durable LLM job execution:

```txt
create job with entityTable + entityId + kind + inputHash + inputSnapshot
dedupe by kind + entityTable + entityId + inputHash
run only jobs with status queued/retrying and nextRunAt <= now
claim job through one Convex mutation that sets status=running, leaseOwner, leaseExpiresAt
skip claimed jobs with active lease
on Gemini success, save artifact and mark job succeeded
on Gemini failure, retry through OpenRouter in same attempt
on provider failure, increment attemptCount
if attemptCount < maxAttempts, set status=retrying and nextRunAt using exponential backoff
if attemptCount >= maxAttempts, set status=failed and save lastError
internal mutations write all artifacts and status transitions
audit log records job started, retried, succeeded, failed
```

Job runner acceptance criteria:

```txt
claimJob mutation is the single path for taking work
claimJob reads eligible job and writes running lease in one Convex transaction
completeJob checks leaseOwner before saving success
failJob checks leaseOwner before saving retry/failed state
expired running leases become eligible for retry
job completion is idempotent
job artifacts save once per kind + entityTable + entityId + inputHash
```

Default retry policy:

```txt
maxAttempts=3
backoff schedule: 30s, 2m, 10m
lease duration: 2m
timeout per provider call: 60s
```

Convex actions call LLM providers. Convex mutations write state. Durable LLM workflows run in Convex.

Convex records live interview state and events.

## Next.js Responsibilities

Next.js owns UI and thin HTTP glue:

```txt
dashboard UI
role creation UI
role detail pipeline UI
candidate apply UI
resume autofill UI
candidate interview UI
candidate profile UI
settings UI
role candidate export route
Clerk session handling
LiveKit candidate token route
dev email reader route
PDF report route
```

Next.js routes may validate a request, call a Convex mutation/action, mint a short-lived token, or return UI data.

Gemini/OpenRouter calls for role rubric, ATS, interview planning, post-interview evaluation, reports, and other durable workflows run through Convex actions.

LiveKit carries interview audio directly between candidate browser and LiveKit Cloud Agent.

## LiveKit Cloud Agents Responsibilities

LiveKit Cloud Agents owns realtime voice interview runtime:

```txt
join interview room as AI interviewer
listen to candidate audio
stream ElevenLabs STT
call Gemini for interviewer reasoning
fallback to OpenRouter after Gemini failure
stream ElevenLabs TTS
publish AI audio back to LiveKit room
write transcript turns to Convex asynchronously
mark session started/completed in Convex
emit technical issue events
```

Live audio path:

```txt
candidate browser
  -> LiveKit Cloud
  -> LiveKit Cloud Agent
  -> ElevenLabs STT
  -> Gemini/OpenRouter
  -> ElevenLabs TTS
  -> LiveKit Cloud
  -> candidate browser
```

Convex receives async state writes only.

## Interview Architecture

Interview start:

```txt
candidate opens /interview/{inviteToken}
  -> Next.js page asks Convex to validate hashed invite token
  -> Convex checks expiry/status and loads role/application/candidate/plan
  -> Convex creates or resumes interviewSession
  -> Convex marks invite opened/started
  -> Next.js requests LiveKit token for that session
  -> token route asks Convex to authorize invite/session/room binding
  -> Next.js mints LiveKit candidate token for authorized room only
  -> candidate joins LiveKit room
  -> LiveKit Cloud Agent joins as AI interviewer
```

Participant identities:

```txt
candidate:<applicationId>
agent:<sessionId>
```

Transcript tagging happens at capture time, not by guessing from a final blob:

```txt
candidate audio track -> STT transcript -> speaker=candidate
agent LLM text -> write turn before TTS -> speaker=agent
```

Convex stores structured turns:

```txt
sessionId
speaker: candidate | agent
participantIdentity
turnIndex
text
atMs
confidence
isFinal
createdAt
```

The final evaluator reads structured `interviewTurns`, not an untagged transcript.

Interview end:

```txt
LiveKit Cloud Agent marks session completed
  -> Convex saves final transcript state
  -> Convex enqueues evaluateInterview job
  -> evaluator action scores transcript against plan/rubric/resume
  -> internal mutations save interviewEvaluation and report
  -> Convex updates application status
  -> Convex enqueues recruiter/candidate emails
```

Interview state rules:

```txt
one active interviewSession per invite
session room name generated by Convex
LiveKit token valid only for session room
candidate participant identity = candidate:<applicationId>
agent participant identity = agent:<sessionId>
turnIndex increases per session
duplicate transcript writes dedupe by sessionId + participantIdentity + turnIndex
session completion is idempotent
evaluation job enqueues once per completed session
```

LiveKit token acceptance criteria:

```txt
token route accepts invite/session proof from client
token route asks Convex to authorize join
Convex returns exact roomName and participantIdentity
token route mints token only from Convex-returned roomName and identity
client-provided roomName is ignored as authority
token TTL is short
token grants access to one room only
candidate token identity is candidate:<applicationId>
agent token identity is agent:<sessionId>
```

## LLM Policy

Use OpenAI as default model provider.

```txt
APERTURE_LLM_PROVIDER=openai
OPENAI_MODEL=gpt-5-mini
```

Fallback order is OpenAI, then OpenRouter, then Gemini.

OpenAI handles:

```txt
role rubric generation
resume parsing
ATS match scoring
resume consistency analysis
interview plan generation
voice interviewer reasoning
post-interview evaluation
report generation
```

OpenRouter handles:

```txt
fallback when Gemini request fails
manual model experiments from admin settings
```

All non-realtime agent code runs in Convex actions and calls one provider interface:

```ts
generateText({
  provider,
  model,
  messages,
  temperature,
  maxTokens
})
```

Provider SDK imports live inside provider adapters.

LiveKit Cloud Agent may call the same provider interface for realtime interviewer reasoning. It must still write durable turns and session status to Convex.

LLM output acceptance criteria:

```txt
each LLM workflow defines a strict schema
raw model output is parsed before use
parsed output is normalized before save
scores validate within 0..100
recommendations validate against allowed enums
concern labels validate against allowed labels
invalid output marks the job attempt failed
validated artifacts are the only artifacts saved to Convex
raw provider response may be stored for debugging only when size and privacy limits allow
```

## Email

Local development uses dev email sink.

```txt
EMAIL_PROVIDER=dev
.artifacts/dev-emails.jsonl
```

Production uses Resend.

```txt
EMAIL_PROVIDER=resend
```

Production sender:

```txt
From: Aperture Interviews <interviews@aperture-domain>
Reply-To: recruiter email
```

Email types:

```txt
application_confirmation
interview_invite
interview_reminder
interview_completion_confirmation
recruiter_completion_notification
```

Email status:

```txt
queued
sent
failed
```

Product truth:

```txt
clicked = candidate clicked invite
started = candidate joined LiveKit room
completed = interview completed
```

Resend webhook is a post-MVP enhancement after the app is hosted on Vercel.

Webhook adds provider delivery state:

```txt
delivered
bounced
complained
provider click/open events
```

## ATS

## Resume Autofill

Candidate apply page includes resume autofill.

Autofill flow:

```txt
candidate uploads resume
  -> file stored in Convex storage
  -> resume text extracted
  -> Convex enqueues resume autofill LLM job
  -> Convex action extracts candidate profile fields
  -> output validates against autofill schema
  -> apply form receives suggested values
  -> candidate reviews and edits values
  -> candidate submits final application
```

Autofill fields:

```txt
name
email
phone
linkedinUrl
githubUrl
portfolioUrl
location
currentTitle
yearsExperience
skills
summary
workHighlights
education
```

Autofill rules:

```txt
candidate controls final submitted values
autofill confidence stored per field
empty/low-confidence fields stay editable and unconfirmed
form marks autofilled values visually
submitted application stores candidate-reviewed values
raw resume file and extracted text remain attached to application
```

Autofill output acceptance criteria:

```txt
autofill output validates against strict schema
email and URL fields normalize before display
invalid email/URL values are omitted from autofill suggestions
skills list has bounded length
workHighlights list has bounded length
autofill job failure leaves manual application form usable
```

## ATS

Application form fields:

```txt
first name
last name
email
phone
location
resume file
LinkedIn URL
GitHub URL
portfolio URL
availability
role-specific knockout answers
cover note
AI screening consent timestamp
```

Role-specific knockout answers for V1:

```txt
years/skill requirement answer
work authorization answer
custom yes/no answer list from role rubric
```

ATS flow:

```txt
candidate submits application
  -> Convex creates candidate/application
  -> resume file stored in Convex storage
  -> resume text extracted
  -> Convex enqueues screening LLM job
  -> Convex action calls Gemini/OpenRouter
  -> action parses resume, scores ATS, flags consistency concerns
  -> internal mutations save extract/evaluation
  -> internal mutation updates application status
```

Role rubric includes:

```txt
must-have skills
nice-to-have skills
experience requirements
location/compensation requirements
knockout rules
custom criteria
interview competencies
scoring weights
```

ATS score:

```txt
must-have coverage: 40
nice-to-have coverage: 15
experience fit: 15
project relevance: 15
resume clarity/evidence: 10
logistics: 5
total: 100
```

Status rules:

```txt
score >= 75 plus zero knockout failures -> Shortlisted
score 55-74 -> Needs Manual Review
score < 55 -> Low Priority
critical knockout failure -> Needs Manual Review
```

V1 decisioning keeps every candidate visible to recruiters. Low scores map to `Low Priority`.

Allowed concern labels:

```txt
resume consistency concern
claim needs verification
ownership unclear
evidence weak
```

## Voice Interview

Interview length:

```txt
5-10 minutes
```

Candidate screen:

```txt
role name
duration
instructions
mic test
AI orb
current question text
timer
progress
repeat question
technical issue
```

Interview plan:

```txt
opening
role-specific question
resume-depth question
claim-verification question
problem-solving question
communication question
motivation question
closing
```

Live interviewer behavior:

```txt
ask one question at a time
listen for answer completion
ask one focused follow-up when needed
move to next planned section
handle repeat request
handle technical issue
close politely
```

Final score is generated by the post-interview evaluation job after interview completion.

## Interview Evaluation

Post-interview evaluator scores:

```txt
overall score
communication score
skill-depth score
project ownership score
problem-solving score
resume consistency score
role-fit score
```

Report includes:

```txt
final recommendation: Strong Fit / Maybe / Low Priority
strengths
concerns
best answer
weakest answer
claims needing verification
ATS reasoning
interview reasoning
score breakdown
PDF download
```

## Recruiter UX

Dashboard:

```txt
role cards
total applicants
ATS passed
interviews sent
interviews completed
strong fits
pending reviews
```

Role page:

```txt
pipeline: Applied -> ATS Screened -> Shortlisted -> Interview Invited -> Interview Completed -> Reviewed -> Moved Forward / Rejected
filters
search candidates
kanban view
table view
hybrid view
bulk invite
bulk move forward
bulk reject
single candidate quick actions
email status
candidate table
add candidate manually
export candidates
```

Candidate profile:

```txt
resume
autofill confidence
ATS score
ATS reasoning
missing must-haves
AI interview score
communication score
skill-depth score
resume consistency score
role-fit score
strengths
concerns
best answer
weakest answer
claims needing verification
recommendation
notes
actions
PDF download
```

Actions:

```txt
send interview invite
resend invite
reject
move forward
mark maybe
mark strong fit
mark low priority
add note
schedule next interview
download final PDF
```

Settings:

```txt
company profile
recruiter users
role defaults
pipeline default view: kanban | table | hybrid
theme accent: blue | teal | violet
LLM provider/model settings
email provider
email sender
retention policy
audit log view
```

## Build Order

Build in this exact order:

```txt
1. Convex auth and schema
2. Clerk organization bootstrap
3. Convex LLM provider interface and job table
4. Convex LLM job runner with retry/backoff/idempotency
5. Dashboard from Convex data
6. Role creation and Convex rubric generation job
7. Public apply page
8. Resume upload to Convex storage
9. Resume text extraction
10. Resume autofill extraction job and apply form review
11. Convex ATS parse/match/consistency job
12. Role pipeline page
13. Candidate profile page
14. Dev email invite flow
15. Convex interview plan generation job
16. LiveKit interview token flow
17. LiveKit Cloud Agent voice interviewer
18. Speaker-tagged transcript persistence to Convex
19. Convex post-interview evaluation job
20. Convex final report job
21. Final report page
22. PDF export
23. Resend production email
24. Settings/admin page
25. Audit log and retention jobs
```

## V1 Done Criteria

Recruiter can:

```txt
sign in
create organization
create role
copy apply link
receive applications
see ATS scores and reasoning
send AI interview invites
track invite/interview status
open candidate report
move forward/reject/mark maybe
download PDF report
```

Candidate can:

```txt
apply with public role link
upload resume and review autofilled form fields
receive email confirmation
open unique interview link
test mic
complete AI voice interview
receive completion confirmation
```

System can:

```txt
store all durable state in Convex
run durable LLM workflows as Convex jobs
retry failed LLM jobs with backoff
run voice interview through LiveKit Cloud Agents
store speaker-tagged interview turns
use ElevenLabs for STT/TTS
use Gemini as primary LLM
use OpenRouter as fallback
write dev emails locally
send production emails through Resend
generate recruiter-ready report
record audit events
```
