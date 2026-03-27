# Snow Stage Companion

Snow Stage Companion is a mobile-first web app for a Chinese-speaking child to chat, sing, and play with a warm AI stage companion.

Milestone 1 includes:

- turn-based voice-first chat
- parent-provided sing-along mode
- calm mode
- session-end parent trust summary
- minimal ritual memory
- simple parent auth, journal, and memory controls

## Stack

- Next.js 16
- React 19
- Prisma 7 with SQLite
- OpenAI-compatible chat, transcription, and TTS through env configuration
- Vitest and Playwright

## Environment

Copy `.env.example` to `.env` and set the values you want to use.

Important:

- Rotate any previously pasted `OPENAI_API_KEY` before real use.
- `OPENAI_BASE_URL` is optional and supports a proxy or gateway.
- Raw audio is not persisted by default.

## Getting Started

Install dependencies:

```bash
pnpm install
```

Set up the local database:

```bash
pnpm db:migrate
```

Run the app:

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

## Useful Scripts

```bash
pnpm lint
pnpm test
pnpm test:e2e
pnpm build
pnpm db:create
pnpm db:migrate
pnpm db:push
```

`pnpm db:create` exists because Prisma 7 currently fails the very first SQLite migration if the database file does not already exist.

## Product Notes

- The child-facing stage stays separate from the parent journal and settings surfaces.
- `v1` uses parent-provided or local sing-along content instead of bundling copyrighted songs.
- The browser UI supports text entry, phone keyboard dictation, and web recording. The server owns orchestration and safety policy.
- Full real-time streaming voice is intentionally deferred to a later milestone.

## Verification

The repo currently passes:

- `pnpm lint`
- `pnpm test`
- `pnpm build`
- `pnpm test:e2e`

## Planning Artifacts

- Design doc: `/Users/chenzhu/.gstack/projects/play-with-gstack/chenzhu-master-design-20260326-160550.md`
- CEO plan: `/Users/chenzhu/.gstack/projects/play-with-gstack/ceo-plans/2026-03-26-sing-along-companion-engine.md`
- Eng review test plan: `/Users/chenzhu/.gstack/projects/play-with-gstack/chenzhu-master-eng-review-test-plan-20260326-171639.md`
