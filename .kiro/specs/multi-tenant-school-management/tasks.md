# Implementation Plan

## Overview

This plan implements the design test-first and in dependency order. The data layer and the cross-cutting enforcement pipeline (Isolation_Guard, Identity, Authorization, Audit) are built first because nearly every domain service depends on them; domain services then follow in dependency order, and non-functional verification comes last.

Each of the 53 correctness properties from the design is implemented as a single property-based test, tagged `Feature: multi-tenant-school-management, Property {n}: ...` and run at a minimum of 100 iterations using an established PBT library (no hand-rolled property testing). Happy-path post-conditions are covered by example tests and non-functional criteria by integration/smoke tests, matching the design's coverage traceability (186 property + 46 example + 16 integration/smoke = 248 acceptance criteria).

## Tasks

### Foundation

- [x] 1. Scaffold the project, build tooling, and test harness
  - Initialize the project structure with a module/service per design component group, a build script, and a single command that runs the full test suite.
  - Add and configure the chosen property-based testing library (e.g., fast-check / Hypothesis / jqwik / proptest) and an example/unit test runner.
  - Establish the convention for tagging property tests: `Feature: multi-tenant-school-management, Property {n}: {text}` with min 100 iterations.
  - _Requirements: foundation for all_

- [ ] 2. Implement the data layer with mandatory tenant scoping
  - [ ] 2.1 Define the schema for all entities in the design's Data Models, with `tenant_id` on every tenant-scoped table and `campus_id` on campus-scoped tables; store monetary amounts as integer minor units; use Platform-unique UUID identifiers.
    - Add migrations for core tenancy/identity, academic, billing, fees, group governance, sync, compliance, admissions, exams, communication, lifecycle, and the shared AuditEvent table.
    - _Requirements: 2.3, 16.3, 42.3_
  - [ ] 2.2 Enable database row-level security keyed on a session tenant context (`app.tenant_id`) so the database rejects cross-tenant rows independently of application code.
    - _Requirements: 2.1, 2.2_
  - [ ] 2.3 Build reusable multi-tenant test data generators (datasets spanning ≥2 tenants, users/roles, classes/rosters, score/mark ranges, payment/refund sequences, group policies in all four modes with constraints, offline records with server/capture timestamp pairs, timetable inputs, application/lifecycle status pairs) covering the prework edge cases (empty/whitespace, boundary amounts 0/exact/+1, timestamp ties, single-campus tenants, mixed essential/non-essential batches).
    - _Requirements: foundation for all property tests_

### Cross-Cutting Enforcement Pipeline

- [ ] 3. Implement the Isolation_Guard choke point
  - Implement request-scoped tenant context binding, automatic read scoping (`WHERE tenant_id = :session_tenant`), write tagging from session context, cross-tenant reference denial, the suspended-tenant gate, and campus narrowing nested strictly inside tenant scope.
  - [ ] 3.1 Property test — tenant isolation of reads, writes, and cross-tenant references.
    - _Implements Property 1; Requirements: 2.1, 2.2, 2.3, 11.3, 13.7, 16.3, 16.4, 17.6, 18.2, 19.5, 21.7, 24.3, 24.4, 27.7, 28.7, 32.7, 36.2_
  - [ ] 3.2 Property test — suspended tenant access is fully denied (no read or write).
    - _Implements Property 2; Requirements: 2.4, 14.2_
  - [ ] 3.3 Property test — campus scoping narrows strictly within tenant scoping.
    - _Implements Property 3; Requirements: 16.5, 16.6_

- [ ] 4. Implement the Identity_Service (authentication, sessions, MFA, recovery)
  - [ ] 4.1 Implement credential storage as a salted one-way hash, password verification, and tenant-bound session token issuance/validation with expiry.
    - _Requirements: 41.3, 41.4_
  - [ ] 4.2 Implement authentication, failed-login lockout (5 failures / 15 min), and 30-minute idle session expiry.
    - _Requirements: 3.1, 3.2, 3.3, 3.4_
  - [ ] 4.3 Implement MFA enrollment/disable and MFA gating at login (per-user and role-required for Administrator/Group_Administrator).
    - _Requirements: 34.1, 34.2, 34.3_
  - [ ] 4.4 Implement account recovery: single-use time-limited tokens (≤30 min), credential reset, session termination on reset, and non-disclosing responses for unregistered emails.
    - _Requirements: 33.1, 33.2, 33.3, 33.4, 33.5, 33.6_
  - [ ] 4.5 Property tests — failed-login lockout, idle expiry, credential hashing, tenant-bound tokens, MFA gating, recovery-token single-use.
    - _Implements Properties 10, 11, 47, 49, 50, 46; Requirements: 3.2, 3.3, 3.4, 41.3, 41.4, 41.5, 34.1, 34.2, 34.3, 33.2, 33.3, 33.4, 33.5, 33.6_

- [ ] 5. Implement the Authorization_Service
  - Implement the role permission matrix (Group_Administrator as Administrator superset plus group powers), single-role assignment, and per-Class resource grants for assigned Teachers; expose `permits` and `isAssigned` used by all domains and the sync path.
  - [ ] 5.1 Property tests — permission gating matches the model, Group_Administrator ⊇ Administrator, and Teacher class-assignment grants.
    - _Implements Properties 4, 5, 6; Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 7.4, 8.3, 9.3, 17.7, 21.6, 29.3, 36.3_

- [ ] 6. Implement the Audit_Log
  - Implement an append-only, tenant-scoped event store written in the same transaction as the triggering operation (rollback on audit failure), with actor (user or device), action, entity, before/after for status changes, and timestamp; queries return only the requester's tenant.
  - [ ] 6.1 Property test — audit coverage for every auditable operation.
    - _Implements Property 7; Requirements: 11.1, 11.2, 14.4, 15.13, 19.6, 20.12, 25.1, 25.2, 25.3, 25.4, 26.12, 28.8, 30.7, 31.7, 34.4, 35.6, 36.4, 33.5_

### Tenancy and Governance

- [ ] 7. Implement the Tenant_Manager
  - Implement tenant onboarding (unique Platform-wide name + tenant_id, initial Administrator provisioning, status "active", Subscription_Plan association) with duplicate-name rejection.
  - [ ] 7.1 Property test — Platform-wide tenant-name uniqueness and unique tenant_id.
    - _Implements Property 8; Requirements: 1.1, 1.3, 1.5_
  - [ ] 7.2 Example tests — onboarding post-conditions (initial admin, active status, plan association).
    - _Requirements: 1.2, 1.4, 1.6_

- [ ] 8. Implement the Campus_Manager
  - Implement campus creation (unique name within tenant), record-to-campus association with cross-tenant rejection, campus-scoped reporting, and single-campus default association. (Campus uniqueness and cross-tenant association are covered by Properties 9 and 1.)
  - [ ] 8.1 Example tests — campus creation and single-campus default association.
    - _Requirements: 16.1, 16.7_

- [ ] 9. Implement User Management
  - Implement user creation (unique email within tenant, role assignment), deactivation with session termination, and parent–student linking.
  - [ ] 9.1 Property tests — within-tenant uniqueness with cross-tenant independence (email; reused for course code, campus name, fee-structure name, policy domain) and deactivation terminates all sessions.
    - _Implements Properties 9, 12; Requirements: 5.2, 7.2, 15.2, 16.2, 21.4, 5.3_
  - [ ] 9.2 Example tests — user creation and parent–student link recording.
    - _Requirements: 5.1, 5.4_

### Academic Core

- [ ] 10. Implement the Enrollment_Service (courses, classes, enrollment)
  - Implement course creation (unique code within tenant), class creation (course + term + teacher, granting teacher class permissions), tenant/term enrollment, class-roster enrollment with capacity and duplicate checks, and withdrawal.
  - [ ] 10.1 Property test — class roster enrollment invariants (capacity, duplicate, enroll/withdraw round-trip).
    - _Implements Property 13; Requirements: 6.2, 6.3, 6.4, 6.5_
  - [ ] 10.2 Example tests — student/tenant enrollment, course and class creation.
    - _Requirements: 6.1, 7.1, 7.3_

- [ ] 11. Implement the Attendance_Service (incl. flexible capture)
  - Implement per-session attendance with status set {present, absent, tardy, excused} and capture method {manual, biometric, card, mobile}, teacher-assignment authorization, status update (replace + audit), biometric matching, not-on-roster rejection, and attendance reports.
  - [ ] 11.1 Property tests — status coverage/value domain with update-replaces, and biometric/roster capture validation.
    - _Implements Properties 14, 15; Requirements: 8.1, 8.2, 8.4, 19.1, 19.2, 19.3, 19.4_
  - [ ] 11.2 Example test — student attendance report for a term.
    - _Requirements: 8.5_

- [ ] 12. Implement the Grading_Service
  - Implement score entry with range validation and teacher-assignment authorization, course-grade computation from the tenant's effective grading scheme, and parent access to a linked student's grades.
  - [ ] 12.1 Property tests — score range enforcement and course grade equals the configured grading scheme.
    - _Implements Properties 16, 17; Requirements: 9.2, 9.4_
  - [ ] 12.2 Example tests — score recording and parent grade retrieval.
    - _Requirements: 9.1, 9.5_

- [ ] 13. Implement the Scheduling_Service (incl. automated timetable)
  - Implement meeting-time assignment with teacher/student overlap rejection, schedule retrieval, and deterministic conflict-free timetable generation (teacher, student, and room constraints) with atomic all-or-nothing persistence and an unschedulable result.
  - [ ] 13.1 Property tests — live scheduling rejects overlapping assignments; generated timetables are conflict-free, atomic, and deterministic.
    - _Implements Properties 18, 19; Requirements: 10.2, 10.3, 32.1, 32.2, 32.3, 32.4, 32.5, 32.6_
  - [ ] 13.2 Example tests — meeting-time recording and schedule retrieval.
    - _Requirements: 10.1, 10.4_

### Money

- [ ] 14. Implement the Billing_Service (platform-to-tenant)
  - Implement subscription association (exactly one active plan), plan change effective next period, plan-limit enforcement on user create/reactivate, downgrade rejection, invoice generation, invoice payment math (paid/partially-paid, invalid/overpayment), and status transitions (overdue → suspend after 30 days → reactivate when all paid).
  - [ ] 14.1 Property tests — invoice balance arithmetic and payment validation; subscription plan invariants and limit enforcement; tenant payment-status lifecycle.
    - _Implements Properties 20, 24, 25; Requirements: 13.1, 13.2, 13.3, 13.4, 13.5, 13.6, 12.1, 12.2, 12.3, 12.5, 14.1, 14.2, 14.3_
  - [ ] 14.2 Example test — current subscription read (plan, limit, active user count).
    - _Requirements: 12.4_

- [ ] 15. Implement the Fee_Service (school-to-student) and online payment
  - Implement fee structures/items (amount > 0), assignment with outstanding balance, payment math, receipts, overdue reminders, online payment initiation, idempotent gateway callbacks (success/failure/pending), refunds, reconciliation, and cross-tenant/unknown-transaction rejection.
  - [ ] 15.1 Property tests — fee assignment balance arithmetic/validation/refunds; fee item validation and receipt generation; fee reminder generation; online payment callback transitions and idempotency; reconciliation by gateway reference.
    - _Implements Properties 21, 22, 23, 38, 39; Requirements: 15.4, 15.5, 15.6, 15.7, 15.8, 15.9, 15.10, 15.12, 26.2, 26.3, 26.4, 26.5, 26.6, 26.7, 26.8, 26.9, 26.10, 26.11_
  - [ ] 15.2 Example tests — fee structure/item creation, fee status retrieval, online payment initiation.
    - _Requirements: 15.1, 15.3, 15.11, 26.1_

- [ ] 16. Implement the Group_Policy_Service (group administration)
  - Implement policy definition (one domain, one inheritance mode, duplicate-domain rejection, guardrails constraint), campus value submission per mode, override proposal approve/reject, deterministic effective-value resolution, forward-only vs confirmed-retroactive propagation, and consolidated/campus-scoped reporting.
  - [ ] 16.1 Property tests — deterministic effective-value resolution; guardrails constraint enforcement; locked-policy rejection; approval-mode override workflow; forward-only-unless-confirmed propagation; consolidated/campus reporting aggregation.
    - _Implements Properties 26, 27, 28, 29, 30, 31; Requirements: 21.5, 22.1, 22.2, 22.3, 22.4, 22.5, 22.6, 22.7, 22.8, 22.9, 23.1, 23.2, 23.3, 23.4, 24.1, 24.2_
  - [ ] 16.2 Example tests — policy definition associates one domain and one mode; tenant treated as group HQ; return only tenant policies.
    - _Requirements: 21.1, 21.2, 21.3_

### Engagement, Insights, and Sync

- [ ] 17. Implement the Sync_Service (offline-first, low-bandwidth)
  - Implement offline-record intake reusing Isolation_Guard/Authorization/Audit, tenant-match and suspension gating, originating-user authorization, server-biased conflict classification/resolution, essential-data prioritization in low-bandwidth mode, and serialization round-trip on the client store.
  - [ ] 17.1 Property tests — offline record serialization round-trip; sync isolation/authorization/suspension gating; sync conflict classification and server-biased resolution; essential-data prioritization.
    - _Implements Properties 32, 33, 34, 35; Requirements: 20.1, 20.2, 20.3, 20.4, 20.5, 20.6, 20.7, 20.8, 20.9, 20.10, 20.11_

- [ ] 18. Implement the Notification_Service and mobile access
  - Implement device registration bound to user+tenant, push delivery for absence/tardy, posted grade, fee reminder, and announcement, withholding delivery to devices not registered within the originating tenant; serve mobile data access through the pipeline.
  - [ ] 18.1 Property test — notification targeting and tenant-bound delivery.
    - _Implements Property 36; Requirements: 18.4, 18.5, 18.6, 18.7, 18.8_
  - [ ] 18.2 Example tests — mobile authentication and device registration.
    - _Requirements: 18.1, 18.3_

- [ ] 19. Implement the Insights_Service
  - Implement at-risk recomputation on attendance/grade changes against tenant thresholds, plus attendance/academic analytics and recommendations with teacher-assignment and isolation checks.
  - [ ] 19.1 Property test — at-risk indicator equals the threshold function (idempotent on unchanged data).
    - _Implements Property 37; Requirements: 17.1, 17.2_
  - [ ] 19.2 Example tests — attendance analytics, academic analytics, recommendations.
    - _Requirements: 17.3, 17.4, 17.5_

### Lifecycle, Admissions, Exams, Communication

- [ ] 20. Implement the Admissions_Service
  - Implement application submission, review/decision transitions, accepted→converted conversion invoking Enrollment, invalid-transition and not-accepted rejections, and tenant-scoped listing.
  - [ ] 20.1 Property test — application status-transition validity and conversion gate.
    - _Implements Property 42; Requirements: 28.1, 28.2, 28.3, 28.4, 28.5, 28.6_
  - [ ] 20.2 Example test — tenant-scoped application listing.
    - _Requirements: 28.7_

- [ ] 21. Implement the Lifecycle_Service
  - Implement promotion (new enrollment, prior records retained), graduation, withdrawal/transfer (status + roster removal), certificate generation, and invalid-transition rejection.
  - [ ] 21.1 Property test — student lifecycle transitions are valid and non-destructive.
    - _Implements Property 43; Requirements: 31.1, 31.3, 31.6_
  - [ ] 21.2 Example tests — graduation status, transfer and bonafide certificate generation.
    - _Requirements: 31.2, 31.4, 31.5_

- [ ] 22. Implement the Examination_Service
  - Implement exam creation with subject components, marks entry with range and teacher-assignment authorization (consistent with Grading), report-format configuration, and report-card/transcript generation.
  - [ ] 22.1 Property tests — marks range enforcement (shared with score range) and transcript aggregates recorded marks.
    - _Implements Properties 16, 44; Requirements: 29.4, 29.7_
  - [ ] 22.2 Example tests — exam creation, marks entry, report-format configuration, report-card generation, parent report-card retrieval.
    - _Requirements: 29.1, 29.2, 29.5, 29.6, 29.8_

- [ ] 23. Implement the Communication_Service
  - Implement announcement creation with role/campus/class targeting, delivery tracking, parent–teacher messaging, and cross-tenant recipient rejection.
  - [ ] 23.1 Property test — announcement delivery-status coverage and cross-tenant recipient rejection.
    - _Implements Property 45; Requirements: 30.3, 30.6_
  - [ ] 23.2 Example tests — announcement creation, delivery request, delivery-status retrieval, message send.
    - _Requirements: 30.1, 30.2, 30.4, 30.5_

### Data and Compliance

- [ ] 24. Implement the Compliance_Service (DPDP)
  - Implement parental consent grant/withdraw, retention policy configuration, retention-elapsed eligibility marking, erasure with legal-retention partitioning and partial-erasure notice, tenant data export, and breach records.
  - [ ] 24.1 Property tests — consent grant/withdraw lifecycle; retention eligibility and erasure partitioning.
    - _Implements Properties 40, 41; Requirements: 27.1, 27.2, 27.4, 27.5, 27.6_
  - [ ] 24.2 Example tests — retention policy configuration and breach record creation.
    - _Requirements: 27.3, 27.8_

- [ ] 25. Implement the Import_Service and Export_Service
  - Implement per-row validated bulk import with partial-success reporting and plan-limit stop, and structured tenant data export restricted by isolation and Admin/Group_Admin authorization.
  - [ ] 25.1 Property test — bulk import partitions rows into created and failed (with plan-limit stop).
    - _Implements Property 48; Requirements: 35.1, 35.2, 35.3, 35.4, 35.5_
  - [ ] 25.2 Example test — export produces a structured, machine-readable package.
    - _Requirements: 36.1_

- [ ] 26. Implement Localization
  - Implement language selection (user preference with tenant default fallback), tenant-timezone date/time rendering, and tenant-currency rendering/storage from integer minor units.
  - [ ] 26.1 Property test — localization rendering selection and timezone/currency round-trips.
    - _Implements Property 53; Requirements: 42.1, 42.2, 42.3, 42.4_

### Non-Functional Verification

- [ ] 27. Implement write atomicity and durability properties
  - Ensure every tenant-scoped write (with its audit record) commits atomically and rolls back fully on transient failure; implement backup/restore that preserves tenant association.
  - [ ] 27.1 Property tests — tenant-scoped writes are atomic under transient failure; backup/restore preserves tenant association.
    - _Implements Properties 51, 52; Requirements: 39.3, 40.5_

- [ ] 28. Implement integration and smoke tests for non-functional requirements
  - [ ] 28.1 Performance and scalability load tests — p95 read (≤2s) and write (≤3s) latencies under representative concurrency and dataset scale, verifying isolation holds at scale.
    - _Requirements: 37.1, 37.2, 37.3, 38.1, 38.2, 38.3_
  - [ ] 28.2 Availability and disaster-recovery tests — degraded-service behavior with a non-core dependency down, backup cadence/retention, and RPO/RTO drills.
    - _Requirements: 39.1, 39.2, 40.1, 40.2, 40.3, 40.4_
  - [ ] 28.3 Encryption configuration smoke checks — TLS in transit and encryption at rest enabled.
    - _Requirements: 41.1, 41.2_
  - [ ] 28.4 Accessibility checks — automated a11y scans plus documented manual assistive-technology test plan for WCAG 2.1 AA.
    - _Requirements: 43.1, 43.2_
  - [ ] 28.5 Payment gateway contract/integration tests against the gateway adapter for representative transactions.
    - _Requirements: 26 gateway integration_

- [ ] 29. Wire end-to-end and finalize
  - Compose all services behind the request pipeline (web, mobile, sync, gateway callback channels), run the full property/example/integration suite, and confirm every one of the 53 properties has a passing test and all 248 acceptance criteria are covered per the design's traceability.
  - _Requirements: all_

## Task Dependency Graph

```mermaid
graph TD
    T1[1 Scaffold] --> T2[2 Data layer]
    T2 --> T3[3 Isolation_Guard]
    T3 --> T4[4 Identity_Service]
    T4 --> T5[5 Authorization_Service]
    T3 --> T6[6 Audit_Log]
    T5 --> T7[7 Tenant_Manager]
    T6 --> T7
    T7 --> T8[8 Campus_Manager]
    T7 --> T9[9 User Management]
    T8 --> T10[10 Enrollment_Service]
    T9 --> T10
    T10 --> T11[11 Attendance_Service]
    T10 --> T12[12 Grading_Service]
    T10 --> T13[13 Scheduling_Service]
    T7 --> T14[14 Billing_Service]
    T9 --> T14
    T10 --> T15[15 Fee_Service]
    T8 --> T16[16 Group_Policy_Service]
    T11 --> T17[17 Sync_Service]
    T12 --> T17
    T15 --> T17
    T11 --> T18[18 Notification_Service]
    T12 --> T18
    T15 --> T18
    T11 --> T19[19 Insights_Service]
    T12 --> T19
    T10 --> T20[20 Admissions_Service]
    T10 --> T21[21 Lifecycle_Service]
    T12 --> T22[22 Examination_Service]
    T18 --> T23[23 Communication_Service]
    T9 --> T24[24 Compliance_Service]
    T9 --> T25[25 Import_Export]
    T14 --> T26[26 Localization]
    T15 --> T26
    T3 --> T27[27 Atomicity_DR]
    T6 --> T27
    T23 --> T28[28 NFR integration tests]
    T24 --> T28
    T25 --> T28
    T26 --> T28
    T27 --> T28
    T28 --> T29[29 Wire E2E and finalize]
```

```json
{
  "waves": [
    { "wave": 1, "tasks": ["1"], "description": "Project scaffold and test harness" },
    { "wave": 2, "tasks": ["2"], "description": "Data layer with tenant scoping and generators" },
    { "wave": 3, "tasks": ["3"], "description": "Isolation_Guard choke point" },
    { "wave": 4, "tasks": ["4", "6"], "description": "Identity_Service and Audit_Log" },
    { "wave": 5, "tasks": ["5"], "description": "Authorization_Service" },
    { "wave": 6, "tasks": ["7"], "description": "Tenant_Manager" },
    { "wave": 7, "tasks": ["8", "9"], "description": "Campus_Manager and User Management" },
    { "wave": 8, "tasks": ["10", "14", "16", "24", "25"], "description": "Enrollment, Billing, Group policy, Compliance, Import/Export" },
    { "wave": 9, "tasks": ["11", "12", "13", "15", "20", "21"], "description": "Attendance, Grading, Scheduling, Fees, Admissions, Lifecycle" },
    { "wave": 10, "tasks": ["17", "18", "19", "22", "26", "27"], "description": "Sync, Notification, Insights, Examination, Localization, Atomicity/DR" },
    { "wave": 11, "tasks": ["23"], "description": "Communication_Service" },
    { "wave": 12, "tasks": ["28"], "description": "Non-functional integration and smoke tests" },
    { "wave": 13, "tasks": ["29"], "description": "End-to-end wiring and final coverage verification" }
  ]
}
```

## Notes

- **Build order rationale:** Tasks 1–6 establish the data layer and the cross-cutting pipeline (isolation, identity, authorization, audit). Every domain service (tasks 7–26) depends on these, so they inherit isolation/authorization/audit rather than re-implementing them.
- **Property coverage:** All 53 design properties are scheduled (Properties 1–53). Property 16 (range enforcement) is exercised by both Grading (task 12.1) and Examination (task 22.1).
- **Traceability target:** 186 acceptance criteria via property tests, 46 via example tests, 16 via integration/smoke tests — 248 total. Task 29 verifies full coverage.
- **Scope:** Tasks are limited to coding, tests, and build/wiring. Deployment, infrastructure provisioning, and manual user acceptance are out of scope here (the manual portion of accessibility verification in 28.4 is captured only as a documented test plan).
- **Testing rules:** One property-based test per property, tagged `Feature: multi-tenant-school-management, Property {n}: ...`, minimum 100 iterations, using an established PBT library with shared multi-tenant generators from task 2.3.
