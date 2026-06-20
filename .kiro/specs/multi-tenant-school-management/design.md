# Design Document

## Overview

The Multi-Tenant School Management System (the **Platform**) is a shared SaaS application that hosts many schools (**Tenants**) on common infrastructure while guaranteeing that each Tenant's data and operations are strictly isolated. This document describes the architecture, components, data models, correctness properties, error handling, and testing strategy that satisfy the 43 requirements in `requirements.md`.

The design is organized around three ideas that recur throughout the requirements:

1. **Tenant isolation is a cross-cutting invariant, not a feature.** Every read, write, sync, report, export, and notification is scoped to exactly one Tenant. Isolation is enforced in a single choke point (the `Isolation_Guard`) rather than re-implemented per service, so it cannot be accidentally bypassed by a new feature.
2. **Authorization and audit logging are likewise cross-cutting.** Role-based permission checks and audit records are applied uniformly through middleware/interceptors that wrap domain operations, so that the same rules hold whether a request arrives from the web API, the mobile API, or the offline sync path.
3. **Most domain rules are deterministic functions of state and input.** Billing math, fee math, policy inheritance resolution, application/lifecycle state machines, sync conflict classification, and timetable constraint satisfaction are pure decision logic. We isolate that logic from I/O so it can be exhaustively property-tested.

### Design Goals

- Enforce per-Tenant isolation uniformly and verifiably (Req 2, 16, 38).
- Keep cross-cutting concerns (isolation, authorization, audit) in shared layers so all 30+ functional domains inherit them consistently.
- Make financial and policy logic deterministic and side-effect-free at its core to support exhaustive testing (Req 13, 15, 22, 26).
- Support an offline-first mobile client whose records re-enter the system through the same isolation/authorization/audit gates as online traffic (Req 20).
- Treat group governance (Group_Policies and inheritance) as an additive layer inside the Tenant boundary, never as a cross-Tenant mechanism (Req 21–25).

### Technology Approach (representative)

The requirements are technology-agnostic; the following choices are representative and may be adjusted during implementation without changing the design's structure.

- **Backend:** A service-oriented application (modular monolith or service mesh) where each Glossary component maps to a module/service with a well-defined interface.
- **Datastore:** A relational database with a mandatory `tenant_id` column on every tenant-scoped table, enforced by row-level security (RLS) policies plus an application-layer `Isolation_Guard`. Defense in depth: even if application code forgets a filter, the database refuses cross-tenant rows.
- **Authentication:** Token-based sessions bound to a Tenant, with password hashing (Argon2id/bcrypt), TOTP-based MFA, and single-use recovery tokens.
- **Async/eventing:** A message/event bus for notifications, at-risk recomputation, fee reminders, and audit fan-out.
- **Mobile/offline:** A local store on the `Mobile_Client` plus a sync protocol that batches and prioritizes `Essential_Data`.
- **Payments:** A gateway-agnostic adapter exposing a uniform interface to UPI/card/netbanking providers, correlated by `Gateway_Transaction_Reference`.

## Architecture

### Layered View

The Platform is organized into five layers. Requests flow top-to-bottom: clients reach the Platform through a single edge, pass through the cross-cutting enforcement layer (where isolation, authorization, and audit are applied uniformly), execute in a domain service, and persist to the data layer. To keep the diagram readable, the domain services are collapsed into one node here and expanded separately in the next diagram.

```mermaid
graph TD
    subgraph L1[" 1 · Clients "]
        direction LR
        WEB[Web App]
        MOB[Mobile Client<br/>offline-first]
        OPS[Operator Console]
        GW[Payment Gateway<br/>callbacks]
    end

    subgraph L2[" 2 · Edge "]
        APIGW[API Gateway<br/>+ TLS termination]
    end

    subgraph L3[" 3 · Cross-Cutting Enforcement "]
        direction LR
        IDS[Identity_Service] --> AUTHZ[Authorization_Service] --> ISO[Isolation_Guard] --> AUD[Audit_Log]
    end

    DOMAIN[["4 · Domain Services<br/>(19 services — see next diagram)"]]

    subgraph L5[" 5 · Data Layer "]
        direction LR
        DB[(Relational DB<br/>RLS · tenant_id<br/>on every row)]
        OBJ[(Object Storage<br/>exports · receipts<br/>certificates)]
        BUS[(Event Bus)]
    end

    L1 --> APIGW
    APIGW --> L3
    L3 --> DOMAIN
    DOMAIN --> DB
    DOMAIN --> OBJ
    DOMAIN --> BUS
```

**Reading the layers:**

1. **Clients** — web, offline-first mobile, the operator console, and inbound payment-gateway callbacks. All four enter through the same edge.
2. **Edge** — API gateway terminating TLS (Req 41.1) and routing to the enforcement layer.
3. **Cross-Cutting Enforcement** — the ordered choke point every tenant-scoped request passes through: Identity binds the Tenant, Authorization checks the Role, Isolation_Guard forces the tenant filter and blocks suspended Tenants, and Audit_Log records the outcome. Implementing these once here is what makes isolation, authorization, and audit consistent across all 19 domain services.
4. **Domain Services** — the business logic, expanded by functional group in the diagram below.
5. **Data Layer** — relational DB with row-level security and `tenant_id` on every row, object storage for generated documents, and an event bus for async work (notifications, at-risk recomputation, reminders).

### Domain Services by Functional Group

The 19 domain services cluster into six functional groups. Every group sits behind the same enforcement layer (shown at top), so each inherits tenant isolation, authorization, and audit without re-implementing them.

```mermaid
graph TD
    ENF[["Cross-Cutting Enforcement Layer<br/>Identity · Authorization · Isolation_Guard · Audit"]]

    subgraph TENANCY[" Tenancy & Governance "]
        direction LR
        TM[Tenant_Manager]
        CM[Campus_Manager]
        GPS[Group_Policy_Service]
    end

    subgraph ACADEMIC[" Academic Core "]
        direction LR
        ENR[Enrollment_Service]
        ATT[Attendance_Service]
        GRD[Grading_Service]
        SCH[Scheduling_Service]
        EXAM[Examination_Service]
    end

    subgraph LIFECYCLE[" Admissions & Lifecycle "]
        direction LR
        ADM[Admissions_Service]
        LIFE[Lifecycle_Service]
    end

    subgraph MONEY[" Money "]
        direction LR
        BILL[Billing_Service<br/>platform→tenant]
        FEE[Fee_Service<br/>school→student]
    end

    subgraph ENGAGE[" Engagement & Insights "]
        direction LR
        NOT[Notification_Service]
        COMM[Communication_Service]
        INS[Insights_Service]
        SYNC[Sync_Service]
    end

    subgraph DATAOPS[" Data & Compliance "]
        direction LR
        COMP[Compliance_Service]
        IMP[Import_Service]
        EXP[Export_Service]
    end

    ENF --> TENANCY
    ENF --> ACADEMIC
    ENF --> LIFECYCLE
    ENF --> MONEY
    ENF --> ENGAGE
    ENF --> DATAOPS
```

| Group | Services | Primary requirements |
|---|---|---|
| Tenancy & Governance | Tenant_Manager, Campus_Manager, Group_Policy_Service | 1, 16, 21–25 |
| Academic Core | Enrollment, Attendance, Grading, Scheduling, Examination | 6–10, 19, 29, 32 |
| Admissions & Lifecycle | Admissions, Lifecycle | 28, 31 |
| Money | Billing (platform→tenant), Fee (school→student) | 12–14, 15, 26 |
| Engagement & Insights | Notification, Communication, Insights, Sync | 17, 18, 20, 30 |
| Data & Compliance | Compliance, Import, Export | 27, 35, 36 |

### Request Pipeline (every tenant-scoped request)

All tenant-scoped requests — regardless of channel (web, mobile, sync, gateway callback) — pass through the same ordered pipeline. This is the mechanism that makes isolation, authorization, and audit *consistent* across all 43 requirements.

```mermaid
sequenceDiagram
    participant C as Client
    participant ID as Identity_Service
    participant AZ as Authorization_Service
    participant IG as Isolation_Guard
    participant SV as Domain Service
    participant AL as Audit_Log

    C->>ID: request + session token
    ID->>ID: validate token, bind tenant_id, check session/MFA
    alt invalid / expired token
        ID-->>C: authentication error
    else valid
        ID->>AZ: (user, role, tenant, action)
        AZ->>AZ: role permits action?
        alt not permitted
            AZ-->>C: authorization error
        else permitted
            AZ->>IG: scoped operation (tenant_id from session)
            IG->>IG: tenant status active? force tenant filter
            alt suspended tenant
                IG-->>C: tenant-suspended error
            else active
                IG->>SV: execute with tenant context
                SV->>AL: record security/data-change event
                SV-->>C: result (tenant-scoped)
            end
        end
    end
```

**Pipeline ordering rationale:**
1. **Identity first** (Req 3, 41): no tenant context exists until the token is validated and bound to a Tenant.
2. **Authorization second** (Req 4): the action is checked against the Role before any data is touched.
3. **Isolation third** (Req 2, 16): the `tenant_id` is taken *from the authenticated session*, never from client-supplied data, and a suspended Tenant is blocked here (Req 2.4, 14.2). Every query is rewritten to include the session `tenant_id`.
4. **Domain execution + audit** (Req 11): the service performs the operation and emits an audit record in the same transaction as the data change.

### Cross-Cutting Concern: Tenant Isolation

`Isolation_Guard` is implemented as a mandatory data-access wrapper plus database RLS:

- **Context binding:** The authenticated session carries an immutable `tenant_id`. The `Isolation_Guard` injects this into a request-scoped context that every repository reads.
- **Read scoping (Req 2.1):** Every query issued through the data layer is automatically augmented with `WHERE tenant_id = :session_tenant`. Repositories cannot issue a query without a bound tenant context.
- **Write tagging (Req 2.3):** On insert, the record's `tenant_id` is set from the session context, ignoring any client-supplied value.
- **Cross-tenant denial (Req 2.2):** If a request references a record id whose stored `tenant_id` differs from the session `tenant_id`, the guard raises an authorization error before the domain logic runs.
- **Suspension gate (Req 2.4):** If the session Tenant's status is `suspended`, all data access is denied with a tenant-suspended error.
- **Campus narrowing (Req 16.5):** After tenant scoping, `Campus_Manager` applies a second, narrower filter to the set of Campuses the User may access. Campus scoping is *inside* tenant scoping and can never widen it.
- **Defense in depth:** Database RLS policies keyed on a session GUC (`app.tenant_id`) reject cross-tenant rows even if an application-layer filter is missing.

This single choke point is what allows features added later (sync, exports, insights, reporting) to inherit isolation without re-implementing it.

### Cross-Cutting Concern: Authorization

`Authorization_Service` evaluates a permission matrix keyed on `(Role, action)`:

- Each User has exactly one Role from `{Group_Administrator, Administrator, Teacher, Student, Parent}` (Req 4.1).
- A static base matrix maps Roles to permissions; `Group_Administrator` is a superset of `Administrator` plus group-policy and consolidated-reporting permissions (Req 4.4, 4.5).
- **Resource-scoped grants:** Beyond role-level permissions, Teachers receive per-Class grants for attendance and grading when assigned to a Class (Req 7.4). Checks like "is this Teacher assigned to this Class?" (Req 8.3, 9.3, 17.7, 29.3) consult these grants.
- The same evaluation is invoked on the sync path (Req 20.6): the *originating* User's Role is evaluated, not the syncing device's.

### Cross-Cutting Concern: Audit Logging

`Audit_Log` is an append-only, tenant-scoped event store written transactionally with the operation that triggered it:

- Authentication events (Req 11.1), data create/modify/delete (Req 11.2), billing/tenant status changes with before/after values (Req 14.4), fee events (Req 15.13), capture-method attendance (Req 19.6), sync outcomes (Req 20.12), group governance (Req 25), payment/refund events (Req 26.12), admissions (Req 28.8), lifecycle/certificates (Req 31.7), MFA changes (Req 34.4), import summaries (Req 35.6), exports (Req 36.4), and recovery events (Req 33.5).
- Audit records are themselves tenant-scoped: `Audit_Log` queries return only the requesting Administrator's Tenant (Req 11.3).
- Because audit writes share the operation's transaction, an audit failure rolls back the operation — the log can never silently miss a committed change.

### Offline-First Sync Architecture (Req 20)

```mermaid
sequenceDiagram
    participant M as Mobile_Client
    participant S as Sync_Service
    participant IG as Isolation_Guard
    participant AZ as Authorization_Service
    participant DB as Server Records
    participant AL as Audit_Log

    Note over M: Offline: capture attendance/grades/fee payments
    M->>M: persist Offline_Record(user,device,tenant,capture_ts)
    Note over M: Connectivity restored
    M->>S: transmit unsynced records (Essential_Data first in Low_Bandwidth_Mode)
    loop each Offline_Record
        S->>IG: tenant match + tenant active?
        alt tenant mismatch
            S-->>M: cross-tenant-sync error
        else suspended
            S-->>M: tenant-suspended error
        else ok
            S->>AZ: originating user's role permits action?
            alt not permitted
                S-->>M: authorization error
            else permitted
                S->>DB: compare server last_modified vs capture_ts
                alt server newer than capture_ts
                    S->>DB: retain server record
                    S->>S: flag Sync_Conflict for review
                else server <= capture_ts
                    S->>DB: apply Offline_Record as current value
                end
            end
        end
        S->>AL: record sync outcome (record type, user, device, tenant, capture_ts, sync_ts)
    end
```

The sync path deliberately reuses `Isolation_Guard`, `Authorization_Service`, and `Audit_Log` so offline writes are governed identically to online writes. Conflict resolution is last-writer-wins **biased to the server** (Req 20.8–20.10): the offline record applies only if the server record was not modified after the offline capture timestamp.

## Components and Interfaces

Each component below corresponds to a Glossary term and a cluster of requirements. Interfaces are expressed as language-neutral operation signatures; inputs implicitly carry an authenticated `TenantContext` (tenant_id, user_id, role, accessible_campus_ids) supplied by the pipeline.

### Identity_Service (Req 3, 5, 18.1, 33, 34, 41.3–41.5)
- `authenticate(email, credential, mfa?) -> Session | AuthError`
- `createUser(email, role, campus?) -> User | DuplicateEmailError | PlanLimitError`
- `deactivateUser(userId) -> void` (terminates active sessions)
- `linkParentStudent(parentId, studentId) -> void`
- `requestRecovery(email) -> GenericAck` (never discloses registration)
- `resetWithToken(token, newCredential) -> void | InvalidRecoveryTokenError`
- `enrollMfa(userId, factor) / disableMfa(userId, factor)`
- Enforces lockout after 5 failures/15 min (Req 3.3), 30-min idle expiry (Req 3.4), token-tenant binding (Req 41.4).

### Tenant_Manager (Req 1, 12 association)
- `onboardTenant(schoolName, adminEmail, planId) -> Tenant | DuplicateNameError`
- Provisions initial Administrator, sets status `active`, assigns unique `tenant_id`, associates Subscription_Plan.

### Campus_Manager (Req 16)
- `createCampus(name) -> Campus | DuplicateCampusNameError`
- `associate(record, campusId) -> void | CrossTenantCampusError`
- `scopeToCampus(query, campusIds)` / `campusReport(campusId)`
- Single-campus default association (Req 16.7).

### Authorization_Service (Req 4, 7.4, and all per-Class checks)
- `assignRole(userId, role)`
- `permits(role, action, resource?) -> bool`
- `grantClassPermissions(teacherId, classId)` / `isAssigned(teacherId, classId) -> bool`

### Enrollment_Service (Req 6, 7)
- `enrollStudentInTenant(studentId, term) -> Enrollment`
- `enrollInClass(studentId, classId) -> void | CapacityExceededError | DuplicateEnrollmentError`
- `withdrawFromClass(studentId, classId)`
- `createCourse(code) -> Course | DuplicateCourseCodeError`
- `createClass(courseId, term, teacherId) -> Class`

### Attendance_Service (Req 8, 19)
- `recordAttendance(classId, sessionId, entries[]) -> void | AuthorizationError`
- `updateAttendance(classId, sessionId, studentId, status) -> void` (replace + audit)
- `captureBiometric(classId, sessionId, biometricId) -> void | UnrecognizedBiometricError`
- Validates status set `{present, absent, tardy, excused}` and capture method set `{manual, biometric, card, mobile}`; rejects not-on-roster (Req 19.4).

### Grading_Service (Req 9)
- `enterScore(classId, studentId, assessmentId, score) -> void | OutOfRangeError | AuthorizationError`
- `computeCourseGrade(studentId, classId) -> Grade` (uses Tenant grading scheme / effective Group_Policy)
- `getGradesForStudent(studentId, term)` (Parent access for linked Student)

### Scheduling_Service (Req 10, 32)
- `assignMeetingTime(classId, slot) -> void | TeacherConflictError | StudentConflictError`
- `getSchedule(userId, term)`
- `generateTimetable(classes, teachers, rooms, term, constraints) -> Timetable | UnschedulableResult`
- Deterministic generation (Req 32.6); no partial persistence on failure (Req 32.5).

### Billing_Service (Req 12, 13, 14)
- `setSubscriptionPlan(planChangeRequest) -> void | PlanDowngradeNotAllowedError`
- `enforceUserLimit(tenantId) -> bool` (Req 12.3)
- `generateInvoice(tenantId, period) -> Invoice`
- `recordInvoicePayment(invoiceId, amount) -> InvoiceState | InvalidPaymentError | OverpaymentError`
- `runStatusTransitions(now)` — overdue (14.1), suspend after 30 days overdue (14.2), reactivate when all paid (14.3).

### Fee_Service (Req 15, 26)
- `createFeeStructure(name) -> FeeStructure | DuplicateFeeStructureNameError`
- `addFeeItem(structureId, amount, dueDate, type) -> FeeItem | InvalidFeeAmountError`
- `assignFeeStructure(studentId, structureId) -> FeeAssignment`
- `recordFeePayment(assignmentId, amount) -> FeeAssignmentState | InvalidFeePaymentError | FeeOverpaymentError`
- `initiateOnlinePayment(assignmentId) -> OnlinePayment | NoOutstandingBalanceError`
- `handleCallback(gatewayRef, outcome, tenant, student) -> void | UnknownTransactionError | CrossTenantPaymentError` (idempotent per gatewayRef, Req 26.6)
- `issueRefund(paymentId, amount) -> Refund | InvalidRefundAmountError`
- `reconcile(period) -> ReconciliationRecord`
- Generates receipts and reminders (Req 15.10, 15.12).

### Group_Policy_Service (Req 21–25)
- `definePolicy(domain, mode, hqValue?, constraint?) -> GroupPolicy | DuplicatePolicyDomainError | AuthorizationError`
- `submitCampusValue(policyId, campusId, value) -> EffectiveValue | OverrideProposal | PolicyLockedError | GuardrailViolationError`
- `approveProposal(proposalId) / rejectProposal(proposalId)`
- `resolveEffectiveValue(policyId, campusId) -> value` (deterministic, Req 22.9)
- `changePolicyValue(policyId, newValue, retroactive?, confirmed?)` (forward-only by default, Req 23)
- `consolidatedReport() / campusReport(campusId)` (Req 24)

### Sync_Service (Req 20)
- `receive(offlineRecords[], session) -> SyncResult[]`
- `classify(record, serverRecord) -> Apply | Conflict`
- Prioritizes `Essential_Data` in `Low_Bandwidth_Mode`.

### Insights_Service (Req 17)
- `recomputeAtRisk(studentId)` (on attendance/grade change)
- `attendanceAnalytics(classId, term) / academicAnalytics(classId, term) / recommendations(studentId)`
- Teacher-assignment check (Req 17.7); isolation on underlying data (Req 17.6).

### Notification_Service (Req 18, used by 15, 30, 33)
- `registerDevice(userId, deviceToken)` (binds device to user+tenant)
- `push(targets[], payload)` — withholds delivery to devices not registered within originating Tenant (Req 18.8)
- Triggers: absence/tardy (18.4), grade posted (18.5), fee reminder (18.6), announcement (18.7).

### Compliance_Service (Req 27)
- `grantConsent / withdrawConsent`
- `configureRetention(category, period)` / `markEligibleForDeletion(record)`
- `erase(subjectId) -> ErasureResult | PartialErasureRetainedNotice`
- `exportTenant() / recordBreach(...)`

### Admissions_Service (Req 28)
- `submitApplication(...) -> Application(submitted)`
- `beginReview / decide(status in {accepted,rejected,waitlisted})`
- `convert(applicationId) -> Student | ApplicantNotAcceptedError | InvalidApplicationTransitionError`

### Examination_Service (Req 29)
- `createExam(term, components[])`
- `enterMarks(examComponentId, studentId, classId, marks) -> void | AuthorizationError | OutOfRangeError`
- `configureReportFormat(board)` / `generateReportCard(studentId, term)` / `generateTranscript(studentId, terms[])`

### Communication_Service (Req 30)
- `createAnnouncement(targets) -> Announcement | CrossTenantRecipientError`
- `trackDelivery(announcementId)` / `sendMessage(parentId, teacherId, studentId) -> Message | CrossTenantRecipientError`

### Lifecycle_Service (Req 31)
- `promote / graduate / withdrawOrTransfer / bonafide`
- Validates permitted transitions (Req 31.6); generates certificates.

### Import_Service (Req 35) / Export_Service (Req 36)
- `importFile(file) -> PartialSuccessReport` (per-row validation, plan-limit stop)
- `exportTenant() -> TenantDataExport` (Admin/Group_Admin only, isolation-scoped)

## Data Models

All tenant-scoped entities carry `tenant_id`. Campus-scoped entities additionally carry `campus_id`. Identifiers are Platform-unique UUIDs. Monetary amounts are stored as integer minor units in the Tenant's configured currency (Req 42.3) to avoid floating-point error in financial logic.

### Core tenancy and identity

```mermaid
erDiagram
    TENANT ||--o{ CAMPUS : has
    TENANT ||--o{ USER : has
    TENANT ||--|| SUBSCRIPTION : has
    SUBSCRIPTION }o--|| SUBSCRIPTION_PLAN : on
    USER ||--o{ PARENT_STUDENT_LINK : links
    USER ||--o{ SESSION : owns
    USER ||--o{ MFA_FACTOR : enrolls
    CAMPUS ||--o{ USER : assigned
```

- **Tenant**: `tenant_id`, `school_name` (unique on Platform), `status` ∈ {active, suspended}, `default_language`, `timezone`, `currency`.
- **Campus**: `campus_id`, `tenant_id`, `name` (unique within Tenant).
- **SubscriptionPlan**: `plan_id`, `name`, `recurring_price`, `max_active_users`.
- **Subscription**: `tenant_id`, `plan_id`, `next_plan_id?`, `effective_at`.
- **User**: `user_id`, `tenant_id`, `campus_id?`, `email` (unique within Tenant), `role`, `status` ∈ {active, inactive}, `credential_hash`, `mfa_required`, `language_pref?`.
- **Session**: `session_id`, `user_id`, `tenant_id`, `issued_at`, `last_activity_at`, `expires_at`, `revoked`.
- **MfaFactor**, **RecoveryToken** (`single_use`, `expires_at <= issued_at + 30m`), **ParentStudentLink**.

### Academic structure

```mermaid
erDiagram
    ACADEMIC_TERM ||--o{ CLASS : contains
    COURSE       ||--o{ CLASS : "instantiated as"
    USER         ||--o{ CLASS : "teaches (Teacher)"
    CLASS        ||--o{ ENROLLMENT : rosters
    USER         ||--o{ ENROLLMENT : "has (Student)"
    ACADEMIC_TERM||--o{ ENROLLMENT : "scoped to"
    CLASS        ||--o{ ATTENDANCE_RECORD : tracks
    CLASS        ||--o{ ASSESSMENT : defines
    ASSESSMENT   ||--o{ SCORE : "graded by"
    USER         ||--o{ SCORE : "earns (Student)"
    CLASS        ||--o{ MEETING_TIME : "scheduled at"
    ROOM         ||--o{ MEETING_TIME : hosts
```

- **Course**: `course_id`, `tenant_id`, `code` (unique within Tenant).
- **Class**: `class_id`, `tenant_id`, `campus_id`, `course_id`, `term_id`, `teacher_id`, `capacity`, `roster[]`.
- **AcademicTerm**: `term_id`, `tenant_id`, name, start/end.
- **Enrollment**: `enrollment_id`, `tenant_id`, `student_id`, `term_id`, `status` ∈ {active, graduated, withdrawn}.
- **MeetingTime / Slot**: `class_id`, `room_id`, day, start, end (interval).
- **Timetable**: set of conflict-free slot assignments for a term.

### Attendance and grading

- **AttendanceRecord**: `tenant_id`, `class_id`, `session_id`, `student_id`, `status` ∈ {present, absent, tardy, excused}, `capture_method` ∈ {manual, biometric, card, mobile}, `recorded_by`, `recorded_at`, `last_modified_at`.
- **BiometricEnrollment**: `tenant_id`, `student_id`, `biometric_identifier`.
- **Assessment**: `assessment_id`, `class_id`, `min_score`, `max_score`, `weight`.
- **Score**: `tenant_id`, `student_id`, `class_id`, `assessment_id`, `value`.
- **CourseGrade**: derived from scores via the effective grading scheme.

### Billing (platform-to-tenant)

```mermaid
erDiagram
    SUBSCRIPTION_PLAN ||--o{ SUBSCRIPTION : "subscribed via"
    TENANT            ||--|| SUBSCRIPTION : has
    TENANT            ||--o{ INVOICE : "billed each period"
    INVOICE           ||--o{ INVOICE_PAYMENT : "settled by"
```

- **Invoice**: `invoice_id`, `tenant_id`, `period`, `amount_due`, `outstanding_balance`, `due_date` (≤ period_start + 30d), `status` ∈ {unpaid, partially-paid, paid, overdue}.
- **InvoicePayment**: `invoice_id`, `amount`, `recorded_at`.

### Fees (school-to-student)

```mermaid
erDiagram
    FEE_STRUCTURE  ||--o{ FEE_ITEM : contains
    FEE_STRUCTURE  ||--o{ FEE_ASSIGNMENT : "assigned as"
    USER           ||--o{ FEE_ASSIGNMENT : "owes (Student)"
    FEE_ASSIGNMENT ||--o{ FEE_PAYMENT : "paid by"
    FEE_PAYMENT    ||--|| RECEIPT : generates
    FEE_ASSIGNMENT ||--o{ ONLINE_PAYMENT : "via gateway"
    ONLINE_PAYMENT ||--o{ REFUND : "reversed by"
    ONLINE_PAYMENT ||--o{ RECONCILIATION_RECORD : "matched in"
```

- **FeeStructure**: `tenant_id`, `name` (unique within Tenant), `items[]`.
- **FeeItem**: `amount` (>0), `due_date`, `type` ∈ {recurring, one-time}.
- **FeeAssignment**: `assignment_id`, `tenant_id`, `student_id`, `outstanding_balance`, `status` ∈ {unpaid, partially-paid, paid}.
- **FeePayment**: `assignment_id`, `amount` (>0), `recorded_at`, `gateway_ref?`.
- **Receipt**: `student_id`, `amount`, `timestamp`, `gateway_ref?`.
- **OnlinePayment**: `gateway_ref` (unique within Tenant), `assignment_id`, `student_id`, `tenant_id`, `status` ∈ {pending, completed, failed}.
- **Refund**: `gateway_ref`, `assignment_id`, `amount`, `recorded_at`.
- **ReconciliationRecord**: matches gateway transactions to FeePayments by `gateway_ref`.

### Group governance

```mermaid
erDiagram
    TENANT       ||--o{ GROUP_POLICY : "HQ defines"
    GROUP_POLICY ||--o{ CAMPUS_POLICY_VALUE : "resolved per campus"
    GROUP_POLICY ||--o{ OVERRIDE_PROPOSAL : "approval mode only"
    CAMPUS       ||--o{ CAMPUS_POLICY_VALUE : owns
    CAMPUS       ||--o{ OVERRIDE_PROPOSAL : submits
```

**Effective-value resolution** (the deterministic function behind Property 26 — given a policy and a campus, exactly one value is returned):

```mermaid
flowchart TD
    A([resolveEffectiveValue<br/>policy, campus]) --> B{Inheritance_Mode?}
    B -->|locked| C[Return HQ value<br/>campus cannot override]
    B -->|local| D[Return campus's own value<br/>no HQ value applied]
    B -->|guardrails| E{Valid campus value<br/>within constraint?}
    B -->|approval| F{Approved campus<br/>value exists?}
    E -->|yes| G[Return campus value]
    E -->|no| H[Return HQ default]
    F -->|yes| G
    F -->|no| H
```

- **GroupPolicy**: `policy_id`, `tenant_id`, `domain` (unique per Tenant), `mode` ∈ {locked, guardrails, approval, local}, `hq_value?`, `hq_default?`, `constraint?` (range | allow-list).
- **CampusPolicyValue**: `policy_id`, `campus_id`, `value`, `valid` flag.
- **OverrideProposal**: `proposal_id`, `policy_id`, `campus_id`, `proposed_value`, `status` ∈ {pending, approved, rejected}.

### Sync

- **OfflineRecord**: `record_type` ∈ {attendance, grade, fee_payment}, `payload`, `user_id`, `device_id`, `tenant_id`, `capture_ts`, `synced` flag.
- **SyncConflict**: `offline_record_ref`, `server_record_ref`, `flagged_for_review`.

### Compliance, admissions, exams, communication, lifecycle

- **ParentalConsent**: `purpose`, `parent_id`, `student_id`, `tenant_id`, `consent_ts`, `status` ∈ {granted, withdrawn}, `withdrawal_ts?`.
- **DataRetentionPolicy**: `category`, `retention_period`. **ErasureRequest**, **BreachRecord**.
- **Application**: `status` ∈ {submitted, under-review, accepted, rejected, waitlisted, converted}.
- **Exam / ExamComponent / Marks / ReportFormat / ReportCard / Transcript**.
- **Announcement / DeliveryStatus / Message**.
- **TransferCertificate / BonafideCertificate**.

### AuditEvent (shared)

- **AuditEvent**: `tenant_id`, `actor_user_id` (or device_id), `action`, `entity_type`, `entity_id`, `before?`, `after?`, `timestamp`. Append-only, tenant-scoped, written in the operation's transaction.

### Application/State-Machine summary (for transition validation)

The entities below have lifecycles whose transitions must be validated (invalid transitions are rejected with the prior state preserved). The table is a quick reference; the diagrams that follow show each lifecycle visually.

| Entity | States | Notable transitions |
|---|---|---|
| Tenant | active ⇄ suspended | suspend on 30d overdue; reactivate when all overdue paid |
| Invoice | unpaid → partially-paid → paid; unpaid/partially-paid → overdue | payment math drives state |
| FeeAssignment | unpaid → partially-paid → paid (refund can reopen balance) | fee payment / refund |
| OnlinePayment | pending → completed \| failed | callback outcome, idempotent |
| Application | submitted → under-review → {accepted, rejected, waitlisted}; accepted → converted | invalid transitions rejected |
| Enrollment | active → {graduated, withdrawn} | lifecycle transitions |
| OverrideProposal | pending → {approved, rejected} | group-admin decision |

**Tenant** (Req 1.4, 14.2, 14.3) and **Invoice** (Req 13, 14.1) — billing drives both:

```mermaid
stateDiagram-v2
    direction LR
    state Tenant {
        [*] --> active: onboarded
        active --> suspended: invoice overdue 30 days
        suspended --> active: all overdue invoices paid
    }
```

```mermaid
stateDiagram-v2
    direction LR
    [*] --> unpaid: invoice generated
    unpaid --> partially_paid: 0 < payment < balance
    unpaid --> paid: payment == balance
    partially_paid --> paid: payment == balance
    unpaid --> overdue: due date passes
    partially_paid --> overdue: due date passes
    overdue --> paid: balance cleared
    paid --> [*]
```

**FeeAssignment** (Req 15.6, 15.7, 26.10) — a refund can reopen a paid balance:

```mermaid
stateDiagram-v2
    direction LR
    [*] --> unpaid: structure assigned
    unpaid --> partially_paid: 0 < payment < balance
    unpaid --> paid: payment == balance
    partially_paid --> paid: payment == balance
    paid --> partially_paid: refund reopens balance
    paid --> [*]
```

**OnlinePayment** (Req 26.3–26.6) — callbacks are idempotent per Gateway_Transaction_Reference:

```mermaid
stateDiagram-v2
    direction LR
    [*] --> pending: payment initiated
    pending --> completed: callback success
    pending --> failed: callback failure
    pending --> pending: callback pending / duplicate (no-op)
    completed --> [*]
    failed --> [*]
```

**Application** (Req 28) — conversion is gated on the "accepted" state:

```mermaid
stateDiagram-v2
    direction LR
    [*] --> submitted
    submitted --> under_review: begin review
    under_review --> accepted: decide
    under_review --> rejected: decide
    under_review --> waitlisted: decide
    accepted --> converted: convert to Student
    converted --> [*]
    rejected --> [*]
```

**Enrollment** (Req 31) and **OverrideProposal** (Req 22.5–22.7):

```mermaid
stateDiagram-v2
    direction LR
    state Enrollment {
        [*] --> active: enrolled
        active --> graduated: graduate
        active --> withdrawn: withdraw / transfer
        graduated --> [*]
        withdrawn --> [*]
    }
```

```mermaid
stateDiagram-v2
    direction LR
    state OverrideProposal {
        [*] --> pending: campus submits value
        pending --> approved: Group_Admin approves
        pending --> rejected: Group_Admin rejects
    }
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

These properties were derived from the acceptance-criteria prework and consolidated to remove redundancy. Cross-cutting criteria (isolation, authorization, audit) collapse into single master properties so that every functional domain inherits the same guarantee, rather than restating it per feature. Each property is universally quantified and intended to be implemented as a single property-based test running at least 100 iterations.

### Property 1: Tenant isolation of reads, writes, and cross-tenant references

*For any* Platform state populated with records across two or more Tenants, and *for any* request issued under a session bound to Tenant T: every record in the result set has `tenant_id == T`; any reference to a record whose stored `tenant_id != T` is denied with an authorization error; and any record created by the request is persisted with `tenant_id == T` regardless of any client-supplied tenant value.

**Validates: Requirements 2.1, 2.2, 2.3, 11.3, 13.7, 16.3, 16.4, 17.6, 18.2, 19.5, 21.7, 24.3, 24.4, 27.7, 28.7, 32.7, 36.2**

### Property 2: Suspended Tenant access is fully denied

*For any* request issued under a session whose Tenant status is "suspended", the request is denied with a tenant-suspended error and no tenant-scoped data is read or written.

**Validates: Requirements 2.4, 14.2**

### Property 3: Campus scoping narrows strictly within tenant scoping

*For any* Campus-scoped query under session Tenant T with permitted Campus set C, the result set is a subset of T's records AND every returned record's `campus_id` is in C; campus scoping never returns a record outside T.

**Validates: Requirements 16.5, 16.6**

### Property 4: Permission gating matches the permission model

*For any* (Role, action, optional resource) triple, the action is permitted if and only if the effective permission model grants it (role permission, or per-Class grant for an assigned Teacher); a denied action returns an authorization error and produces no state change.

**Validates: Requirements 4.2, 4.3, 8.3, 9.3, 17.7, 21.6, 29.3, 36.3**

### Property 5: Group_Administrator permissions are a superset of Administrator permissions

*For any* action permitted to the Administrator Role within a Tenant, that action is also permitted to the Group_Administrator Role within the same Tenant.

**Validates: Requirements 4.4, 4.5**

### Property 6: Teacher class assignment grants exactly the assigned-class permissions

*For any* Teacher and Class, after the Teacher is assigned to the Class the Teacher has attendance and grading permission for that Class and for no Class to which they are not assigned.

**Validates: Requirements 7.4, 8.3, 9.3**

### Property 7: Audit coverage for every auditable operation

*For any* sequence of auditable operations (authentication, tenant-scoped create/modify/delete, billing/tenant status change, fee event, capture-method attendance, sync outcome, group governance action, payment/refund, application change, lifecycle/certificate, MFA change, import, export, recovery), each operation produces exactly one Audit_Log event in the operating Tenant carrying the action, actor (user or device) identifier, tenant identifier, and timestamp; status-change events additionally carry the previous and new values.

**Validates: Requirements 11.1, 11.2, 14.4, 15.13, 19.6, 20.12, 25.1, 25.2, 25.3, 25.4, 26.12, 28.8, 30.7, 31.7, 34.4, 35.6, 36.4, 33.5**

### Property 8: Platform-wide tenant-name uniqueness

*For any* sequence of tenant onboarding requests, every successfully created Tenant has a Platform-unique `tenant_id`, and a request whose school name equals an existing Tenant's name is rejected with a duplicate-name error without creating a Tenant.

**Validates: Requirements 1.1, 1.3, 1.5**

### Property 9: Within-tenant uniqueness with cross-tenant independence

*For any* uniqueness-constrained value (user email, course code, campus name, fee-structure name, Group_Policy domain), creating a second entity with the same value within the same Tenant is rejected with the corresponding duplicate error, while the same value used in a different Tenant is accepted.

**Validates: Requirements 5.2, 7.2, 15.2, 16.2, 21.4**

### Property 10: Failed-login lockout threshold

*For any* timestamped sequence of authentication attempts, an account is locked for 15 minutes if and only if it accrues 5 consecutive invalid attempts within any 15-minute window; while locked, authentication is denied.

**Validates: Requirements 3.2, 3.3**

### Property 11: Idle session expiry

*For any* session activity timeline, the session is terminated once it has been idle for 30 minutes, and any request on a terminated session is denied.

**Validates: Requirements 3.4, 41.5**

### Property 12: Deactivation terminates all sessions

*For any* User with any number of active sessions, deactivating the User sets status to "inactive" and leaves zero active sessions for that User.

**Validates: Requirements 5.3**

### Property 13: Class roster enrollment invariants

*For any* Class and Student: enrolling a not-yet-enrolled Student into a Class below capacity increases the roster by exactly one and the Student appears on the roster; enrolling into a Class at capacity is rejected (capacity-exceeded) with the roster unchanged; enrolling an already-enrolled Student is rejected (duplicate-enrollment) with the roster unchanged; and enroll followed by withdraw restores the prior roster membership.

**Validates: Requirements 6.2, 6.3, 6.4, 6.5**

### Property 14: Attendance status coverage and value domain

*For any* attendance submission for a Class session, exactly one status from {present, absent, tardy, excused} is recorded for each Student on the roster, and any status outside that set is rejected; updating a status replaces the prior status (no duplicate record) for that Student/session.

**Validates: Requirements 8.1, 8.2, 8.4, 19.1**

### Property 15: Biometric and roster capture validation

*For any* attendance capture: a Biometric_Capture matching an enrolled biometric identifier within the Tenant records status "present" with method "biometric"; a non-matching biometric is rejected (unrecognized-biometric); and a capture referencing a Student not on the Class roster is rejected (not-on-roster), with no record created in the rejected cases.

**Validates: Requirements 19.2, 19.3, 19.4**

### Property 16: Score and marks range enforcement

*For any* score or exam-mark entry, a value within the defined [min, max] range is recorded and a value outside the range is rejected with an out-of-range error and no value stored.

**Validates: Requirements 9.2, 29.4**

### Property 17: Course grade equals the configured grading scheme

*For any* complete set of assessment scores for a Student in a Class, the computed course grade equals the result of applying the Tenant's effective grading scheme to those scores (model-based equivalence).

**Validates: Requirements 9.4**

### Property 18: Live scheduling rejects overlapping assignments

*For any* proposed Class meeting time, the assignment is rejected with a teacher-conflict error if it overlaps an existing meeting time for the same Teacher, and with a student-conflict error if it overlaps an existing meeting time for any enrolled Student; non-overlapping assignments are recorded.

**Validates: Requirements 10.2, 10.3**

### Property 19: Generated timetables are conflict-free, atomic, and deterministic

*For any* set of Classes, Teachers, rooms, and constraints within a Term: if the Scheduling_Service returns a Timetable, then no Teacher, no enrolled Student, and no room is assigned overlapping meeting times; if no satisfying assignment exists it returns an unschedulable result and persists no partial Timetable; and identical inputs always produce an equivalent Timetable result.

**Validates: Requirements 32.1, 32.2, 32.3, 32.4, 32.5, 32.6**

### Property 20: Invoice balance arithmetic and payment validation

*For any* Invoice and any sequence of recorded payments: the outstanding balance equals the amount due minus the sum of accepted payments and is never negative; the status is "paid" when the balance reaches zero, "partially-paid" when reduced but positive, and "unpaid" before any payment; a payment ≤ 0 is rejected (invalid-payment) and a payment greater than the outstanding balance is rejected (overpayment), each leaving the balance unchanged.

**Validates: Requirements 13.1, 13.2, 13.3, 13.4, 13.5, 13.6**

### Property 21: Fee assignment balance arithmetic, validation, and refunds

*For any* Fee_Assignment whose initial outstanding balance equals the sum of assigned Fee_Item amounts, and any sequence of payments and refunds: the outstanding balance equals the sum of items minus accepted payments plus accepted refunds, and is never negative; status is "paid" at zero balance and "partially-paid" while positive after a payment; a payment ≤ 0 (invalid-fee-payment) or greater than the outstanding balance (fee-overpayment) is rejected with the balance unchanged; and a refund with amount in (0, original payment amount] increases the balance by the refund amount while a refund exceeding the original payment is rejected (invalid-refund-amount).

**Validates: Requirements 15.5, 15.6, 15.7, 15.8, 15.9, 26.10, 26.11**

### Property 22: Fee item amount validation and receipt generation

*For any* Fee_Item, an amount ≤ 0 is rejected (invalid-fee-amount); and *for any* recorded Fee_Payment, a Receipt is generated associated with the Student, the payment amount, and the payment timestamp.

**Validates: Requirements 15.4, 15.10**

### Property 23: Fee reminder generation on overdue items

*For any* Fee_Item whose due date has passed while the related Fee_Assignment outstanding balance is greater than zero, a fee reminder is generated for the associated Parent and Student.

**Validates: Requirements 15.12**

### Property 24: Subscription plan invariants and limit enforcement

*For any* Tenant, exactly one active Subscription_Plan is associated at any time; a plan change takes effect at the next Billing_Period start with the current plan retained until then; creating or reactivating a User that would push the active User count above the plan maximum is rejected (plan-limit-exceeded) with the count unchanged; and a downgrade to a plan whose maximum is below the current active User count is rejected (plan-downgrade-not-allowed) with the current plan retained.

**Validates: Requirements 12.1, 12.2, 12.3, 12.5**

### Property 25: Tenant payment-status lifecycle

*For any* Tenant and invoice timeline: an unpaid (or partially-paid) Invoice whose due date passes becomes "overdue"; a Tenant with an Invoice overdue for 30 consecutive days becomes "suspended"; and a suspended Tenant becomes "active" once every overdue Invoice reaches "paid".

**Validates: Requirements 14.1, 14.2, 14.3**

### Property 26: Deterministic Group_Policy effective-value resolution

*For any* Group_Policy and Campus, `resolveEffectiveValue` is a total, deterministic function: it returns the headquarters value for a locked policy, a valid Campus value when one exists for a guardrails or approval policy (otherwise the headquarters default), and the Campus's own value for a local policy with no headquarters value applied.

**Validates: Requirements 22.1, 22.8, 22.9**

### Property 27: Guardrails constraint enforcement

*For any* guardrails-mode Group_Policy and a Campus-submitted value, the value is recorded as the Campus's effective value if and only if it satisfies the Policy_Constraint (range or allow-list); a violating value is rejected (guardrail-violation) with the prior effective value unchanged.

**Validates: Requirements 21.5, 22.3, 22.4**

### Property 28: Locked-policy submission rejection

*For any* locked-mode Group_Policy, a Campus value submission is rejected (policy-locked) and the effective value for every Campus remains the headquarters value.

**Validates: Requirements 22.1, 22.2**

### Property 29: Approval-mode override workflow

*For any* approval-mode Group_Policy, a Campus submission creates an Override_Proposal in "pending" status and the prior effective value is retained; approving the proposal sets the Campus's effective value to the proposed value and the proposal to "approved"; rejecting it leaves the effective value unchanged and the proposal "rejected".

**Validates: Requirements 22.5, 22.6, 22.7**

### Property 30: Policy change is forward-only unless explicitly confirmed retroactive

*For any* Group_Policy value change: without explicit retroactive confirmation, existing grade and Fee_Payment records are unchanged and only records/periods created after the change use the new value; with explicit confirmation, the change is applied to the identified existing records and the retroactive application is audited.

**Validates: Requirements 23.1, 23.2, 23.3, 23.4**

### Property 31: Consolidated and campus-scoped reporting aggregation

*For any* Tenant dataset, a consolidated rollup report equals the aggregation of results across all Campuses within the Tenant, and a single-Campus report equals the aggregation restricted to that Campus's records within the Tenant.

**Validates: Requirements 24.1, 24.2**

### Property 32: Offline record serialization round-trip

*For any* Offline_Record, serializing it for local persistence and then deserializing it preserves the originating User identifier, device identifier, tenant identifier, capture timestamp, and payload.

**Validates: Requirements 20.1, 20.2, 20.3**

### Property 33: Sync isolation, authorization, and suspension gating

*For any* received Offline_Record under an authenticated session: the record is applied only if its tenant identifier matches the session Tenant (otherwise cross-tenant-sync error), the session Tenant is not suspended (otherwise tenant-suspended error), and the originating User's Role permits the corresponding action (otherwise authorization error); applied records are tagged with the session tenant identifier.

**Validates: Requirements 20.4, 20.5, 20.6, 20.7**

### Property 34: Sync conflict classification and server-biased resolution

*For any* received Offline_Record targeting a server record: if the server record's last modification time is after the Offline_Record's capture timestamp, the record is classified as a Sync_Conflict, the server record is retained, the Offline_Record is rejected, and the conflict is flagged for review; otherwise the Offline_Record is applied as the current value of the server record.

**Validates: Requirements 20.8, 20.9, 20.10**

### Property 35: Essential data prioritization in Low_Bandwidth_Mode

*For any* batch of Offline_Records synchronized while Low_Bandwidth_Mode is enabled, every record classified as Essential_Data is synchronized before any non-essential record for that Mobile_Client.

**Validates: Requirements 20.11**

### Property 36: Notification targeting and tenant-bound delivery

*For any* qualifying event (a Student marked absent or tardy, a posted grade, a generated fee reminder, or a published announcement), a push notification is issued to exactly the linked/targeted Users within the originating Tenant; a notification is withheld from any device not registered to a User within that Tenant.

**Validates: Requirements 18.4, 18.5, 18.6, 18.7, 18.8**

### Property 37: At-risk indicator equals the threshold function

*For any* Student attendance and grading data and Tenant-configured thresholds, the At_Risk_Indicator is "at-risk" if and only if the Student's attendance rate or computed grade falls below the configured thresholds; recomputation on unchanged data yields the same indicator (idempotent).

**Validates: Requirements 17.1, 17.2**

### Property 38: Online payment callback state transitions and idempotency

*For any* Online_Payment and Payment_Callback: an initiation against a Fee_Assignment with outstanding balance ≤ 0 is rejected (no-outstanding-balance); a "success" callback records a Fee_Payment, generates a Receipt tied to the Gateway_Transaction_Reference, and sets the Online_Payment to "completed"; a "failure" callback sets it to "failed" with the balance unchanged; a "pending" callback leaves it "pending" with the balance unchanged; applying any number of repeated callbacks with the same Gateway_Transaction_Reference yields the same final state and balance as applying it once; a callback whose reference matches no Online_Payment in the Tenant is rejected (unknown-transaction); and a callback whose tenant or Student does not match the referenced Online_Payment is rejected (cross-tenant-payment).

**Validates: Requirements 26.2, 26.3, 26.4, 26.5, 26.6, 26.7, 26.8**

### Property 39: Reconciliation matches transactions by gateway reference within tenant

*For any* set of Payment_Gateway transactions and recorded Fee_Payments within a Tenant, the Reconciliation_Record pairs exactly those sharing a Gateway_Transaction_Reference and reports unmatched items on either side.

**Validates: Requirements 26.9**

### Property 40: Consent grant/withdraw lifecycle

*For any* Parental_Consent, granting records the purpose, consenting Parent, Student, tenant, and consent timestamp; a subsequent withdrawal sets status to "withdrawn" and records the withdrawal timestamp while preserving the original grant fields.

**Validates: Requirements 27.1, 27.2**

### Property 41: Retention eligibility and erasure partitioning

*For any* dataset with mixed retention status: a record whose retention period has elapsed is marked eligible for deletion; and an Erasure_Request deletes exactly the data not under an unexpired legal-retention obligation, retains the legally held data, and returns a partial-erasure-retained notice identifying the retained categories when any data is retained.

**Validates: Requirements 27.4, 27.5, 27.6**

### Property 42: Application status-transition validity and conversion gate

*For any* Application status and attempted transition, the transition succeeds if and only if it is permitted from the current status (submitted → under-review → {accepted, rejected, waitlisted}; accepted → converted), otherwise it is rejected (invalid-application-transition) with status unchanged; conversion succeeds only when the status is "accepted" (creating a Student enrollment and setting "converted"), otherwise it is rejected (applicant-not-accepted).

**Validates: Requirements 28.1, 28.2, 28.3, 28.4, 28.5, 28.6**

### Property 43: Student lifecycle transitions are valid and non-destructive

*For any* Student enrollment status and attempted lifecycle transition, the transition succeeds only if permitted from the current status (otherwise invalid-lifecycle-transition with status unchanged); promotion creates a next-term enrollment while leaving prior enrollment records unchanged; and withdrawal/transfer sets status to "withdrawn" and removes the Student from all active Class rosters.

**Validates: Requirements 31.1, 31.3, 31.6**

### Property 44: Transcript aggregates recorded marks

*For any* set of recorded Exam marks across requested Academic_Terms, the generated Transcript equals the aggregation of those recorded marks for the Student within the Tenant.

**Validates: Requirements 29.7**

### Property 45: Announcement delivery-status coverage

*For any* Announcement delivered to its targeted Users, a delivery status is recorded for each targeted User; addressing a target or message recipient outside the author's Tenant is rejected (cross-tenant-recipient).

**Validates: Requirements 30.3, 30.6**

### Property 46: Recovery token single-use and validity

*For any* Recovery_Token, its expiry is no later than 30 minutes after issuance; a credential reset succeeds at most once and only when the token is valid, unexpired, and unused (marking it used and terminating the User's active sessions); any expired, used, or unrecognized token is rejected (invalid-recovery-token); and account recovery for an unregistered email returns an identical generic response that does not disclose registration.

**Validates: Requirements 33.2, 33.3, 33.4, 33.5, 33.6**

### Property 47: MFA gating

*For any* User for whom MFA is enabled or required by role policy, an authenticated session is established only when a valid MFA_Factor accompanies valid primary credentials; valid primary credentials with an invalid factor are denied (multi-factor-authentication-failed).

**Validates: Requirements 34.1, 34.2, 34.3**

### Property 48: Bulk import partitions rows into created and failed

*For any* Import_File of mixed valid and invalid rows, the set of created records corresponds exactly to the valid rows and the set of row-level errors corresponds exactly to the invalid rows (disjoint and covering the input); and if creating Users would exceed the Subscription_Plan maximum, creation stops at the limit with no further User records created and a plan-limit-exceeded result.

**Validates: Requirements 35.1, 35.2, 35.3, 35.4, 35.5**

### Property 49: Credential storage is a salted, irreversible one-way hash

*For any* credential, the stored value is not the plaintext, verification succeeds for the correct credential and fails for an incorrect one, and hashing the same credential twice produces different stored values (distinct salts).

**Validates: Requirements 41.3**

### Property 50: Session tokens are tenant-bound with valid expiry

*For any* issued session token, decoding it yields the issuing Tenant and an expiry consistent with the session rules; an expired, revoked, or unrecognized token is denied with an authentication error.

**Validates: Requirements 41.4, 41.5**

### Property 51: Tenant-scoped writes are atomic under transient failure

*For any* tenant-scoped write interrupted by a transient internal failure, the resulting state is either the write fully applied or fully unapplied — never a partial application.

**Validates: Requirements 39.3**

### Property 52: Backup/restore preserves tenant association

*For any* multi-tenant dataset, backing it up and restoring it preserves every restored record's tenant association (`tenant_id` unchanged), maintaining the isolation boundary of Requirement 2.

**Validates: Requirements 40.5**

### Property 53: Localization rendering selection and round-trips

*For any* User and content, content renders in the User's selected supported language or the Tenant's configured default when no preference is set; *for any* timestamp, rendering uses the Tenant's configured timezone and converting to and from that timezone preserves the instant; and *for any* monetary amount stored in minor units, rendering in the Tenant's configured currency and parsing back preserves the amount.

**Validates: Requirements 42.1, 42.2, 42.3, 42.4**

## Error Handling

Error handling is uniform across services so that clients (web, mobile, gateway, sync) receive consistent, tenant-safe responses.

### Error categories and responses

| Category | Examples (requirement) | Response |
|---|---|---|
| Authentication | invalid credentials (3.2), MFA failed (34.3), expired/revoked token (41.5), invalid recovery token (33.4) | Authentication error; generic, non-disclosing messages (33.6) |
| Authorization | role lacks permission (4.3), unassigned teacher (8.3/9.3/17.7/29.3), non-group-admin policy edit (21.6), non-admin export (36.3) | Authorization error; no state change |
| Isolation | cross-tenant access (2.2), suspended tenant (2.4), cross-tenant campus (16.4/24.4), cross-tenant payment (26.8), cross-tenant recipient (30.6), cross-tenant sync (20.5) | Authorization/tenant-suspended/cross-tenant error; request blocked before domain logic |
| Validation / domain | duplicate name/email/code (1.3, 5.2, 7.2, 15.2, 16.2, 21.4), out-of-range score/marks (9.2, 29.4), invalid/overpayment (13.5/13.6, 15.8/15.9, 26.11), capacity/duplicate enrollment (6.3/6.4), guardrail violation (22.4), invalid transitions (28.4, 31.6), unrecognized/not-on-roster (19.3/19.4) | Specific named error; operation rejected with prior state preserved |
| Conflict | sync conflict (20.9), scheduling conflict (10.2/10.3), unschedulable (32.5) | Reject conflicting write, retain authoritative state, flag for review where applicable |
| Idempotency | duplicate payment callbacks (26.6) | Apply once; subsequent duplicates are no-ops returning the settled state |
| Transient/system | internal failure (39.3), degraded non-core dependency (39.2) | Roll back partial writes (atomicity); return degraded-service indicator for non-core features while core operations continue |

### Principles

- **Fail closed on isolation and authorization.** Any ambiguity about tenant or permission results in denial, never in returning data.
- **Reject, don't mutate.** Validation failures leave the prior state intact (balances, rosters, statuses, effective policy values).
- **Atomic writes.** Domain operation and its audit record commit together; a failure in either rolls back both (supports Property 51 and Req 39.3).
- **Non-disclosing messages.** Account-recovery and authentication responses never reveal whether an email is registered (Req 33.6).
- **Idempotent external callbacks.** Gateway callbacks are deduplicated by `Gateway_Transaction_Reference` so retries are safe (Req 26.6).

## Testing Strategy

The Platform uses a dual approach: **property-based tests** for universal correctness and **example/integration/smoke tests** for concrete behaviors, infrastructure, and configuration.

### Property-Based Testing

PBT applies broadly here because the core decision logic (financial arithmetic, policy resolution, state machines, sync conflict resolution, isolation/authorization gating, scheduling constraints) is pure and input-varying. Implementation rules:

- **Library:** Use the target language's established PBT library (e.g., fast-check for TypeScript, Hypothesis for Python, jqwik/QuickTheories for the JVM, proptest for Rust). Do **not** implement property testing from scratch.
- **Iterations:** Each property test runs a minimum of **100 iterations**.
- **One test per property:** Implement each of the 53 correctness properties as a single property-based test.
- **Tagging:** Tag each test with a comment referencing its design property, in the format:
  `Feature: multi-tenant-school-management, Property {number}: {property_text}`
- **Generators:** Build reusable generators for the core domain types — multi-tenant datasets (so isolation properties can always produce cross-tenant data), Users/Roles, Classes/rosters, score/mark ranges, payment/refund sequences, Group_Policies in all four modes with constraints, Offline_Records with server/capture timestamp pairs, timetable inputs, and application/lifecycle status pairs. Generators must cover edge cases identified in prework: empty/whitespace inputs, boundary amounts (0, exact balance, balance+1), timestamp ties (server == capture), single-Campus tenants, and mixed essential/non-essential sync batches.
- **Pure-core isolation:** Where logic depends on I/O (DB, gateway, notifications), test the pure decision function directly and use mocks/in-memory fakes so 100+ iterations remain cheap. The isolation choke point and audit writes are tested against an in-memory repository that records tenant context.

### Example-Based Unit Tests

For the criteria classified as EXAMPLE (e.g., 1.2/1.4/1.6 onboarding post-conditions, 5.1/5.4 user create/link, 7.1/7.3 course/class creation, 12.4 subscription read, 26.1 payment initiation, report-card/certificate generation), write focused unit tests with representative inputs. Keep these minimal — property tests cover input breadth; examples document specific expected behaviors and integration points.

### Integration and Smoke Tests

PBT is **not** used for the following; use the indicated alternatives:

- **Performance & scalability (Req 37, 38):** Load tests measuring p95 read/write latencies under representative concurrency and dataset scale; verify isolation holds at scale (the isolation guarantee itself is covered by Property 1).
- **Availability & DR (Req 39.1/39.2, 40.1–40.4):** Operational integration tests and disaster-recovery drills (backup cadence, retention, RPO/RTO); fault-injection tests for degraded-service behavior. (Atomicity 39.3 and tenant-preserving restore 40.5 are covered by Properties 51 and 52.)
- **Encryption configuration (Req 41.1, 41.2):** Smoke/configuration checks verifying TLS and at-rest encryption are enabled.
- **Accessibility (Req 43):** Automated a11y scans (axe) plus manual assistive-technology testing and expert review; full WCAG 2.1 AA validation requires manual testing and cannot be fully automated.
- **Payment gateway (Req 26 integration):** Contract/integration tests against the gateway adapter with 1–3 representative transactions; the pure callback/idempotency logic is covered by Property 38.

### Coverage Traceability

All **248 acceptance criteria** across the 43 requirements are accounted for by exactly one of three test paths. The split below was verified by extracting every criterion from `requirements.md` and every `Validates:` tag from this document.

**1. Correctness properties (186 criteria).** Covered by the 53 properties above via their `Validates:` tags. The consolidated master properties deliberately validate criteria across many requirements at once — isolation reads/writes → Property 1, audit → Property 7, authorization → Properties 4/5 — so the cross-cutting guarantees hold for every domain rather than being re-verified piecemeal.

**2. Example-based unit tests (46 criteria).** Happy-path creation/read post-conditions whose behavior is a single expected output, not an input-varying invariant. Property tests cover input breadth; these document the specific expected result:

> 1.2, 1.4, 1.6, 3.1, 4.1, 5.1, 5.4, 6.1, 7.1, 7.3, 8.5, 9.1, 9.5, 10.1, 10.4, 12.4, 15.1, 15.3, 15.11, 16.1, 16.7, 17.3, 17.4, 17.5, 18.1, 18.3, 21.1, 21.2, 21.3, 26.1, 27.3, 27.8, 29.1, 29.2, 29.5, 29.6, 29.8, 30.1, 30.2, 30.4, 30.5, 31.2, 31.4, 31.5, 33.1, 36.1

**3. Integration and smoke tests (16 criteria).** Non-functional and infrastructure criteria that cannot be unit-property-tested (latency, scale, availability, backup/DR cadence, encryption configuration, accessibility):

> 37.1, 37.2, 37.3, 38.1, 38.2, 38.3, 39.1, 39.2, 40.1, 40.2, 40.3, 40.4, 41.1, 41.2, 43.1, 43.2

186 + 46 + 16 = 248. Every criterion is covered, and no property references a criterion that does not exist in `requirements.md`.
