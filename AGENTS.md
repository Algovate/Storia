# AGENT WORKFLOW GUIDE

This repository powers **Storia** — an AI-first storytelling studio built on Next.js, prisma, Vitest, fluent-ffmpeg, and extensive AI/audio/video tooling. This file captures the commands and conventions any agentic engineer must follow when touching the codebase.

## 1. Command Cookbook

### Build / Dev
- `npm run dev` — launch the Next.js app with Turbopack for rapid iteration in the `src/app` surface.
- `npm run dev:ws` — spin up the WebSocket server (`src/server/index.ts`) via `tsx` for local orchestration work.
- `npm run build` — produce a full production Next.js build; this also runs linting/type checking via the standard Next toolchain.
- `npm run build:server` — compile the server-only TypeScript project (`tsconfig.server.json`) and patch paths with `tsc-alias` when you need standalone backend artifacts.
- `npm run start` / `npm run start:ws` / `npm run start:ws:compiled` — run the production server or compiled WebSocket stack locally.

### Lint / Typecheck / QA
- `npm run lint` — run ESLint across the repo; Next.js plugin is not yet wired but warnings are tracked.
- `npm run typecheck` — run `tsc --noEmit` to validate both frontend and backend typings.
- `npm run predeploy` — runs lint + typecheck + build in one go for release readiness.
- `npm run smoke:tasks` — exercise AI task timeouts, useful when touching async queue logic (`scripts/smoke-task-timeout.ts`).

### Testing
- `npm run test` — run the entire Vitest suite; quick but can be heavy.
- `npm run test:watch` — keep Vitest running in watch mode.
- `npm run test:ui` — start the Vitest UI for interactive debugging.
- **Single test**: `npm run test -- src/lib/audio/mixer.test.ts` (or equivalent path) runs just that file; extra arguments after `--` are forwarded to Vitest.

## 2. Foundational Expectations

### Imports & Modules
- Prefer absolute paths via the `@/` alias (`tsconfig.json`) to keep directories explicit (`@/components`, `@/lib`, `@/hooks`).
- Group imports: first Node.js / external packages, then shared internal packages, then local sibling modules. Keep them sorted alphabetically within each group.
- Keep default exports rare; prefer named exports unless the file is inherently one component or command (e.g., `stitchVideo`).

### Formatting
- Tailwind-style classes use multi-line arrays or template strings with consistent indentation. Keep `className` strings tidy and avoid inline concatenation when the logic becomes noisy.
- Favor early `return` statements to keep functions readable. Most hooks/components are already using early returns for loading or errors.
- Keep line length near ~120 characters. Use auto-formatting via `prettier` (Next.js default) when possible.

### Types & Null Safety
- Type everything when you touch it; prefer `type` or `interface` aliases for complex payloads instead of `any`.
- Use discriminated unions or `zod` schemas for API inputs and responses; align with `src/lib/api/response.ts` helpers when serializing errors.
- When a value might be absent, prefer `string | undefined` rather than raw `any`. Cast only when absolutely unavoidable, and document why if you must use `as unknown as X`.
- Keep runtime checks for `null`/`undefined` around network responses, especially in AI/audio/video pipelines (e.g., `checkVideoAudioPerInput`).

### Naming Conventions
- Hook names start with `use` (`useSeriesData`, `useSmartVideoConfig`). Keep names descriptive: `handleSmartGenerate`, `fetchEpisodeTransitionDuration`, `setIsSidebarCollapsed`.
- Components use PascalCase, even deeply nested ones (`SeriesHeader`, `PanelDetailHeader`). Keep files close to their components (SHARED under `components/`).
- Modules that expose CLI commands live under `src/lib/cli`; their exported commands should be `camelCase` functions describing behavior.

### Error Handling & Logging
- Use `try/catch` around async operations that interact with IO, external APIs, databases, or ffmpeg. Always swallow unexpected errors intentionally only when there is fallback logic documented.
- Wrap errors with user-friendly messages for toast notifications, then `console.error`/`logger.error` for stack visibility.
- The central logger (`src/lib/infra/logger.ts`) is used in backend utilities; follow its structured parameters (message string + metadata object).
- For WebSocket or async task handlers, propagate failures via `throw` after logging so upstream watchers (and UI) can decide on retries.

### Async Tasks & Side Effects
- Prefer `useEffect` with explicit dependency arrays (use `useMemo`/`useCallback` when needed). Avoid empty arrays unless the callback truly should run once.
- When awaiting remote actions (API requests, ffmpeg processing), update state (loading, progress) and provide fallback messaging when the backend returns 202 and a task ID.
- When handling `TaskUpdatePayload`, prefer typed helpers (`TaskUpdatePayload` from `src/types/socket.ts`) and guard `'taskId' in payload` before usage.
- Clean up temporary files explicitly (see `videoStitcher` logic). If you spawn ffmpeg or long-running tasks, ensure any temp directories are removed via `cleanupTempFiles` or `fs.rmSync`.

### UI / Styling
- Components rely on `shadcn/ui` primitives and Tailwind; keep design consistent with existing palettes (use tokens like `bg-primary`, `text-muted-foreground`).
- Buttons require `type` props (`type="button"`) when not submitting forms to avoid unexpected behaviour.
- When adding new UI, prefer purposeful layouts and avoid generic components that look like clones of others; variability is encouraged, but keep themes cohesive per section.

### Config & Environment
- Follow `.cursorrules`: limit env vars to sensitive secrets only; put configurable logic in `config/*.yaml` and load via `src/lib/config/server`. Do not hardcode feature flags via `.env` files.
- Use `getVideoConfig()`/`getAudioConfig()` helpers for environment-specific knobs rather than sprinkling magic numbers.

### Tests & Regressions
- Back-end heavy logic (video stitching, audio mixing, AI helpers) should have Vitest coverage under `src/lib`. Write tests that mock external APIs (ffmpeg calls, Prisma) where practical.
- Prefer `describe`/`it` blocks with clear names; use async testing helpers when awaiting tasks.
- When writing frontend tests (if added), follow the repository-wide preference for utilities under `src/components/ui` and `@/lib/utils/apiClient`.

### Documentation & Comments
- Keep comments focused on the "why," especially when describing transition math, ffmpeg filter graphs, or retry logic in async tasks.
- Document exported functions with JSDoc-style comments when the behavior is non-obvious or the API is used across different modules.
- Avoid TODOs without context—if you leave one, describe the expected next step and ticket reference if relevant.

### Cleanup / Repository Health
- Before committing, run the full lint + typecheck + build (`npm run predeploy`).
- When touching CLI code in `src/bin` or `src/lib/cli`, verify that command-line outputs remain friendly and human-readable.
- Maintain clarity between frontend and backend responsibilities; for example, keep story parsing/UI hooks under `src/hooks` and backend AI orchestration under `src/lib/tasks`.

## 3. Cursor / Copilot Rules
- Pull rules from `.cursorrules`: environment configuration decisions must use structured files; minimize general-purpose env vars and reserve `.env` for credentials/passwords. No `.github/copilot-instructions.md` exists, so no additional instructions apply.

## 4. Collaboration Signals
- When modifying shared state (Prisma models, story metadata), include schema awareness comments if you change shape.
- Prefer readable, staged commits that isolate features (UI vs backend) to help reviewers parse the diff.
- If you must introduce breaking changes or new scripts, document them here with illustrative commands and rationales.

## 5. Recap for Agents
1. Run lint + typecheck before `npm run build` when possible.
2. Respect import/formatting style: grouped, sorted, and powered by aliases.
3. Type-safely handle API inputs and async payloads, leaning on `zod` or explicit interfaces.
4. Use structured config (not env vars) for model/timeouts, obeying `.cursorrules`.
5. Clean up temp files when running multimedia/AI workflows and surface errors with friendly messages.
6. When touched, ensure UI components declare button `type`s and tailwind classes remain purposeful.
7. Keep documentation current: update this guide whenever new global commands or conventions appear.

By following these guidelines, agentic engineers minimize friction when contributing to Storia’s ambitious AI storytelling pipeline. Treat this file (and the sources it references) as the source of truth before you change behavior.
