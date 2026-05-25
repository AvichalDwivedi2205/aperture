#!/usr/bin/env bash
# Creates 40+ small atomic commits for the aperture project.
set -euo pipefail
cd "$(dirname "$0")/.."

git init -b main

commit() {
  local msg="$1"
  shift
  git add "$@"
  git commit -m "$msg"
}

# --- Foundation ---
commit "chore: add gitignore" .gitignore
commit "chore: add package manifest" package.json
commit "chore: add npm lockfile" package-lock.json
commit "chore: add bun lockfile" bun.lock
commit "chore: add TypeScript config" tsconfig.json
commit "chore: add Next.js config" next.config.mjs next-env.d.ts
commit "chore: add proxy middleware" proxy.ts
commit "docs: add AGENTS instructions" AGENTS.md
commit "docs: add CLAUDE instructions" CLAUDE.md
commit "docs: add project plan" plan.md
commit "chore: add skills lock file" skills-lock.json

# --- Convex toolchain ---
commit "chore: add Convex TypeScript config" convex/tsconfig.json
commit "feat(convex): add database schema" convex/schema.ts
commit "feat(convex): add auth config" convex/auth.config.ts
commit "feat(convex): add auth helpers" convex/auth.ts
commit "feat(convex): add companies module" convex/companies.ts
commit "feat(convex): add roles module" convex/roles.ts
commit "feat(convex): add applications module" convex/applications.ts
commit "feat(convex): add pipeline module" convex/pipeline.ts
commit "feat(convex): add dashboard queries" convex/dashboard.ts
commit "feat(convex): add audit log module" convex/auditLog.ts
commit "feat(convex): add candidate notes" convex/candidateNotes.ts
commit "feat(convex): add candidate profile" convex/candidateProfile.ts
commit "feat(convex): add interviews module" convex/interviews.ts
commit "feat(convex): add interview sessions" convex/interviewSessions.ts
commit "feat(convex): add artifacts storage" convex/artifacts.ts
commit "feat(convex): add storage helpers" convex/storage.ts
commit "feat(convex): add email templates" convex/emailTemplates.ts
commit "feat(convex): add email records" convex/emailRecords.ts
commit "feat(convex): add email mutations" convex/emailMutations.ts
commit "feat(convex): add email actions" convex/emailActions.ts
commit "feat(convex): add LLM schemas" convex/llmSchemas.ts
commit "feat(convex): add LLM provider" convex/llmProvider.ts
commit "feat(convex): add LLM runner" convex/llmRunner.ts
commit "feat(convex): add LLM jobs" convex/llmJobs.ts
commit "feat(convex): add resume extraction" convex/resumeExtraction.ts
commit "feat(convex): add resume extraction helpers" convex/resumeExtractionHelpers.ts
commit "feat(convex): add resume processor" convex/resumeProcessor.ts
commit "feat(convex): add retention policies" convex/retention.ts
commit "feat(convex): add cron jobs" convex/crons.ts
commit "feat(convex): add HTTP routes" convex/http.ts

# --- Convex generated ---
commit "chore: add Convex generated API" convex/_generated/api.js convex/_generated/api.d.ts
commit "chore: add Convex generated server" convex/_generated/server.js convex/_generated/server.d.ts
commit "chore: add Convex generated data model" convex/_generated/dataModel.d.ts
commit "chore: add Convex AI guidelines" convex/_generated/ai/guidelines.md convex/_generated/ai/ai-files.state.json

# --- Shared lib ---
commit "feat(lib): add domain types" lib/types/domain.ts
commit "feat(lib): add design tokens" lib/design-tokens.ts
commit "feat(lib): add Convex server client" lib/convex/server.ts
commit "feat(lib): add security token helpers" lib/security/tokens.ts
commit "feat(lib): add email templates" lib/email/templates.ts
commit "feat(lib): add LiveKit token helper" lib/livekit/token.ts
commit "feat(lib): add LiveKit voice agent" lib/livekit/voice-agent.ts

# --- UI components ---
commit "feat(ui): add shared UI primitives" components/ui.tsx
commit "feat(ui): add sidebar navigation" components/Sidebar.tsx
commit "feat(ui): add auth controls" components/AuthControls.tsx
commit "feat(ui): add interview room" components/InterviewRoom.tsx
commit "feat(landing): add reveal hook" components/landing/useReveal.ts
commit "feat(landing): add nav component" components/landing/LandingNav.tsx
commit "feat(landing): add hero section" components/landing/HeroSection.tsx
commit "feat(landing): add problem section" components/landing/ProblemSection.tsx
commit "feat(landing): add features section" components/landing/FeaturesSection.tsx
commit "feat(landing): add how-it-works section" components/landing/HowItWorks.tsx
commit "feat(landing): add stats section" components/landing/StatsSection.tsx
commit "feat(landing): add product showcase" components/landing/ProductShowcase.tsx
commit "feat(landing): add CTA section" components/landing/CtaSection.tsx
commit "feat(landing): add footer" components/landing/LandingFooter.tsx
commit "feat(landing): add dashboard screen mock" components/landing/screens/DashboardScreen.tsx
commit "feat(landing): add roles screen mock" components/landing/screens/RolesScreen.tsx
commit "feat(landing): add pipeline screen mock" components/landing/screens/PipelineScreen.tsx
commit "feat(landing): add candidate screen mock" components/landing/screens/CandidateScreen.tsx

# --- App shell ---
commit "feat(app): add global styles" app/globals.css
commit "feat(app): add root layout" app/layout.tsx
commit "feat(app): add providers" app/providers.tsx
commit "feat(app): add landing page" app/page.tsx
commit "feat(app): add dashboard layout" "app/(dashboard)/layout.tsx"
commit "feat(app): add dashboard home" "app/(dashboard)/dashboard/page.tsx"
commit "feat(app): add roles list page" "app/(dashboard)/roles/page.tsx"
commit "feat(app): add role detail page" "app/(dashboard)/roles/[roleId]/page.tsx"
commit "feat(app): add new role page" "app/(dashboard)/roles/new/page.tsx"
commit "feat(app): add candidate detail page" "app/(dashboard)/candidates/[applicationId]/page.tsx"
commit "feat(app): add report page" "app/(dashboard)/reports/[applicationId]/page.tsx"
commit "feat(app): add audit page" "app/(dashboard)/audit/page.tsx"
commit "feat(app): add apply page" "app/apply/[roleSlug]/page.tsx"
commit "feat(app): add interview page" "app/interview/[token]/page.tsx"

# --- API routes ---
commit "feat(api): add application submit route" app/api/applications/submit/route.ts
commit "feat(api): add dev emails route" app/api/dev-emails/route.ts
commit "feat(api): add LiveKit token route" app/api/livekit/token/route.ts
commit "feat(api): add report PDF route" "app/api/reports/[applicationId]/pdf/route.ts"
commit "feat(api): add Resend webhook route" app/api/resend/webhook/route.ts

# --- LiveKit Python agent ---
commit "feat(agent): add Dockerfile" livekit-agent/Dockerfile
commit "feat(agent): add Python project config" livekit-agent/pyproject.toml livekit-agent/.python-version
commit "feat(agent): add Convex client" livekit-agent/convex_client.py
commit "feat(agent): add voice agent entrypoint" livekit-agent/agent.py

# --- Static assets ---
commit "chore: add screenshot artifacts" .artifacts/apply.png .artifacts/dashboard.png .artifacts/interview.png

# --- Agent skills: convex-create-component ---
commit "chore(skills): add convex-create-component skill" .agents/skills/convex-create-component/SKILL.md
commit "chore(skills): add convex-create-component agent config" .agents/skills/convex-create-component/agents/openai.yaml
commit "chore(skills): add convex-create-component icon" .agents/skills/convex-create-component/assets/icon.svg
commit "chore(skills): add convex-create-component advanced patterns" .agents/skills/convex-create-component/references/advanced-patterns.md
commit "chore(skills): add convex-create-component hybrid components" .agents/skills/convex-create-component/references/hybrid-components.md
commit "chore(skills): add convex-create-component local components" .agents/skills/convex-create-component/references/local-components.md
commit "chore(skills): add convex-create-component packaged components" .agents/skills/convex-create-component/references/packaged-components.md

# --- Agent skills: convex-migration-helper ---
commit "chore(skills): add convex-migration-helper skill" .agents/skills/convex-migration-helper/SKILL.md
commit "chore(skills): add convex-migration-helper agent config" .agents/skills/convex-migration-helper/agents/openai.yaml
commit "chore(skills): add convex-migration-helper icon" .agents/skills/convex-migration-helper/assets/icon.svg
commit "chore(skills): add convex-migration-helper patterns" .agents/skills/convex-migration-helper/references/migration-patterns.md
commit "chore(skills): add convex-migration-helper component docs" .agents/skills/convex-migration-helper/references/migrations-component.md

# --- Agent skills: convex-performance-audit ---
commit "chore(skills): add convex-performance-audit skill" .agents/skills/convex-performance-audit/SKILL.md
commit "chore(skills): add convex-performance-audit agent config" .agents/skills/convex-performance-audit/agents/openai.yaml
commit "chore(skills): add convex-performance-audit icon" .agents/skills/convex-performance-audit/assets/icon.svg
commit "chore(skills): add convex-performance-audit function budget" .agents/skills/convex-performance-audit/references/function-budget.md
commit "chore(skills): add convex-performance-audit hot path rules" .agents/skills/convex-performance-audit/references/hot-path-rules.md
commit "chore(skills): add convex-performance-audit OCC conflicts" .agents/skills/convex-performance-audit/references/occ-conflicts.md
commit "chore(skills): add convex-performance-audit subscription cost" .agents/skills/convex-performance-audit/references/subscription-cost.md

# --- Agent skills: convex-quickstart ---
commit "chore(skills): add convex-quickstart skill" .agents/skills/convex-quickstart/SKILL.md
commit "chore(skills): add convex-quickstart agent config" .agents/skills/convex-quickstart/agents/openai.yaml
commit "chore(skills): add convex-quickstart icon" .agents/skills/convex-quickstart/assets/icon.svg

# --- Agent skills: convex-setup-auth ---
commit "chore(skills): add convex-setup-auth skill" .agents/skills/convex-setup-auth/SKILL.md
commit "chore(skills): add convex-setup-auth agent config" .agents/skills/convex-setup-auth/agents/openai.yaml
commit "chore(skills): add convex-setup-auth icon" .agents/skills/convex-setup-auth/assets/icon.svg
commit "chore(skills): add convex-setup-auth Auth0 reference" .agents/skills/convex-setup-auth/references/auth0.md
commit "chore(skills): add convex-setup-auth Clerk reference" .agents/skills/convex-setup-auth/references/clerk.md
commit "chore(skills): add convex-setup-auth Convex Auth reference" .agents/skills/convex-setup-auth/references/convex-auth.md
commit "chore(skills): add convex-setup-auth WorkOS reference" .agents/skills/convex-setup-auth/references/workos-authkit.md

# --- Agent skills: convex router ---
commit "chore(skills): add convex skill router" .agents/skills/convex/SKILL.md

echo ""
echo "Done. Commit count:"
git rev-list --count HEAD
