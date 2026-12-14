# QalamPlay — Setup & Deployment Guide

QalamPlay (قلم بلاي) is a multilingual (English LTR & Arabic RTL) interactive learning platform built with React, Vite, TypeScript, Tailwind CSS, Express, Firebase Firestore/Auth, and Gemini AI.

## Environment Variables

Configure these variables in your runtime secrets or environment (never commit secrets to source control):

- `GEMINI_API_KEY`: Server-side Gemini API key used exclusively by `POST /api/v1/ai/generate` via `@google/genai`.
- `APP_URL`: Public URL where the service is hosted.
- `SESSION_SECRET`: Optional HMAC signing secret for local session cookies (auto-generated securely per process if omitted in dev).
- `STRIPE_SECRET_KEY`: Optional live billing secret key. Without it, the billing endpoint honestly reports unconfigured status rather than simulating charges.
- `PORT`: Defaults to `3000`.

## Local Development

```bash
npm install
npm run dev
```

The Express server starts on `http://0.0.0.0:3000`, mounting Vite in middleware mode alongside `/api/v1/*` routes.

## Verification Commands

- Typecheck / lint: `npm run lint`
- Unit & validation tests: `npm test` (runs `tsx --test tests/*.test.ts`)
- Production build: `npm run build`
- Production run: `npm start`

## Architecture Overview

- `shared/`: Domain types (`types.ts`), 31-template registry (`templates.ts`), content compatibility & transformer (`transformer.ts`), pure deterministic game/analytics algorithms (`gameLogic.ts`), EN/AR i18n dictionary (`i18n.ts`), and Zod schemas (`validation.ts`).
- `server/` & `server.ts`: Express modular monolith REST API under `/api/v1/*`, password hashing (`scryptSync`) + HMAC session cookies + Firebase Admin token verification (`auth.ts`), disk asset storage (`assets.ts`), server-side Gemini generator (`ai.ts`), and billing abstraction (`billing.ts`).
- `src/`: React 19 SPA with 31 interactive game engines (`src/components/Games/`), Activity Studio, Public/Private Library, Classrooms & Assignments, Analytics with CSV export, Printable Worksheets, AI Assistant, PWA Service Worker (`vite-plugin-pwa`), and IndexedDB offline sync (`src/lib/offlineDb.ts`).
