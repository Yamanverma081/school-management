# Technology Stack

This document defines the technology decisions for the Multi-Tenant School Management System. Every implementation task inherits these choices. The architecture in `design.md` is the source of truth for *structure*; this file binds that structure to concrete technologies.

## One-line summary

PostgreSQL (with row-level security) + NestJS/TypeScript backend + React web + React Native mobile + Razorpay payment adapter, with fast-check for property-based testing.

## Backend

- **Language/runtime:** TypeScript on Node.js (LTS).
- **Framework:** NestJS.
  - Each of the 19 domain services maps to a NestJS **module** with a well-defined provider interface.
  - The cross-cutting enforcement pipeline (Identity → Authorization → Isolation_Guard → Audit) is implemented as NestJS **guards** and **interceptors** applied globally, so every channel (web, mobile, sync, gateway callback) inherits it. Domain code never re-implements isolation, authorization, or audit.
- **Architecture style:** Modular monolith first. The module boundaries are drawn so a module can later be extracted into its own service without rewrites. Do not split into separate services prematurely.

## Database

- **Engine:** PostgreSQL.
- **Tenant isolation (defense in depth):**
  - Every tenant-scoped table has a `tenant_id` column; campus-scoped tables also have `campus_id`.
  - **Row-level security (RLS)** policies are keyed on a session GUC `app.tenant_id`. The database rejects cross-tenant rows even if an application-layer filter is missing.
  - The application-layer `Isolation_Guard` sets `app.tenant_id` from the authenticated session (never from client input) and forces the tenant filter on every query.
- **Migrations:** versioned, checked into the repo; one migration set per data-model group in the design.
- **Money:** stored as **integer minor units** in the tenant's configured currency. No floating-point for financial values anywhere.
- **Identifiers:** Platform-unique UUIDs.

## Authentication & security

- **Password hashing:** Argon2id.
- **MFA:** TOTP-based; required for Administrator and Group_Administrator roles.
- **Sessions:** token-based, bound to a tenant, with 30-minute idle expiry and failed-login lockout (5 failures / 15 min).
- **Recovery:** single-use, time-limited (≤30 min) tokens; non-disclosing responses for unknown emails.
- **Transport/rest:** TLS in transit; encryption at rest enabled.
- **Audit:** append-only, tenant-scoped audit log written in the **same transaction** as the triggering operation (audit failure rolls back the operation).

## Frontend (web)

- **Framework:** React + TypeScript.
- **Server state:** TanStack Query.
- **Components:** an accessibility-first component library (e.g., Radix/shadcn or MUI) to meet WCAG 2.1 AA (Req 43).

## Mobile (offline-first)

- **Framework:** React Native + TypeScript (shares language and types with web/backend).
- **Local store:** SQLite-based offline store (e.g., WatermelonDB or SQLite) holding `Offline_Record`s with capture timestamps.
- **Sync:** batched sync that prioritizes `Essential_Data` in low-bandwidth mode and re-enters the server through the same Isolation/Authorization/Audit pipeline as online traffic. Conflict resolution is last-writer-wins **biased to the server** (offline record applies only if the server record was not modified after the offline capture timestamp).

## Payments

- **Gateway:** Razorpay (UPI / card / netbanking) as the first implementation.
- **Adapter:** a gateway-agnostic adapter exposing a uniform interface, correlated by `Gateway_Transaction_Reference`, so PayU/Cashfree/others can be added later.
- **Callbacks:** idempotent per gateway reference; cross-tenant and unknown-transaction callbacks are rejected.

## Async / eventing

- **Start simple:** PostgreSQL-backed job/queue (e.g., BullMQ on Redis, or Postgres `LISTEN/NOTIFY`) for notifications, at-risk recomputation, fee reminders, and audit fan-out.
- Do not adopt Kafka or heavy streaming infrastructure until scale demands it.

## Object storage

- **S3-compatible** storage for generated documents (exports, receipts, certificates). Use MinIO for local development.

## Containerization & local environment

- **Docker** is the standard packaging and local-development mechanism for the system. Every long-running component runs as a container.
- **Per-service images:** multi-stage `Dockerfile`s (build stage + slim runtime stage) for the NestJS backend and any extracted workers. Use a non-root user and pin base image versions.
- **`docker-compose` for local dev:** a single compose file brings up the full stack — PostgreSQL, Redis (job queue), MinIO (S3-compatible storage), the NestJS backend, and supporting services — so the environment matches production topology and new contributors get a one-command setup.
- **Configuration:** all environment-specific values (DB connection, gateway keys, storage credentials) come from environment variables / Docker secrets, never hard-coded. Provide a committed `.env.example`; never commit real secrets.
- **Database in containers:** the Postgres container applies versioned migrations and RLS policies on startup so `app.tenant_id` isolation is active in every environment, including local.
- **Parity:** the same images flow through dev → CI → production. CI runs the full test suite (property + example + integration) inside containers for environment consistency.
- **Scope note:** Dockerfiles and `docker-compose` are part of Task 1 (scaffold). Orchestration/deployment (Kubernetes, cloud provisioning) remains out of scope for the spec's coding tasks unless explicitly added later.

## Testing

- **Property-based testing:** **fast-check**.
  - One property-based test per design property, tagged `Feature: multi-tenant-school-management, Property {n}: {text}`.
  - Minimum **100 iterations** per property.
  - Shared multi-tenant data generators (from task 2.3) are reused across all property tests; no hand-rolled property testing.
- **Example/unit tests:** the standard NestJS test runner (Jest) for happy-path post-conditions.
- **Integration/smoke tests:** for non-functional requirements (performance, availability/DR, encryption config, accessibility, gateway contract).

## Known constraint

- **Automated timetable generation** (Task 13) is CPU-heavy constraint satisfaction. Implement it in TypeScript first as a bounded module. Only if profiling shows it to be a bottleneck, extract it into a dedicated worker (Node, or a small Python/Rust service) behind the same module interface — without changing the rest of the stack.

## Decision rationale (summary)

- Postgres RLS gives database-enforced tenant isolation, a security differentiator over competitors that rely on application code alone.
- One TypeScript language across backend, web, and offline mobile maximizes build velocity and code/type sharing.
- NestJS's guard/interceptor model maps directly to the design's enforcement pipeline.
- The offline-first mobile client and group-policy governance are the product's standout features; the stack is chosen to execute them cleanly.
