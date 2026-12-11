# PeerApirEval – Peer Evaluation for IT Capstone Teams

PeerApirEval is a role-based web application built for **Sorsogon State University (CICT, Bulan Campus)** IT Capstone teams to conduct private, structured peer evaluations across **Midterm** and **Final** evaluation periods.

Students rate their teammates on six rubric criteria (**Contribution, Quality of Work, Communication, Teamwork, Reliability, and Initiative**) alongside constructive written feedback. Evaluations are strictly private by design: students can only read and edit evaluations they authored, never evaluations written about them. Only the owning capstone adviser can view team analytics, individual evaluations, and system audit logs.

---

## Key Features

### For Students
- **Private Teammate Evaluations:** Rate teammates on a 1–5 scale with required strengths and areas-to-improve feedback.
- **Submission Progress & Live Deadline Countdown:** Track completed vs. remaining teammate evaluations per period (`Midterm` / `Final`) with a real-time visual countdown timer and urgency indicators (`Due soon`, `Due < 24h`, `Past due`, `All submitted`).
- **Account & Team Management:** Join a team with an adviser-issued team code, update display name, project role, and profile photo (synced across Firebase Auth and Firestore).
- **Strong Account Security:** Registration enforces an 8+ character password with uppercase, lowercase, number, and symbol checks plus a live password strength meter, alongside Google Sign-In onboarding.

### For Capstone Advisers
- **Evaluation Results & Analytics Dashboard:**
  - Filter teams by name, project title, or code, and filter students inside each team.
  - **Team Ratings & Distribution Chart** (Recharts `BarChart`) comparing average team scores and performance tiers.
  - **Temporal Trend Chart** (Recharts `LineChart`) tracking team and class average trajectories across `Midterm` and `Final` periods.
  - **Attention Indicators:** Automatically flags students whose aggregate peer score falls below `2.0`.
  - **Live Sync & Reporting:** Real-time Firestore listeners, manual server refresh + 30-second auto-polling, print-friendly reports (`window.print()` + `.print-only` headers), CSV export, and formatted **PDF summary export** via `jsPDF` (`jspdf-autotable`).
- **Period Deadline Controls:** Set, update, or clear `Midterm` and `Final` submission deadlines per team or batch-apply across all teams.
- **Team & Roster Governance:** Create/edit/delete teams, copy join codes, remove members, and approve or revoke faculty adviser email invites.
- **Immutable Audit Log (`/adviser/audit-log`):** Chronological, filterable, printable, and CSV-exportable history of evaluation submissions, edits, removals, team/member changes, and access updates.

---

## Tech Stack

- **Interface:** HTML5, CSS3, TypeScript (TSX), JavaScript ES6+, React 19, Vite 8, React Router v7, Tailwind CSS v4, Lucide React
- **Charts & Exports:** Recharts (`BarChart`, `LineChart`), `jspdf` & `jspdf-autotable`
- **Backend & Security:** Firebase Authentication (Google & Email/Password), Cloud Firestore with hardened Security Rules (`firestore.rules`)
- **Testing & Quality:** TypeScript type-check (`npm run typecheck`), Vitest (41 unit tests), ESLint for the Security Rules (`@firebase/eslint-plugin-security-rules`)
- **Hosting & Version Control:** Vercel + GitHub (CI in `.github/workflows/ci.yml`)
- **No custom backend:** the React app talks directly to Firebase (Backend-as-a-Service). Authorization is enforced by `firestore.rules`.

---

## Project Structure

```text
.
├── eslint.config.ts                 # ESLint config for src/ and firestore.rules
├── tsconfig.json                    # TypeScript configuration
├── firebase-blueprint.json          # Firestore entity & collection schema blueprint
├── firebase.json                    # Firebase CLI config (rules & indexes)
├── firestore.indexes.json           # Firestore index definitions
├── firestore.rules                  # Hardened Firestore Security Rules
├── index.html                       # HTML5 entry point
├── package.json                     # Dependencies, overrides, and npm scripts
├── public/                          # Static assets (campus & logo imagery)
├── scripts/seed.mjs                 # Optional local Admin SDK demo data seeder
├── security_spec.md                 # Security invariants & adversarial payload spec
├── tests/firestore.rules.test.ts    # Firestore emulator security rules test suite
├── vercel.json                      # SPA rewrite rules for production hosting
└── src/
    ├── App.tsx                      # Routes and role-based route guards
    ├── main.tsx                     # React root mount
    ├── index.css                    # Design tokens, responsive grids, countdown & print CSS
    ├── components/                  # Reusable UI, charts, countdown, modals, and form controls
    │   ├── DeadlineCountdown.tsx    # Live 1-second evaluation deadline countdown timer
    │   ├── ProfileAccountModal.tsx  # Account display name & avatar editor modal
    │   ├── ResultsTable.tsx         # Dynamic peer average table & low-score highlights
    │   ├── TeamRatingsChart.tsx     # Recharts BarChart (team scores & distribution bands)
    │   └── TeamTrendLineChart.tsx   # Recharts LineChart (Midterm -> Final trends)
    ├── context/AuthContext.tsx      # Real-time Firebase Auth & Firestore profile context
    ├── hooks/                       # useAsync.ts, useRealtime.ts
    ├── lib/                         # Pure domain logic, stats, PDF export, validation & unit tests
    │   ├── __tests__/               # Vitest unit tests (auditLog, avatarImage, deadline, pdfExport, stats, validation)
    │   ├── auditLog.ts              # Audit trail merging, filtering, and CSV export helpers
    │   ├── avatarImage.ts           # Client-side square avatar compression & validation
    │   ├── deadline.ts              # Period deadline calculations & urgency tiers
    │   ├── firebase.ts              # Firebase App, Auth, Firestore & error wrapper setup
    │   ├── pdfExport.ts             # jsPDF team summary document generator
    │   ├── peer.ts                  # Terms, rubric criteria, scale, and project roles
    │   ├── stats.ts                 # Peer averages, completion, class ratings & trend series
    │   └── validation.ts            # Form validation & password strength scoring
    ├── pages/                       # Route views (Landing, Login, Register, Dashboard, Evaluate, MyEvaluations, Team, AdviserResults, AdviserTeams, TeamForm, AuditLog, Guide, Setup, NotFound)
    └── services/                    # Firestore & Auth service modules
        ├── auditLogService.ts       # Append-only auditLogs writes & adviser subscriptions
        ├── authService.ts           # Auth flows & onboarding
        ├── evaluationService.ts     # Private evaluation CRUD & team-scoped adviser queries
        ├── teamService.ts           # Team CRUD, batch deadline updates & cascade deletes
        └── userService.ts           # User profiles, team rosters & adviser invites
```

---

## Firestore Data Model

| Collection / Document | Key Fields | Access & Invariants |
|---|---|---|
| `users/{uid}` | `name`, `email`, `role` (`student` \| `adviser`), `studentId`, `teamId`, `projectRole`, `photoUrl`, `createdAt` | Self-read/update on safe fields; teammates & owning adviser can read; role escalation blocked |
| `teams/{CODE}` | `name`, `project`, `code`, `adviserId`, `midtermDeadline`, `finalDeadline`, `createdAt` | Signed-in lookup by exact code; create/update/delete restricted to owning adviser |
| `evaluations/{evaluatorId}_{evaluateeId}_{term}` | `teamId`, `term` (`Midterm` \| `Final`), `evaluatorId`, `evaluateeId`, `ratings`, `strengths`, `improvements`, `createdAt`, `updatedAt` | Strictly private: readable only by author (`evaluatorId`) or team adviser (`isAdviserOf(teamId)`) |
| `adviserInvites/{email}` | `email`, `addedBy`, `createdAt` | Readable/manageable only by existing advisers or verified bootstrap admin |
| `auditLogs/{logId}` | `action`, `category`, `actorId`, `actorName`, `actorRole`, `adviserId`, `teamId`, `term`, `targetId`, `targetLabel`, `details`, `createdAt` | Append-only (`update`/`delete` forbidden); readable only by owning `adviserId` |

---

## Local Setup & Commands

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure environment (required):**
   Copy `.env.example` to `.env` and fill in the values from Firebase Console → Project settings → Your apps → Web app. Each line is `NAME=value` only (no quotes, no repeated names):
   ```bash
   cp .env.example .env        # Windows PowerShell: copy .env.example .env
   ```
   The app reads **only** these `VITE_FIREBASE_*` variables. `VITE_FIREBASE_PROJECT_ID` is the short project id (for example `peerapireval`), not the long app id. Leave `VITE_FIREBASE_DATABASE_ID` out unless your Firestore database is not named `(default)`. Restart `npm run dev` after every change to `.env`.
3. **Enable Firebase Auth providers:**
   In Firebase Console → **Authentication → Sign-in method**, enable **Email/Password** and **Google**.
4. **Deploy Firestore Security Rules:**
   ```bash
   firebase deploy --only firestore:rules
   ```
5. **Run the development server (port 3000):**
   ```bash
   npm run dev
   ```
6. **Verify tests, security rules, linting, and production build:**
   ```bash
   npm test            # Run Vitest unit tests under src/
   npm run typecheck   # TypeScript check (must show no errors)
   npm run lint:rules  # Lint Firestore Security Rules
   npm run test:rules  # Rules tests in the emulator (needs Java 11+; first run: npm i -D @firebase/rules-unit-testing --legacy-peer-deps)
   npm run build       # Build production bundle into dist/
   ```

---

## Security & Deployment Notes

- Never commit `.env`, `.env.local`, or `serviceAccountKey.json`.
- For static hosting (e.g., Vercel with `vercel.json`), configure `VITE_FIREBASE_*` environment variables and add your deployed domain under **Firebase Console → Authentication → Settings → Authorized domains**.
- Always review and test `firestore.rules` before sharing the application broadly.

---

## Frontend Course Checklist (Final)

| Requirement | Where |
|---|---|
| React + TypeScript (TSX) + Vite | `src/**/*.tsx`, `tsconfig.json`, `vite.config.ts` |
| At least 6 reusable components | `src/components/` (29 components) |
| At least 5 routes | `src/App.tsx` (landing, login, register, dashboard, evaluate, my-evaluations, team, profile, guide, adviser pages, audit log, 404) |
| `useState` / `useEffect`, context, custom hooks | `AuthContext.tsx`, `hooks/useAsync.ts`, `hooks/useRealtime.ts` |
| Forms and validation | `src/lib/validation.ts` (+ unit tests) |
| Firebase Auth + Cloud Firestore CRUD through the UI | `src/services/*.ts` |
| Firestore Security Rules | `firestore.rules`, `tests/firestore.rules.test.ts` |
| Responsive design | Tailwind + `src/index.css` media queries |
| GitHub + Vercel | `.github/workflows/ci.yml`, `vercel.json` |
