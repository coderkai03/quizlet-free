## Quizlet-Free Study App

Quizlet-like read-only study app with:

- Next.js App Router + TypeScript + TailwindCSS
- Clerk authentication
- Supabase Postgres (no Prisma)
- Selenium-based importer service that fetches Quizlet URLs and returns HTML
- Flashcards, Learn mode (adaptive), and Practice Test (multiple choice)

All writes go through Next.js route handlers; Supabase is accessed with the service-role key on the server only.

---

## Project structure

- `app/`
  - `page.tsx`: Home (landing + bookmarked sets)
  - `import/page.tsx`: Import Quizlet set by URL (flashcards + optional test URL)
  - `sets/[setId]/page.tsx`: Set overview (start Flashcards / Learn / Test)
  - `sets/[setId]/flashcards/page.tsx`: Flip-card study mode
  - `sets/[setId]/learn/page.tsx`: Learn mode with confidence heuristic
  - `sets/[setId]/test/page.tsx`: Practice Test mode (multiple choice)
  - `api/import/route.ts`: Import endpoint (calls Selenium importer service)
  - `api/bookmarks/toggle/route.ts`: Bookmark/unbookmark a set
  - `api/sets/bookmarked/route.ts`: List user’s bookmarked sets
  - `api/sets/[setId]/route.ts`: Set + cards summary
  - `api/sets/[setId]/progress/route.ts`: Per-user per-card progress for a set
  - `api/progress/update/route.ts`: Atomic progress update per card
- `components/`
  - `ImportForm.tsx`, `BookmarksList.tsx`
  - `FlashcardViewer.tsx` – flip cards with keyboard shortcuts
  - `LearnSession.tsx` – learn engine UI
  - `TestSession.tsx` – practice test UI
- `lib/`
  - `supabaseServer.ts` – server-side Supabase client (service-role)
  - `auth.ts` – Clerk helpers for retrieving `userId`
  - `quizletParsers.ts` – HTML parsers for Quizlet flashcards + tests
  - `learnEngine.ts` – confidence updates + batch selection
  - `sanitize.ts` – conservative HTML sanitizer
  - `utils.ts` – small helpers
- `supabase/schema.sql` – full DB schema and RLS policies
- `importer-service/` – Selenium-based importer service (Node + Express)

---

## Environment variables

Copy `.env.example` to `.env.local` and fill in real values:

```bash
cp .env.example .env.local
```

Required:

- **Clerk**
  - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
  - `CLERK_SECRET_KEY`
- **Supabase**
  - `SUPABASE_URL`
  - `SUPABASE_SERVICE_ROLE_KEY`
  - `SUPABASE_ANON_KEY` (optional; not required if all access is via server routes)
- **Importer service**
  - `IMPORTER_SERVICE_URL` – base URL for the Selenium importer (e.g. `http://localhost:3001` or your hosted URL)

> Note: Next.js **build** and runtime require a valid Clerk publishable key. If you use a dummy key the build will fail with a Clerk error. Use real keys from the Clerk Dashboard.

---

## Supabase setup

1. Create a new Supabase project.
2. In the project SQL editor, run the contents of:

   - `supabase/schema.sql`

   This creates:

   - `sets` – imported sets (`test_distractor_map` stores parsed test-page distractors)
   - `cards` – cards for each set
   - `bookmarks` – per-user set bookmarks
   - `card_progress` – per-user per-card learn-mode progress

3. From **Project Settings → API**, copy:

   - Project URL → `SUPABASE_URL`
   - Service role key → `SUPABASE_SERVICE_ROLE_KEY`
   - (Optional) anon key → `SUPABASE_ANON_KEY`

4. Paste these into `.env.local` in the Next.js app.

RLS notes:

- RLS is enabled on all tables.
- Policies are written assuming:
  - The app uses the **service role key** from server route handlers (bypasses RLS).
  - Application-level authorization is enforced via Clerk `userId` in the API routes.

---

## Clerk setup

1. Create a Clerk application.
2. In the Clerk Dashboard, go to **API Keys** and copy:

   - Publishable key → `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
   - Secret key → `CLERK_SECRET_KEY`

3. Add allowed redirect URLs in Clerk (e.g. `http://localhost:3000`, your Vercel domain).
4. Ensure these env vars are present both locally and on Vercel.

The app wraps `app/layout.tsx` with `ClerkProvider` and uses `middleware.ts` to protect non-public routes. All write operations and any per-user data (bookmarks, progress) require an authenticated Clerk user.

---

## Selenium importer service

The importer **cannot** run on Vercel (serverless) because it uses Selenium and a real browser. Instead, it is a separate Node service in `importer-service/`.

### Running locally

Requirements:

- Node.js 18+
- Chrome/Chromium
- ChromeDriver installed and on `PATH` (or use a Docker image that bundles both)

Run:

```bash
cd importer-service
npm install
npm start
```

By default it listens on `http://localhost:3001`:

- `POST /fetch`
  - Body: `{ "flashcardsUrl": "https://...", "testUrl": "https://.../test" }`
  - Returns: `{ "flashcardsHtml": "...", "testHtml": "..." }`
- `GET /health` → `ok`

In the Next.js app, set:

```bash
IMPORTER_SERVICE_URL=http://localhost:3001
```

### Deploying the importer service

You can deploy this on any long-running host:

- Railway, Render, Fly.io, a VM, or a Docker-based service
- Ensure Chrome + ChromeDriver are available (or use a Selenium-ready base image)
- Expose the service over HTTPS and point `IMPORTER_SERVICE_URL` at it from Vercel

Security recommendations:

- Restrict incoming IPs (only Vercel/your infra) or add simple shared-secret auth at the importer service level if desired.

---

## Running the Next.js app locally

Install dependencies:

```bash
npm install
```

Ensure `.env.local` is configured (Clerk, Supabase, importer URL), then start dev:

```bash
npm run dev
```

Open `http://localhost:3000`.

Key flows:

- `/` (signed out): Landing page + sign-in/sign-up buttons.
- `/` (signed in): Bookmarked sets list + **Import** button.
- `/import`: Paste Quizlet flashcards URL and optional test URL; importer fetches via Selenium, parses, and saves to Supabase.
- `/sets/[setId]`: Overview, bookmark toggle, entry points to study modes.
- `/sets/[setId]/flashcards`: Flip cards, keyboard shortcuts: space (flip), left/right arrows (prev/next).
- `/sets/[setId]/learn`: Learn mode with adaptive confidence:
  - Confidence in [0, 1], init 0.2
  - Correct: `c += (1 - c) * 0.25`
  - Wrong: `c *= 0.5`
  - Batch size: `clamp(round(totalCards * 0.15), 6, 20)`
  - 70% lowest-confidence, 30% random from remaining
  - Session ends when user stops or all cards reach confidence ≥ 0.85
- `/sets/[setId]/test`: Multiple-choice practice test:
  - Default up to 50 questions (or all cards if fewer than 50)
  - Prompt = term, choices = 1 correct definition + 3 distractors
  - Distractors from stored `test_distractor_map` when available, else from other cards in the set
  - End-of-test score + wrong-answer review
  - Option to apply results back into `card_progress` using the same confidence update formulas.

---

## Deploying on Vercel

1. Push this repo to GitHub/GitLab.
2. In Vercel, create a new project from this repo.
3. Configure environment variables in Vercel:

   - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
   - `CLERK_SECRET_KEY`
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - (optional) `SUPABASE_ANON_KEY`
   - `IMPORTER_SERVICE_URL` – URL of your deployed Selenium importer service

4. Deploy.

Because the app only uses server-side Supabase access and a separate importer service, it is fully Vercel-friendly. All headless browser work happens off-Vercel in the importer service.

---

## Notes and non-goals

- No UI to create/edit sets or cards manually; all content comes from imported Quizlet URLs.
- No AI or LLM features in the app itself.
- No nested folders for sets; bookmarks are a flat list per user.
- Raw HTML from Quizlet is **not** stored; it is parsed once into structured fields. Rendered HTML is sanitized through a conservative allowlist before display.

