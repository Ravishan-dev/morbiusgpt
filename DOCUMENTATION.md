# `day-3-rag-ui` — Project Documentation & Line-by-Line Code Walkthrough

## 1. Project Overview

**`day-3-rag-ui`** is a **Next.js (App Router)** project implementing a **Retrieval-Augmented Generation (RAG)** backend API endpoint using **OpenRouter** (via the `openai` SDK), **Zod** for structured LLM outputs, and **Tailwind CSS v4** for styling.

Currently, the backend RAG API (`app/api/rag/route.ts`) is implemented, while the frontend UI (`app/page.tsx`) is empty.

### Tech Stack

| Layer | Technology | Version |
| :--- | :--- | :--- |
| Framework | Next.js (App Router, Turbopack) | `16.5.1` |
| UI Library | React / React DOM | `19.3.1` |
| Styling | Tailwind CSS + `@tailwindcss/turbopack` | `4.3.3` |
| Language | TypeScript | `^5` |
| LLM & Embeddings SDK | `openai` (pointed at OpenRouter) | `^7.71.0` |
| Schema Validation | `zod` | `^4.6.7` |
| Linting | ESLint + `eslint-config-next` | `^10` / `16.5.1` |

### Project Structure

```text
day-3-rag-ui/
├── app/
│   ├── api/rag/route.ts   # POST /api/rag endpoint (embeddings, ranking, structured LLM answer)
│   ├── globals.css        # Global Tailwind v4 & theme CSS variables
│   ├── layout.tsx         # Root HTML/Body layout & Geist Google Fonts
│   ├── page.tsx           # Home page UI (currently empty)
│   └── favicon.ico        # Site icon
├── public/                # Static SVG assets (file, globe, next, vercel, window)
├── .env                   # Environment variables (expects OPENROUTER_API_KEY)
├── next.config.ts         # Next.js configuration
├── tsconfig.json          # TypeScript compiler configuration
├── eslint.config.mjs      # ESLint flat config
├── package.json           # Dependencies and npm scripts
└── README.md              # Default create-next-app README
```

### Scripts (`package.json`)

- `npm run dev` — Starts the Next.js development server (`next dev`).
- `npm run build` — Creates a production build (`next build`).
- `npm run start` — Starts the production server (`next start`).
- `npm run lint` — Runs ESLint (`eslint`).

### Environment Variables

- `OPENROUTER_API_KEY` — Required by the `OpenAI` client in `app/api/rag/route.ts` to authenticate against `https://openrouter.ai/api/v1`.

---

## 2. How the RAG Pipeline Works (`POST /api/rag`)

1. **Request Input:** Accepts JSON `{ question: string, notes: { id: string; text: string }[] }`.
2. **Validation:** Returns HTTP `400` if `question` is falsy or `notes` is empty/missing.
3. **Embedding:** Calls `openai/text-embedding-3-small` via OpenRouter to convert all `notes` and the `question` into numerical vectors.
4. **Mean-Centering:** Computes the mean vector across all note embeddings and subtracts it from both note vectors and the query vector (intended to reduce embedding anisotropy / "cone collapse").
5. **Similarity Ranking:** Scores each note against the query using `cosignSimilarity` and sorts descending.
6. **Context Selection:** Picks the top 2 ranked notes and formats them as `<note id="...">...</note>` blocks.
7. **Structured Generation:** Calls `nvidia/nemotron-3.5-lightning:free` with `zodResponseFormat(RagAnswerSchema, "rag_answers")` so the model returns `{ answer, noteIds, hasEnoughContext }`.
8. **Response:** Returns `{ result, rankings }` as JSON (or `{ error }` with HTTP `500` on failure).

---

## 3. Line-by-Line Code Explanation

### A. `app/api/rag/route.ts`

- **Lines 1–5 (Imports):**
  - Line 1: `import { error, log } from "console";` — Imports `error` and `log` from Node's `console` module (currently unused; only referenced by commented-out code on line 38).
  - Line 2: `import { NextResponse } from "next/server";` — Next.js helper for returning HTTP JSON responses from Route Handlers.
  - Line 3: `import OpenAI from "openai";` — Official OpenAI SDK, compatible with OpenRouter's API.
  - Line 4: `import { zodResponseFormat } from "openai/helpers/zod.mjs";` — Converts a Zod schema into OpenAI's structured-output `response_format` object.
  - Line 5: `import { z } from "zod";` — Schema definition and validation library.
- **Lines 7–10:** Initializes the `OpenAI` client pointing `baseURL` to `"https://openrouter.ai/api/v1"` and authenticating with `process.env.OPENROUTER_API_KEY`.
- **Line 12:** `console.log(process.env.OPENROUTER_API_KEY);` — Logs the API key to the server console at module load time. *(Security note: remove this so secrets are not printed to logs.)*
- **Lines 14–22:** Defines `RagAnswerSchema`, the structured JSON output shape expected from the LLM:
  - `answer` (`string`): Direct answer using only the provided context notes.
  - `noteIds` (`string[]`): IDs of notes used (e.g., `["note1"]`).
  - `hasEnoughContext` (`boolean`): `false` if the context does not answer the question.
- **Lines 24–31 (`getEmbedings`):**
  - Lines 25–28: Calls `client.embeddings.create` with model `"openai/text-embedding-3-small"` and `input: texts`.
  - Line 30: Maps `response.data` to extract each item's `embedding` vector (`number[]`), returning a 2D array of embeddings.
- **Lines 33–38:** Commented-out `testRun` helper used during development to test `getEmbedings`.
- **Lines 40–42 (`subtractMean`):** Element-wise subtraction `vec[i] - mean[i]` to center a vector around the mean.
- **Lines 44–56 (`cosignSimilarity`):** Intended to compute cosine similarity $\frac{A \cdot B}{\|A\|\|B\|}$:
  - Lines 45–47: Initializes `dotProduct`, `normA`, and `normB` to `0`.
  - Lines 49–53: Loops through vector dimensions:
    - Line 50: Accumulates `dotProduct += vecA[i] * vecB[i]`.
    - **Lines 51–52 (Bug):** Uses `=` instead of `+=` (`normA = vecA[i] * vecA[i]`), overwriting the value on every iteration instead of summing squares.
  - **Line 55 (Bug):** Returns `(dotProduct / Math.sqrt(normA)) * Math.sqrt(normB)` instead of `dotProduct / (Math.sqrt(normA) * Math.sqrt(normB))`, multiplying by `sqrt(normB)` rather than dividing by it.
- **Lines 58–132 (`POST` handler):**
  - Line 59: Opens a `try` block to catch runtime and API errors.
  - Lines 60–63: Parses the JSON body into `{ question, notes }`.
  - Lines 65–71: Validates that `question` is present and `notes` is non-empty; otherwise returns `400 Bad Request` with `{ error: "Questions and notes are required " }`.
  - Lines 74–75: Generates embeddings for all `notes.map((n) => n.text)` (`rawNoteVectors`) and for `[question]` (`rawQueryVectors`, destructuring the first element).
  - Lines 78–84: Computes `dims` (vector length) and `meanVector` by averaging each dimension `i` across all `rawNoteVectors`.
  - Lines 86–89: Subtracts `meanVector` from every note vector (`centeredNotes`) and from the query vector (`centeredQuery`).
  - Lines 93–98: Maps each note to `{ ...note, score: cosignSimilarity(...) }` and sorts descending (`b.score - a.score`).
  - Line 100: Slices the top 2 notes (`topCtx`).
  - Lines 102–104: Formats `topCtx` into XML-like `<note id="...">text</note>` strings joined by newlines (`contextBlock`).
  - Lines 107–120: Calls `client.chat.completions.parse`:
    - Line 108: Uses model `"nvidia/nemotron-3.5-lightning:free"`.
    - Lines 110–118: Sends a `system` prompt instructing the model to answer using only `<context>` and set `hasEnoughContext` to `false` if missing (lines 114–115 currently nest `<context>` twice), followed by the `user` message containing `question`.
    - Line 119: Enforces structured JSON output matching `RagAnswerSchema` under the name `"rag_answers"`.
  - Lines 122–125: Returns HTTP `200` JSON with `{ result: completion.choices[0].message.parsed, rankings: rankedNotes }`.
  - Lines 126–131: Catches errors, extracts `err.message` if `err instanceof Error` (else `"Failed to run Rag assistent"`), and returns HTTP `500` JSON `{ error: message }`.

---

### B. `app/layout.tsx`

- **Line 1:** Imports the `Metadata` type from `"next"`.
- **Line 2:** Imports `Geist` and `Geist_Mono` Google Fonts via `next/font/google`.
- **Line 3:** Imports global styles from `./globals.css`.
- **Lines 5–13:** Configures `geistSans` (CSS variable `--font-geist-sans`) and `geistMono` (CSS variable `--font-geist-mono`) with `"latin"` subsets.
- **Lines 15–18:** Exports default page `metadata` (`title: "Create Next App"`, `description: "Generated by create next app"`).
- **Lines 20–29:** `RootLayout` component typed with `LayoutProps<"/">`:
  - Lines 22–25: Renders `<html lang="en">` with the font CSS variables, `h-full`, and `antialiased`.
  - Line 26: Renders `<body className="min-h-full flex flex-col">{children}</body>` to wrap all pages.

---

### C. `app/globals.css`

- **Line 1:** `@import "tailwindcss";` — Loads Tailwind CSS v4.
- **Lines 3–6:** Defines light-mode root CSS variables (`--background: #ffffff`, `--foreground: #171717`).
- **Lines 8–13:** `@theme inline` maps `--color-background`, `--color-foreground`, `--font-sans`, and `--font-mono` into Tailwind's theme tokens.
- **Lines 15–20:** `@media (prefers-color-scheme: dark)` overrides `--background` (`#0a0a0a`) and `--foreground` (`#ededed`) in dark mode.
- **Lines 22–26:** Applies background, foreground color, and fallback font family to `body`.

---

### D. `app/page.tsx`

- **Line 1:** Currently empty (no default export component yet). Visiting `/` will fail to render a page until a React component is exported here.

---

### E. Configuration Files

- **`next.config.ts`:**
  - Lines 5–7: Enables `experimental.agentFeedback: true`.
  - Lines 8–9: Enables `cacheComponents: true` and `partialPrefetching: true`.
  - Lines 10–17: Configures `turbopack.rules` to process `*.css` files with `@tailwindcss/turbopack`.
- **`tsconfig.json`:**
  - Targets `ES2017`, enables `strict: true`, `noEmit: true`, `jsx: "react-jsx"`, Next.js TypeScript plugin, and maps `@/*` to `./*`.
- **`eslint.config.mjs`:**
  - Uses ESLint flat config combining `eslint-config-next/core-web-vitals` and `eslint-config-next/typescript`, ignoring `.next/**`, `out/**`, `build/**`, and `next-env.d.ts`.
