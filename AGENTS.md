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
- **Desktop Optimization**: Prioritize desktop experience. Utilize full screen width (avoid small separate containers). Use dense information display (grids, columns) rather than mobile-first layouts on large screens. Dialogs and panels should be spacious (e.g., max-w-4xl for complex forms).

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

### Authentication & Authorization
Storia uses NextAuth v5 with JWT-based authentication and role-based access control. Follow these patterns to maintain security:

#### Authentication Utilities (`src/lib/auth/utils.ts`)
- `getCurrentUser()` — Returns authenticated user or null; use when auth is optional
- `requireAuth()` — Enforces authentication; returns user or 401 response
- `requireAdmin()` — Enforces admin role; returns user or 401/403 response
- `requireOwnership(type, id)` — Enforces resource ownership or admin role; returns user or 403 response
- `requireEpisodeOwnership(id)` — Shorthand for episode ownership check
- `requireSeriesOwnership(id)` — Shorthand for series ownership check

#### API Route Authorization Patterns

**Pattern 1: Admin-Only Endpoints**
```typescript
export async function GET() {
    const authResult = await requireAdmin();
    if (authResult instanceof NextResponse) return authResult;
    // authResult is now CurrentUser with admin role
    // ... proceed with admin operations
}
```

**Pattern 2: List Endpoints with User Filtering**
```typescript
export async function GET() {
    const user = await getCurrentUser();
    // Build where clause: non-admins see only their own data
    const whereClause = user && user.role !== "admin"
        ? { userId: user.id }
        : {};
    const items = await prisma.episode.findMany({ where: whereClause });
    return successResponse(items);
}
```

**Pattern 3: Resource Endpoints with Ownership Check**
```typescript
export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id } = await params;

    // CRITICAL: Check ownership BEFORE querying resource
    const authResult = await requireEpisodeOwnership(id);
    if (authResult instanceof NextResponse) return authResult;

    const episode = await prisma.episode.findUnique({ where: { id } });
    return successResponse(episode);
}
```

**Pattern 4: Create Endpoints with User Assignment**
```typescript
export async function POST(request: NextRequest) {
    const authResult = await requireAuth();
    if (authResult instanceof NextResponse) return authResult;

    const body = await request.json();
    const episode = await prisma.episode.create({
        data: {
            ...body,
            userId: authResult.id, // Assign ownership
        }
    });
    return successResponse(episode);
}
```

#### Page Component Authorization Patterns

**Server Components (Recommended)**
```typescript
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/utils";

export default async function AdminPage() {
    // Verify admin role at page load
    const user = await getCurrentUser();
    if (!user || user.role !== "admin") {
        redirect("/");
    }

    // ... render admin content
}
```

**Client Components**
```typescript
"use client";
import { useEffect } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";

export default function AdminClientPage() {
    const { data: session, status } = useSession();
    const router = useRouter();

    // Verify admin role
    useEffect(() => {
        if (status === "loading") return;
        if (!session?.user || session.user.role !== "admin") {
            router.push("/");
        }
    }, [session, status, router]);

    // ... render admin content
}
```

#### Security Checklist for New Features
When adding new API endpoints or pages:
1. ✅ **Authentication**: Use `requireAuth()` unless endpoint is intentionally public
2. ✅ **Authorization**: Check role with `requireAdmin()` for admin-only operations
3. ✅ **Ownership**: Use `requireEpisodeOwnership()` / `requireSeriesOwnership()` for resource access
4. ✅ **User Assignment**: Set `userId` when creating user-owned resources
5. ✅ **Admin Pages**: Add role verification to all `/admin/*` pages (server or client-side)
6. ✅ **Nested Resources**: Verify parent ownership (e.g., panel belongs to user's episode)

#### Common Anti-Patterns to Avoid
- ❌ **No ownership check on resource endpoints** — Always verify ownership before GET/PATCH/DELETE
- ❌ **Trusting client-provided userId** — Use `authResult.id` from session, never from request body
- ❌ **Skipping auth on "internal" routes** — All routes except public paths must require auth
- ❌ **Client-side only authorization** — Always enforce on server; client checks are UX only
- ❌ **Checking resource existence before ownership** — Check ownership first to prevent enumeration

#### Role Types
- `"admin"` — Full system access; can view/modify all users' data; access to `/admin/*` pages
- `"user"` — Standard user; can only access own episodes and series
- `"editor"` — (Reserved for future) Potential intermediate role for content moderation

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

By following these guidelines, agentic engineers minimize friction when contributing to Storia's ambitious AI storytelling pipeline. Treat this file (and the sources it references) as the source of truth before you change behavior.
