# OpenT — Technical Implementation Document

## Overview

OpenT is an AI-powered learning platform that generates personalized study experiences using RAG over uploaded documents, Convex vector search, and agent-orchestrated content generation.

## Architecture

```
Next.js App Router (React 19, TypeScript, Tailwind, shadcn/ui)
        │
        ▼
Convex backend
  ├── queries / mutations (realtime UI)
  ├── actions (LLM + external search)
  ├── file storage (PDFs, images)
  └── vector search (embeddings + chunk metadata)
        │
        ▼
Agent layer (LangGraph)
  ├── roadmap generator
  ├── content / quiz / flashcard / notes generators
  └── deep research agent (multi-source search + citations)
```

## Convex Schema (core tables)

- `workspaces` — user study spaces with goals and settings
- `documents` — uploaded files, OCR text, processing status
- `documentChunks` — chunked text + embedding refs + source metadata
- `roadmaps` — generated learning paths with nodes/edges
- `contentSlides` — slide-based lessons linked to roadmap topics
- `quizzes`, `flashcards`, `notes` — study artifacts tied to content
- `researchReports` — citation-backed markdown reports

## RAG Pipeline

1. **Ingest** — PDF/image upload to Convex storage; OCR extracts text when needed.
2. **Chunk** — semantic splitting with heading boundaries and overlap; store source page/section metadata.
3. **Embed** — batch embedding via action; upsert into vector index.
4. **Retrieve** — hybrid query: vector similarity + workspace filter + optional rerank.
5. **Generate** — LLM answers only from retrieved chunks; inline citations map to chunk IDs.
6. **Evaluate** — regression prompts for weak-retrieval cases; log retrieval confidence.

## Study Tools

| Tool | Behavior |
|------|----------|
| Quizzes | MCQ, true/false, short answer generated from slide content or RAG context |
| Flashcards | Front/back pairs with spaced-repetition-ready structure |
| Notes | Concise revision summaries from selected topics |
| Research | Normal (20–30 sources) vs comprehensive (70–80 sources) modes |

## Tradeoffs

- **Convex actions vs external Python service** — kept orchestration in Convex actions for simpler deployment; would split heavy OCR to a worker at scale.
- **Single-workspace MVP** — multi-tenant isolation deferred; schema uses `workspaceId` on all child tables for future expansion.
- **Web search optional** — RAG-first for document learning; Tavily/Perplexity used only when workspace docs are insufficient.

## Production Improvements

- Rate limiting on embedding and generation actions
- Retrieval confidence thresholds with human-readable “insufficient evidence” states
- Background job dashboards for document processing failures
- Tenant-level authorization tests and audit logs for document access
- Cost dashboards for LLM and embedding usage per workspace

## Demo Video

The accompanying YouTube walkthrough covers: workspace creation, document upload, roadmap generation, slide content, quiz/flashcard generation, and a research report with citations.
