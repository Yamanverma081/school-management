# Multi-Tenant School Management System

NestJS modular-monolith backend (TypeScript on Node.js LTS). Tenant isolation,
authorization, and audit are enforced once in a cross-cutting pipeline that
every channel inherits; the 19 domain services cluster into six functional
groups behind it.

## Project structure

```
src/
  main.ts                     # bootstrap
  app.module.ts               # root composition
  health.controller.ts        # unauthenticated /health probe
  enforcement/                # cross-cutting pipeline (applied to every channel)
    identity/                 #   Identity_Service        (stage 1)
    authorization/            #   Authorization_Service   (stage 2)
    isolation/                #   Isolation_Guard         (stage 3)
    audit/                    #   Audit_Log               (stage 4)
  modules/
    tenancy-governance/       # Tenant_Manager, Campus_Manager, Group_Policy
    academic-core/            # Enrollment, Attendance, Grading, Scheduling, Examination
    admissions-lifecycle/     # Admissions, Lifecycle
    money/                    # Billing (platform->tenant), Fee (school->student)
    engagement-insights/      # Notification, Communication, Insights, Sync
    data-compliance/          # Compliance, Import, Export
test/
  property/fc-config.ts       # shared fast-check helper + tagging convention
  harness/                    # scaffold example + property tests
```

## Commands

| Command | What it does |
|---|---|
| `npm install` | Install dependencies |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm test` | **Single command — runs the full suite (example + property tests)** |
| `npm run test:example` | Example/unit tests only |
| `npm run test:property` | Property tests only |
| `npm run verify` | Build, then run the full test suite |
| `npm run start:dev` | Run the backend in watch mode |

## Property-based testing

- Library: [fast-check](https://github.com/dubzzz/fast-check) (Jest as the runner).
- Every property test is declared through the shared helper in
  `test/property/fc-config.ts`, which enforces:
  - the tag `Feature: multi-tenant-school-management, Property {n}: {text}`, and
  - a **minimum of 100 iterations** per property.

```ts
import * as fc from 'fast-check';
import { propertyTest } from '@test/property/fc-config';

propertyTest(1, 'tenant isolation holds for all reads',
  fc.property(/* generators */, /* predicate */));
// test name => "Feature: multi-tenant-school-management, Property 1: tenant isolation holds for all reads"
```

## Local environment (Docker)

```
cp .env.example .env
docker compose up --build
```

Brings up PostgreSQL, Redis, MinIO, and the NestJS backend. All configuration
comes from environment variables — never commit a real `.env`.
