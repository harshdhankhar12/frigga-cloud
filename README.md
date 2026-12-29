# EnvGuard — Environment Variable & Config Drift Tracker

**EnvGuard** is a full-stack MERN (MongoDB, Express.js, React.js, Node.js) application built with TypeScript, Zod, JWT authentication, and `shadcn/ui`. It helps engineering teams manage environment variables across `development`, `staging`, and `production`, detect configuration drift before deployments fail, mask sensitive secrets, bulk-import/export `.env` files, and maintain an immutable audit trail of every change.

---

## Features & Functionality

* **JWT Authentication & Project Isolation**
  * Account registration and login (`bcryptjs` password hashing + `Bearer` JWT tokens).
  * Strict ownership checks on every project, variable, diff, export, and audit endpoint.
* **Environment Variable Management**
  * Create, search, edit, and delete `UPPER_SNAKE_CASE` variables per environment (`development`, `staging`, `production`).
  * Secret masking (`isSecret`) hides sensitive values (`••••••••`) by default in API list responses and UI tables, with an explicit **Reveal secrets** toggle and clipboard copy.
* **Bulk `.env` Import & Export**
  * Paste raw `.env` content or upload a `.env` file with line-by-line syntax validation, duplicate detection, `export` prefix support, quoted value handling, and automatic secret inference.
  * Export `.env` or stripped `.env.example` templates for Git.
* **Config Drift Detector**
  * Compare any two environments (e.g., `development` → `production`) to classify keys as **Missing in target**, **Different value**, **Extra in target**, or **Synced**.
  * Resolve missing keys directly from the diff table via the **Add to target** sync dialog.
* **Change Audit Log**
  * Every `CREATE`, `UPDATE`, `DELETE`, and `BULK_IMPORT` action is recorded in MongoDB (without exposing raw secret values) and filterable by environment or action.

---

## Technologies Used

* **Frontend (`client/`):** React 19, TypeScript, Vite, Tailwind CSS v4, `shadcn/ui` (Radix UI primitives), React Router, Axios, Zod, `lucide-react`, `sonner`, `Be Vietnam Pro` + `JetBrains Mono` fonts.
* **Backend (`server/`):** Node.js, Express.js, TypeScript, MongoDB, Mongoose, Zod, `jsonwebtoken`, `bcryptjs`, `helmet`, `cors`.
* **Testing:** Vitest, Supertest.

---

## Application Architecture

```text
frigga-cloud-assignment/
├── client/                         # React + TypeScript + shadcn/ui frontend
│   ├── src/
│   │   ├── components/
│   │   │   ├── ui/                 # Customized shadcn/ui primitives
│   │   │   ├── workspace/          # VariablesTab, ImportExportTab, DriftTab, AuditTab
│   │   │   └── ProtectedRoute.tsx
│   │   ├── context/AuthContext.tsx
│   │   ├── lib/                    # Axios client & typed API wrappers
│   │   ├── pages/                  # AuthPage, DashboardPage
│   │   └── types/                  # Shared DTOs
│   └── .env.example
└── server/                         # Express + TypeScript + Mongoose backend
    ├── src/
    │   ├── config/                 # Zod-validated env & MongoDB connection
    │   ├── middleware/             # requireAuth (JWT), validateRequest (Zod), errorHandler
    │   ├── models/                 # User, Project, EnvVariable, AuditLog
    │   ├── modules/
    │   │   ├── auth/               # Register, Login, Me
    │   │   ├── projects/           # Project CRUD + cascading delete
    │   │   └── env/                # Variables CRUD, Bulk Import, Drift, Export, Audit
    │   ├── utils/                  # AppError, envParser
    │   ├── validators/             # Zod request schemas
    │   └── __tests__/              # Vitest + Supertest suites
    └── .env.example
```

### MongoDB Collections & Indexes
* `users`: unique index on `email`.
* `projects`: compound unique index on `(ownerId, slug)`.
* `envvariables`: compound unique index on `(projectId, environment, key)`.
* `auditlogs`: compound index on `(projectId, createdAt: -1)`.

---

## Setup & Installation

### Prerequisites
* Node.js 20+ and npm
* MongoDB (local instance or MongoDB Atlas connection URI)

### 1. Configure Backend (`server/`)
```bash
cd server
npm install
cp .env.example .env
```
Update `server/.env` with your `MONGODB_URI` and a strong `JWT_SECRET`:
```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/envguard
JWT_SECRET=your_random_secret_at_least_32_characters
JWT_EXPIRES_IN=7d
CLIENT_ORIGIN=http://localhost:5173
NODE_ENV=development
```

### 2. Configure Frontend (`client/`)
```bash
cd client
npm install
cp .env.example .env
```

---

## Running the Application

Start the backend and frontend in separate terminals:

```bash
# Terminal 1 — Backend API (http://localhost:5000)
cd server
npm run dev

# Terminal 2 — Frontend App (http://localhost:5173)
cd client
npm run dev
```

### Running Tests & Typechecks
```bash
# Backend unit & API tests + typecheck
cd server
npm test
npm run typecheck
npm run build

# Frontend typecheck & production build
cd client
npm run typecheck
npm run build
```

---

## Known Limitations
* Environment names are currently fixed to `development`, `staging`, and `production` rather than user-defined custom environment names.
* Variable values are stored in MongoDB as strings with API/UI masking (`isSecret`); envelope encryption at rest (e.g., KMS-backed AES-256-GCM) is a natural next step for production hardening.
* Single-owner project access (`ownerId`) is implemented; team role-based sharing (RBAC) is not yet included.

---

## AI Development Experience (Code0 — `frigga.code0`)

During development in VS Code, the **Code0 (`frigga.code0`)** extension was used to assist with architecture review, parsing logic, error handling, and test verification:

1. **Mongoose Schema & Index Review**
   * **How Code0 helped:** Reviewed the `Project`, `EnvVariable`, and `AuditLog` schemas and suggested compound unique indexes (`(ownerId, slug)` and `(projectId, environment, key)`) to enforce data integrity at the database layer.
   * **What I independently verified:** Checked MongoDB duplicate-key (`11000`) error propagation through `errorHandler.ts` so duplicate keys return HTTP `409 Conflict` instead of `500`.
   * **Outcome:** Clean schema definitions with predictable conflict handling.

2. **`.env` Bulk Parser Edge Cases**
   * **How Code0 helped:** Assisted in structuring `parseEnvText` to handle comments, `export ` prefixes, surrounding quotes, and `=` characters inside connection strings.
   * **What I independently verified:** Wrote and ran unit tests in `server/src/__tests__/envParser.test.ts` covering MongoDB SRV URIs, malformed lines, invalid keys, and duplicate keys.
   * **Outcome:** All parser edge cases pass automated Vitest assertions.

3. **Environment Drift Comparison Logic**
   * **How Code0 helped:** Helped design the `computeEnvironmentDrift` comparison loop and summary structure (`missingInTarget`, `differentValue`, `extraInTarget`, `synced`).
   * **What I independently verified:** Verified that secret values remain masked in drift responses while still accurately detecting value differences between environments.
   * **Outcome:** Reliable drift detection powering the `Drift Compare` tab and one-click sync workflow.

4. **Centralized Validation & Error Middleware**
   * **How Code0 helped:** Helped unify `ZodError`, `AppError`, and Mongoose validation/cast errors into a single `errorHandler` middleware and typed Axios error extractor on the client.
   * **What I independently verified:** Ran Supertest integration checks in `server/src/__tests__/app.test.ts` verifying `400`, `401`, and `404` JSON payloads.
   * **Outcome:** Consistent API error responses across every endpoint and form.

---

## Screenshots (Code0 / CodeZero Development & Verification)

### 1. Mongoose Schema & Duplicate-Key (`11000`) Review
![Code0 Schema Index Review](client/public/screenshots/01-code0-schema-index-review.png)

### 2. `.env` Parser Edge-Case Verification (`parseEnvText`)
![Code0 Env Parser Check](client/public/screenshots/02-code0-env-parser-check.png)
![Code0 Env Parser Conclusion](client/public/screenshots/03-code0-env-parser-conclusion.png)

### 3. Config Drift & Secret Masking Review (`computeEnvironmentDrift`)
![Code0 Drift Masking Review](client/public/screenshots/04-code0-drift-masking-review.png)

### 4. Vitest + Supertest API Test Suite Review (`app.test.ts`)
![Code0 API Tests Review](client/public/screenshots/05-code0-api-tests-review.png)
![Code0 API Tests Summary](client/public/screenshots/06-code0-api-tests-summary.png)
