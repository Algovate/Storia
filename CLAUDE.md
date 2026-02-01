# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Storia** (好剧工坊) is an AI-first storytelling studio that transforms stories into animated comic episodes and series. It's a full-stack Next.js application with extensive AI integration for image generation, video production, and audio synthesis.

**Core Technologies**: Next.js 15.5.9, React 19, TypeScript, Prisma (SQLite), Socket.io, NextAuth v5, Tailwind CSS, shadcn/ui, FFmpeg, Google Gemini AI

## Essential Commands

### Development
```bash
npm run dev              # Start Next.js app with Turbopack
npm run dev:ws           # Start WebSocket server for real-time features
npm run build            # Production build (includes client capabilities generation)
npm run build:server    # Compile standalone server with path resolution
```

### Testing
```bash
npm run test             # Run full Vitest suite
npm run test:watch       # Watch mode
npm run test:ui          # Interactive Vitest UI
npm run test -- src/lib/audio/mixer.test.ts  # Single test file
```

### Quality Assurance
```bash
npm run lint             # ESLint
npm run typecheck        # TypeScript validation
npm run predeploy        # Lint + typecheck + build (pre-deployment)
```

### Database
```bash
npm run db:generate      # Generate Prisma client
npm run db:push          # Push schema changes to database
npm run db:studio        # Open Prisma Studio
```

## Architecture Overview

### Directory Structure
- `src/app/` - Next.js App Router pages and API routes
- `src/components/` - React UI components organized by feature
- `src/lib/` - Core business logic and utilities
- `src/hooks/` - React custom hooks
- `src/server/` - Custom Express/Socket.io server
- `config/` - YAML configuration files (NOT environment variables)
- `prisma/` - Database schema

### Key Service Modules
- `lib/ai/` - AI integration (image generation, story parsing, content sanitization)
- `lib/story/` - Story parsing, templates, action planning
- `lib/panels/` - Panel generation orchestration
- `lib/video/` - Video generation and stitching
- `lib/audio/` - TTS, audio mixing, BGM generation
- `lib/tasks/` - Async task orchestration with real-time updates
- `lib/characters/` - Character management and consistency
- `lib/export/` - Multi-format export (ZIP, HTML, CapCut, Webtoon)

### Real-time Architecture
- Socket.io server at `src/server/index.ts`
- Episode-based rooms (`episode:${episodeId}`)
- Background task polling every 5 seconds
- Real-time progress updates for panel/video/audio generation

## Configuration Management

**CRITICAL**: Follow the `.cursorrules` philosophy:
- **Use YAML config files** in `config/` directory for all logic, model selection, timeouts, and behavioral settings
- **Reserve `.env` files** strictly for sensitive credentials (API keys, database URLs, secrets)
- **Load configuration** server-side using `src/lib/config/server.ts`
- **Never use environment variables** for feature flags or general configuration choices

### Key Config Files
- `config/app.yaml` - Server settings, storage, aspect ratios, style presets
- `config/ai.yaml` - Model selection and AI settings
- `config/models.yaml` - Model definitions and capabilities
- `config/providers.yaml` - AI provider endpoints
- `config/audio.yaml` / `config/video.yaml` - Media processing settings

## Authentication & Authorization

Uses NextAuth v5 with JWT and role-based access control (`admin`/`user`).

### Auth Utilities (`src/lib/auth/utils.ts`)
- `getCurrentUser()` - Optional auth (returns user or null)
- `requireAuth()` - Enforce authentication
- `requireAdmin()` - Admin-only access
- `requireOwnership(type, id)` - Resource ownership check
- `requireEpisodeOwnership(id)` - Episode ownership shorthand
- `requireSeriesOwnership(id)` - Series ownership shorthand

### API Route Patterns
```typescript
// Admin-only endpoint
const authResult = await requireAdmin();
if (authResult instanceof NextResponse) return authResult;

// Resource endpoint with ownership check
const authResult = await requireEpisodeOwnership(id);
if (authResult instanceof NextResponse) return authResult;

// Create endpoint with user assignment
const episode = await prisma.episode.create({
    data: { ...body, userId: authResult.id }
});
```

## Database Schema (Prisma)

### Core Models
- **Episode** - Main content unit with status tracking (INIT → STORY_READY → GENERATING → DONE)
- **Series** - Groups episodes, stores reusable assets
- **Panel** - Individual comic panels with generation history
- **Character** - Episode-level characters with visual consistency
- **AsyncTask** - Background job tracking (20+ task types)
- **GenerationHistory** - Tracks all generation attempts per panel

### Key Enums
- `EpisodeStatus`: INIT, STORY_READY, REF_READY, GENERATING, VERIFYING, DONE
- `PanelStatus`: PENDING, GENERATING, CHECKING, APPROVED, REJECTED, FAILED
- `AsyncTaskType`: PANEL_GENERATION, VIDEO_GENERATION, AUDIO_GENERATION, etc.

## Development Guidelines

### Import Conventions
- Use `@/` alias for absolute paths (`@/components`, `@/lib`, `@/hooks`)
- Group imports: Node.js/external → internal → local siblings
- Prefer named exports over default exports

### Type Safety
- Type everything when touched; prefer `type`/`interface` over `any`
- Use discriminated unions or Zod schemas for API inputs
- Runtime checks for `null`/`undefined` around network responses

### Error Handling
- `try/catch` around async operations (IO, APIs, databases, ffmpeg)
- Use central logger (`src/lib/infra/logger.ts`) for backend
- Propagate failures via `throw` after logging for upstream handling
- **Avoid excessive console output** - use the logging system instead of `console.log`
- Use `logger.info()`, `logger.error()`, `logger.warn()` for structured logging
- Reserve `console.log` only for temporary debugging (remove before commit)

### UI/Styling
- Built on shadcn/ui primitives and Tailwind CSS
- Always specify `type="button"` on buttons that don't submit forms
- Keep design consistent with existing palettes (`bg-primary`, `text-muted-foreground`)
- **All user-facing UI text must be in Chinese (中文)** - buttons, labels, messages, tooltips, etc.
- Use English only for: code comments, variable names, function names, technical logs

### Logging and Console Output
- **Use the central logger (`src/lib/infra/logger.ts`) for all backend logging**
- **Avoid excessive console output** - console.log/warn/error should be rare
- Use structured logging with context objects:
  - `logger.info('Operation completed', { context, data })`
  - `logger.warn('Configuration missing', { field, defaultValue })`
  - `logger.error('Operation failed', { error: error.message, context })`
- Reserve `console.log` only for temporary debugging (must be removed before commit)
- Never use console.log in production code or committed code

## Story-to-Video Pipeline

1. **Story Input** → Raw text or structured outline
2. **Story Parsing** → AI extracts scenes, characters, locations
3. **Panel Generation** → AI generates images for each scene
4. **Consistency Checking** → Verify character/location consistency
5. **Video Generation** → Convert panels to motion video
6. **Audio Generation** → TTS narration, BGM, sound effects
7. **Video Stitching** → Combine all elements into final video
8. **Export** → Multiple formats (Webtoon, PNG, PDF, CapCut)

## Security Checklist

When adding new features:
1. ✅ Use `requireAuth()` unless endpoint is intentionally public
2. ✅ Check role with `requireAdmin()` for admin-only operations
3. ✅ Use ownership checks for resource access
4. ✅ Set `userId` when creating user-owned resources
5. ✅ Add role verification to all `/admin/*` pages
6. ✅ Verify parent ownership for nested resources

## Common Anti-Patterns to Avoid

- ❌ Using environment variables for configuration logic
- ❌ No ownership check on resource endpoints
- ❌ Trusting client-provided userId (use session instead)
- ❌ Skipping auth on "internal" routes
- ❌ Client-side only authorization
- ❌ Using bash commands for file operations (use dedicated tools)

## Quality Standards

- Run `npm run predeploy` before committing (lint + typecheck + build)
- Clean up temporary files explicitly in multimedia workflows
- Maintain separation between frontend (`src/hooks`) and backend (`src/lib/tasks`) responsibilities
- Follow structured logging with message + metadata object pattern