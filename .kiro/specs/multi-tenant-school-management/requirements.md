# Requirements Document

## Introduction

The Multi-Tenant School Management System is a shared platform that hosts multiple schools (tenants) while keeping each school's data and operations strictly isolated from every other school. The system supports the core operational needs of a school: onboarding schools, managing users across roles (administrator, teacher, student, parent), enrolling students, organizing classes and courses, recording attendance, managing grades, and scheduling. A single Tenant may operate multiple Campuses (branches), with users, students, classes, and reporting scoped to a Campus while all Campuses remain within the Tenant's isolated data boundary. A Tenant represents a school Group (headquarters) and remains the sole data-isolation and billing boundary; Campuses are children within that Tenant, and a single independent school is simply a Tenant with one Campus. To serve multi-school groups and chains, the Platform provides a Group / Central Administration control model in which a Group_Administrator governs selected operational domains across all Campuses within the Tenant through Group_Policies, each carrying an inheritance mode that determines how much control individual Campuses retain. This group control is strictly additive within the existing Tenant isolation boundary and does not alter cross-Tenant isolation semantics. The Group_Administrator also views consolidated, cross-Campus reporting within the Tenant. The Platform also bills each Tenant through subscription plans and uses payment status to govern Tenant access (platform-to-tenant billing). Separately, each school charges its own students and parents through school fee management (school-to-student billing), including fee structures, fee assignment, payment recording, receipts, and reminders. The Platform additionally provides data-driven insights such as at-risk student detection and attendance and academic performance analytics, mobile access and push notifications for parents, students, and teachers, and flexible attendance capture methods including biometric capture. To serve schools in environments with intermittent or constrained connectivity, the Platform also supports an offline-first, low-bandwidth mode in which a Mobile_Client can capture core operational data (attendance, grade entry, and fee payment collection) while offline and synchronize that data to the Platform when connectivity is restored, with tenant isolation, authorization, conflict resolution, and audit logging enforced at sync time. Because the Platform targets schools in India and South Asia first, it additionally supports online fee payment through a payment gateway (for example UPI, card, and netbanking via a gateway-agnostic integration), data protection and compliance aligned with the Digital Personal Data Protection (DPDP) framework, an admissions and enrollment funnel, examinations and board-format report cards (for boards such as CBSE, ICSE, and state boards), communication and announcements, student lifecycle transitions including transfer and bonafide certificates, automated timetable generation, account recovery, multi-factor authentication, bulk import, and tenant data export and portability. All of these capabilities operate strictly within the existing per-Tenant data-isolation boundary. This document defines the functional and quality requirements for the Platform, including a dedicated set of non-functional and quality requirements.

## Glossary

- **Platform**: The overall multi-tenant software system that hosts all tenants.
- **Tenant**: A single school organization that subscribes to the Platform. Each Tenant has an isolated data boundary.
- **Tenant_Manager**: The Platform component responsible for tenant onboarding, configuration, and lifecycle.
- **Isolation_Guard**: The Platform component that enforces data isolation between Tenants on every data access.
- **User**: Any individual with credentials to access the Platform within a single Tenant.
- **Identity_Service**: The Platform component responsible for authentication and session management.
- **Authorization_Service**: The Platform component responsible for evaluating role-based permissions.
- **Administrator**: A User role with management authority over a single Tenant's configuration, users, and academic data.
- **Teacher**: A User role responsible for instructing courses, recording attendance, and entering grades.
- **Student**: A User role enrolled in a Tenant who attends courses and receives grades.
- **Parent**: A User role linked to one or more Students who may view that Student's academic information.
- **Enrollment_Service**: The Platform component that manages Student enrollment in a Tenant and in courses.
- **Course**: A subject of instruction offered by a Tenant (for example, "Algebra I").
- **Class**: A scheduled section of a Course with an assigned Teacher and a roster of Students.
- **Attendance_Service**: The Platform component that records and reports Student attendance per Class session.
- **Grading_Service**: The Platform component that records assessment scores and computes Student grades.
- **Scheduling_Service**: The Platform component that manages Class meeting times and detects scheduling conflicts.
- **Academic_Term**: A defined period (for example, a semester) within which Classes are offered.
- **Role**: A named set of permissions assigned to a User (Group_Administrator, Administrator, Teacher, Student, or Parent).
- **Audit_Log**: A record of security-relevant and data-modification events within a Tenant.
- **Billing_Service**: The Platform component that manages Tenant subscriptions, invoices, payments, and payment-driven Tenant status changes.
- **Subscription**: A Tenant's active agreement to a Subscription_Plan covering recurring Billing_Periods.
- **Subscription_Plan**: A named tier that defines a recurring price and usage limits, including a maximum number of active Users, available to a Tenant.
- **Billing_Period**: The recurring interval (for example, one month) for which a Tenant is invoiced.
- **Invoice**: A billing statement issued to a Tenant for a single Billing_Period, with an amount due and a due date.
- **Campus**: A physical branch or location operated by a Tenant. A Tenant has one or more Campuses, and Campus-scoped records belong to exactly one Campus within that Tenant.
- **Campus_Manager**: The Platform component responsible for creating and managing Campuses within a Tenant and associating Users, Students, and Classes with a Campus.
- **Group**: A school Group represented by a single Tenant acting as headquarters (HQ) over one or more Campuses. The Group and the Tenant share the same identity and the same data-isolation and billing boundary; "Group" denotes the Tenant when viewed as the governing parent of its Campuses.
- **Group_Administrator**: A User Role positioned above campus Administrators that manages Group_Policies, views consolidated data across all Campuses within the Tenant, and approves or rejects Override_Proposals for approval-mode Group_Policies. A Group_Administrator's authority is confined to a single Tenant.
- **Group_Policy_Service**: The Platform component responsible for defining Group_Policies, evaluating Inheritance_Modes, validating Campus values and Override_Proposals, resolving the effective value for a Campus, and propagating Group_Policy changes within a Tenant.
- **Policy_Domain**: A governable operational domain that a Group_Policy may control, drawn from the set {grading scheme, academic calendar/terms, fee structures, attendance rules, role definitions, branding, data/compliance settings}.
- **Group_Policy**: A Tenant-level configuration, defined by the Group_Administrator for exactly one Policy_Domain, that governs how that Policy_Domain's value is set and applied across the Tenant's Campuses. Each Group_Policy is assigned exactly one Inheritance_Mode.
- **Inheritance_Mode**: The control mode assigned to a Group_Policy, drawn from the set {locked, guardrails, approval, local}, that determines whether a Campus may set its own value and under what constraints. In locked mode the HQ value applies and Campuses cannot change it; in guardrails mode HQ sets a default and constraints (a range or allow-list) within which a Campus may set its own value; in approval mode a Campus may propose a value that takes effect only after Group_Administrator approval; in local mode each Campus owns the value entirely and HQ does not set it.
- **Override_Proposal**: A Campus-originated request to set a Campus-specific value for a Group_Policy in approval mode, which takes effect only after the Group_Administrator approves it.
- **Policy_Constraint**: The range or allow-list defined by the Group_Administrator for a guardrails-mode Group_Policy that bounds the values a Campus may set.
- **Fee_Service**: The Platform component that manages school-to-student fee structures, fee assignments, fee payments, receipts, outstanding balances, and fee reminders within a Tenant. Distinct from the Billing_Service, which handles platform-to-tenant subscription billing.
- **Fee_Structure**: A named, Tenant-defined collection of Fee_Items that may be assigned to Students (for example, "Grade 9 Annual Fees").
- **Fee_Item**: A single chargeable line within a Fee_Structure, defined as recurring or one-time, with an amount and a due date.
- **Fee_Assignment**: The association of a Fee_Structure (or specific Fee_Items) with a Student, producing an amount owed by that Student.
- **Fee_Payment**: A payment recorded against a Student's Fee_Assignment by or on behalf of a Parent or Student.
- **Receipt**: A document issued to a Parent or Student confirming a recorded Fee_Payment.
- **Insights_Service**: The Platform component that analyzes attendance and grading data to produce analytics, trends, at-risk Student detection, and recommendations for Administrators and Teachers.
- **At_Risk_Indicator**: A computed flag indicating that a Student meets Tenant-configured thresholds for attendance and academic performance that warrant attention.
- **Notification_Service**: The Platform component that delivers push notifications and serves mobile-access requests for Parents, Students, and Teachers.
- **Mobile_Client**: A Parent, Student, or Teacher application that accesses Tenant-scoped data and notifications through the Platform's mobile access interface.
- **Capture_Method**: The means by which an attendance status is recorded for a Class session, drawn from the set {manual, biometric, card, mobile}.
- **Biometric_Capture**: An attendance Capture_Method that records attendance based on a Student's enrolled biometric identifier.
- **Sync_Service**: The Platform component that receives, validates, and applies Offline_Records captured by a Mobile_Client when connectivity is restored, and that resolves Sync_Conflicts.
- **Offline_Record**: A single operational record (an attendance status, a grade entry, or a Fee_Payment) captured and persisted locally by a Mobile_Client while offline, carrying the originating User identifier, device identifier, tenant identifier, and a capture timestamp.
- **Sync_Conflict**: A condition in which an Offline_Record targets a server record that was modified on the Platform after the Offline_Record's capture timestamp.
- **Low_Bandwidth_Mode**: A degraded synchronization mode in which the Sync_Service prioritizes Offline_Records classified as essential ahead of non-essential data.
- **Essential_Data**: The classification of Offline_Records covering attendance statuses, grade entries, and Fee_Payments, which the Sync_Service synchronizes ahead of non-essential data in Low_Bandwidth_Mode.

## Requirements

### Requirement 1: Tenant Onboarding

**User Story:** As a Platform operator, I want to onboard new schools as isolated tenants, so that each school can use the Platform with its own data and configuration.

#### Acceptance Criteria

1. WHEN a Platform operator submits a new tenant request with a unique school name and a primary Administrator email, THE Tenant_Manager SHALL create a Tenant with a unique tenant identifier.
2. WHEN a Tenant is created, THE Tenant_Manager SHALL provision an initial Administrator account associated with that Tenant.
3. IF a tenant request specifies a school name that already exists on the Platform, THEN THE Tenant_Manager SHALL reject the request and return a duplicate-name error.
4. WHEN a Tenant is created, THE Tenant_Manager SHALL set the Tenant status to "active".
5. THE Tenant_Manager SHALL assign each Tenant a tenant identifier that is unique across the Platform.
6. WHEN a Tenant is created, THE Tenant_Manager SHALL associate the Tenant with the Subscription_Plan selected in the tenant request.

### Requirement 2: Tenant Data Isolation

**User Story:** As a school Administrator, I want my school's data isolated from other schools, so that no other tenant can access or modify my school's information.

#### Acceptance Criteria

1. WHEN a User requests any tenant-scoped data, THE Isolation_Guard SHALL restrict the result set to records belonging to the requesting User's Tenant.
2. IF a User attempts to access a record belonging to a different Tenant, THEN THE Isolation_Guard SHALL deny the request and return an authorization error.
3. WHEN a data record is created by a User, THE Isolation_Guard SHALL associate the record with the requesting User's tenant identifier.
4. WHILE a Tenant status is "suspended", THE Isolation_Guard SHALL deny all data access requests from that Tenant's Users and return a tenant-suspended error.

### Requirement 3: User Authentication

**User Story:** As a User, I want to authenticate securely, so that only authorized people can access my school's data.

#### Acceptance Criteria

1. WHEN a User submits valid credentials, THE Identity_Service SHALL establish an authenticated session scoped to that User's Tenant.
2. IF a User submits invalid credentials, THEN THE Identity_Service SHALL deny access and return an authentication error.
3. IF a User submits invalid credentials 5 consecutive times within 15 minutes, THEN THE Identity_Service SHALL lock the account for 15 minutes.
4. WHEN an authenticated session is idle for 30 minutes, THE Identity_Service SHALL terminate the session.

### Requirement 4: Role-Based Authorization

**User Story:** As a school Administrator, I want users to have role-appropriate permissions, so that people can only perform actions allowed by their role.

#### Acceptance Criteria

1. WHEN a User is created, THE Authorization_Service SHALL assign the User exactly one Role from the set {Group_Administrator, Administrator, Teacher, Student, Parent}.
2. WHEN a User requests an action, THE Authorization_Service SHALL permit the action only if the User's Role includes the required permission.
3. IF a User requests an action that the User's Role does not permit, THEN THE Authorization_Service SHALL deny the action and return an authorization error.
4. WHERE a User holds the Administrator Role, THE Authorization_Service SHALL permit management of Users, Courses, Classes, and Tenant configuration within that User's Tenant.
5. WHERE a User holds the Group_Administrator Role, THE Authorization_Service SHALL permit management of Group_Policies and viewing of consolidated data across all Campuses within that User's Tenant, in addition to the permissions granted to the Administrator Role within that User's Tenant.

### Requirement 5: User Management

**User Story:** As a school Administrator, I want to manage user accounts within my school, so that staff, students, and parents can access the Platform appropriately.

#### Acceptance Criteria

1. WHEN an Administrator submits a new user request with a unique email and a Role, THE Identity_Service SHALL create a User associated with the Administrator's Tenant.
2. IF an Administrator submits a user request with an email that already exists within the same Tenant, THEN THE Identity_Service SHALL reject the request and return a duplicate-email error.
3. WHEN an Administrator deactivates a User, THE Identity_Service SHALL set the User status to "inactive" and terminate active sessions for that User.
4. WHEN a Parent account is linked to a Student, THE Identity_Service SHALL record the Parent-Student relationship within the Tenant.

### Requirement 6: Student Enrollment

**User Story:** As a school Administrator, I want to enroll students in my school and its courses, so that students can participate in academic activities.

#### Acceptance Criteria

1. WHEN an Administrator enrolls a Student in the Tenant, THE Enrollment_Service SHALL create a Student enrollment record associated with the Tenant and the current Academic_Term.
2. WHEN an Administrator enrolls a Student in a Class, THE Enrollment_Service SHALL add the Student to the Class roster.
3. IF an Administrator enrolls a Student in a Class whose roster has reached its capacity, THEN THE Enrollment_Service SHALL reject the enrollment and return a capacity-exceeded error.
4. IF an Administrator enrolls a Student in a Class in which the Student is already enrolled, THEN THE Enrollment_Service SHALL reject the enrollment and return a duplicate-enrollment error.
5. WHEN an Administrator withdraws a Student from a Class, THE Enrollment_Service SHALL remove the Student from the Class roster.

### Requirement 7: Course and Class Management

**User Story:** As a school Administrator, I want to define courses and class sections, so that the school's curriculum is organized and taught.

#### Acceptance Criteria

1. WHEN an Administrator creates a Course with a unique course code, THE Enrollment_Service SHALL create a Course associated with the Tenant.
2. IF an Administrator creates a Course with a course code that already exists within the same Tenant, THEN THE Enrollment_Service SHALL reject the request and return a duplicate-course-code error.
3. WHEN an Administrator creates a Class for a Course, THE Enrollment_Service SHALL associate the Class with the Course, an Academic_Term, and an assigned Teacher.
4. WHEN an Administrator assigns a Teacher to a Class, THE Authorization_Service SHALL grant that Teacher attendance and grading permissions for that Class.

### Requirement 8: Attendance Recording

**User Story:** As a Teacher, I want to record student attendance for my class sessions, so that the school has an accurate attendance record.

#### Acceptance Criteria

1. WHEN a Teacher submits attendance for a Class session, THE Attendance_Service SHALL record an attendance status for each Student on the Class roster.
2. THE Attendance_Service SHALL restrict each attendance status to the set {present, absent, tardy, excused}.
3. IF a Teacher submits attendance for a Class to which that Teacher is not assigned, THEN THE Attendance_Service SHALL deny the submission and return an authorization error.
4. WHEN a Teacher updates a previously recorded attendance status, THE Attendance_Service SHALL replace the prior status and record the change in the Audit_Log.
5. WHEN an Administrator requests an attendance report for a Student, THE Attendance_Service SHALL return the Student's attendance records for the requested Academic_Term.

### Requirement 9: Grading

**User Story:** As a Teacher, I want to record grades for assessments, so that students and parents can see academic performance.

#### Acceptance Criteria

1. WHEN a Teacher enters a score for a Student on an assessment, THE Grading_Service SHALL record the score associated with the Student, the Class, and the assessment.
2. IF a Teacher enters a score outside the assessment's defined minimum and maximum range, THEN THE Grading_Service SHALL reject the score and return an out-of-range error.
3. IF a Teacher enters a grade for a Class to which that Teacher is not assigned, THEN THE Grading_Service SHALL deny the entry and return an authorization error.
4. WHEN all assessment scores for a Student in a Class are recorded, THE Grading_Service SHALL compute the Student's course grade using the Tenant's configured grading scheme.
5. WHEN a Parent requests grades for a linked Student, THE Grading_Service SHALL return the Student's grades for the requested Academic_Term.

### Requirement 10: Scheduling

**User Story:** As a school Administrator, I want to schedule class meeting times, so that students and teachers know when and where classes occur.

#### Acceptance Criteria

1. WHEN an Administrator assigns a meeting time to a Class, THE Scheduling_Service SHALL record the Class meeting time within the Academic_Term.
2. IF an Administrator assigns a meeting time that overlaps an existing meeting time for the same Teacher, THEN THE Scheduling_Service SHALL reject the assignment and return a teacher-conflict error.
3. IF an Administrator assigns a meeting time that overlaps an existing meeting time for an enrolled Student, THEN THE Scheduling_Service SHALL reject the assignment and return a student-conflict error.
4. WHEN a User requests a schedule, THE Scheduling_Service SHALL return the Class meeting times associated with that User for the requested Academic_Term.

### Requirement 11: Audit Logging

**User Story:** As a school Administrator, I want security and data changes recorded, so that I can review what happened within my school.

#### Acceptance Criteria

1. WHEN a User authenticates, THE Audit_Log SHALL record the authentication event with the User identifier, tenant identifier, and timestamp.
2. WHEN a User creates, modifies, or deletes a tenant-scoped record, THE Audit_Log SHALL record the action, the User identifier, and the timestamp.
3. WHEN an Administrator requests audit records, THE Audit_Log SHALL return only audit records belonging to the Administrator's Tenant.

### Requirement 12: Subscription Management

**User Story:** As a Platform operator, I want each tenant tied to a subscription plan with usage limits, so that tenants are billed correctly and stay within their plan boundaries.

#### Acceptance Criteria

1. THE Billing_Service SHALL associate each Tenant with exactly one active Subscription_Plan at any time.
2. WHEN an Administrator submits a Subscription_Plan change request for the Tenant, THE Billing_Service SHALL apply the new Subscription_Plan effective at the start of the Tenant's next Billing_Period and retain the current Subscription_Plan until that start.
3. IF creating or reactivating a User would cause the count of active Users in the Tenant to exceed the Tenant's current Subscription_Plan maximum active User limit, THEN THE Billing_Service SHALL reject the request, leave the Tenant's active User count unchanged, and return a plan-limit-exceeded error.
4. WHEN an Administrator requests the Tenant's current Subscription, THE Billing_Service SHALL return the Subscription_Plan, the Subscription_Plan maximum active User limit, and the current active User count for the Administrator's Tenant.
5. IF a Subscription_Plan change request specifies a Subscription_Plan whose maximum active User limit is less than the Tenant's current active User count, THEN THE Billing_Service SHALL reject the change request, retain the current Subscription_Plan, and return a plan-downgrade-not-allowed error.

### Requirement 13: Invoicing

**User Story:** As a school Administrator, I want invoices generated for my subscription, so that I can see and pay what my school owes.

#### Acceptance Criteria

1. WHEN a Billing_Period begins for a Tenant, THE Billing_Service SHALL generate an Invoice associated with the Tenant, containing the Subscription_Plan amount as the amount due and a due date no later than 30 days after the Billing_Period begins.
2. WHEN an Invoice is generated, THE Billing_Service SHALL set the Invoice status to "unpaid" and set the Invoice outstanding balance equal to the amount due.
3. WHEN a payment equal to the outstanding balance is recorded against an Invoice, THE Billing_Service SHALL set the Invoice outstanding balance to zero and set the Invoice status to "paid".
4. IF a payment recorded against an Invoice is greater than zero and less than the outstanding balance, THEN THE Billing_Service SHALL reduce the outstanding balance by the payment amount and set the Invoice status to "partially-paid".
5. IF a payment recorded against an Invoice is less than or equal to zero, THEN THE Billing_Service SHALL reject the payment, leave the Invoice outstanding balance unchanged, and return an invalid-payment error.
6. IF a payment recorded against an Invoice is greater than the outstanding balance, THEN THE Billing_Service SHALL reject the payment, leave the Invoice outstanding balance unchanged, and return an overpayment error.
7. WHEN an Administrator requests invoices, THE Billing_Service SHALL return only Invoices belonging to the Administrator's Tenant.

### Requirement 14: Payment Status and Tenant Access

**User Story:** As a Platform operator, I want unpaid tenants to lose access until they pay, so that the Platform enforces payment while keeping data intact.

#### Acceptance Criteria

1. WHEN an Invoice due date passes WHILE the Invoice status is not "paid", THE Billing_Service SHALL set the Invoice status to "overdue".
2. WHEN a Tenant has an Invoice that has been overdue for 30 consecutive days measured from its due date, THE Billing_Service SHALL set the Tenant status to "suspended".
3. WHEN every overdue Invoice for a suspended Tenant reaches "paid" status, THE Billing_Service SHALL set the Tenant status to "active".
4. WHEN the Billing_Service changes a Tenant status or an Invoice status, THE Audit_Log SHALL record the change including the previous status value, the new status value, the tenant identifier, and the timestamp.

### Requirement 15: School Fee Management

**User Story:** As a school Administrator, I want to define and charge fees to my school's students and parents, so that the school can collect tuition and other fees and track what each student owes.

#### Acceptance Criteria

1. WHEN an Administrator creates a Fee_Structure with a unique fee structure name, THE Fee_Service SHALL create a Fee_Structure associated with the Administrator's Tenant.
2. IF an Administrator creates a Fee_Structure with a fee structure name that already exists within the same Tenant, THEN THE Fee_Service SHALL reject the request and return a duplicate-fee-structure-name error.
3. WHEN an Administrator adds a Fee_Item to a Fee_Structure, THE Fee_Service SHALL record the Fee_Item with an amount, a due date, and a type from the set {recurring, one-time}.
4. IF an Administrator adds a Fee_Item with an amount less than or equal to zero, THEN THE Fee_Service SHALL reject the Fee_Item and return an invalid-fee-amount error.
5. WHEN an Administrator assigns a Fee_Structure to a Student, THE Fee_Service SHALL create a Fee_Assignment associated with the Student and the Tenant, with an outstanding balance equal to the sum of the assigned Fee_Item amounts.
6. WHEN a Fee_Payment greater than zero and less than the Fee_Assignment outstanding balance is recorded, THE Fee_Service SHALL reduce the Fee_Assignment outstanding balance by the Fee_Payment amount and set the Fee_Assignment status to "partially-paid".
7. WHEN a Fee_Payment equal to the Fee_Assignment outstanding balance is recorded, THE Fee_Service SHALL set the Fee_Assignment outstanding balance to zero and set the Fee_Assignment status to "paid".
8. IF a Fee_Payment recorded against a Fee_Assignment is less than or equal to zero, THEN THE Fee_Service SHALL reject the Fee_Payment, leave the Fee_Assignment outstanding balance unchanged, and return an invalid-fee-payment error.
9. IF a Fee_Payment recorded against a Fee_Assignment is greater than the Fee_Assignment outstanding balance, THEN THE Fee_Service SHALL reject the Fee_Payment, leave the Fee_Assignment outstanding balance unchanged, and return a fee-overpayment error.
10. WHEN a Fee_Payment is recorded, THE Fee_Service SHALL generate a Receipt associated with the Student, the Fee_Payment amount, and the payment timestamp.
11. WHEN a Parent or Student requests fee status for a linked Student, THE Fee_Service SHALL return the Student's Fee_Assignments and outstanding balances for that Student within the Tenant.
12. WHEN a Fee_Item due date passes WHILE the related Fee_Assignment outstanding balance is greater than zero, THE Fee_Service SHALL generate a fee reminder for the associated Parent and Student.
13. WHEN a Fee_Payment is recorded or a Fee_Assignment status changes, THE Audit_Log SHALL record the action, the User identifier, the tenant identifier, and the timestamp.

### Requirement 16: Multi-Campus Support

**User Story:** As a school Administrator, I want to operate multiple campuses within my school, so that users, students, and classes can be organized and reported by campus while remaining part of one school.

#### Acceptance Criteria

1. WHEN an Administrator creates a Campus with a campus name that is unique within the Tenant, THE Campus_Manager SHALL create a Campus associated with the Administrator's Tenant.
2. IF an Administrator creates a Campus with a campus name that already exists within the same Tenant, THEN THE Campus_Manager SHALL reject the request and return a duplicate-campus-name error.
3. WHEN an Administrator associates a User, a Student, or a Class with a Campus, THE Campus_Manager SHALL record the association with a Campus that belongs to the same Tenant.
4. IF an Administrator associates a record with a Campus that belongs to a different Tenant, THEN THE Campus_Manager SHALL reject the association and return a cross-tenant-campus error.
5. WHEN a User requests Campus-scoped data, THE Isolation_Guard SHALL restrict the result set to records belonging to the requesting User's Tenant, and THE Campus_Manager SHALL further restrict the result set to the Campus or Campuses the User is permitted to access.
6. WHEN an Administrator requests a report scoped to a Campus, THE Campus_Manager SHALL return only records associated with that Campus within the Administrator's Tenant.
7. WHERE a Tenant has exactly one Campus, THE Campus_Manager SHALL associate Tenant records with that Campus by default.

### Requirement 17: Academic and Attendance Insights

**User Story:** As an Administrator or Teacher, I want insights and predictions about students, so that I can identify at-risk students and act on attendance and performance trends.

#### Acceptance Criteria

1. WHEN attendance or grading data for a Student changes, THE Insights_Service SHALL recompute the Student's At_Risk_Indicator using the Tenant's configured attendance and academic-performance thresholds.
2. WHERE a Student's attendance rate or computed grade falls below the Tenant's configured at-risk thresholds, THE Insights_Service SHALL set the Student's At_Risk_Indicator to "at-risk".
3. WHEN an Administrator or Teacher requests attendance analytics for a Class, THE Insights_Service SHALL return attendance trends for that Class for the requested Academic_Term.
4. WHEN an Administrator or Teacher requests academic performance analytics for a Class, THE Insights_Service SHALL return grade distribution and trend data for that Class for the requested Academic_Term.
5. WHEN an Administrator or Teacher requests recommendations for a Student, THE Insights_Service SHALL return recommendations derived from that Student's attendance and grading data.
6. WHEN a User requests insights, THE Isolation_Guard SHALL restrict the underlying data to records belonging to the requesting User's Tenant.
7. IF a Teacher requests insights for a Class to which that Teacher is not assigned, THEN THE Insights_Service SHALL deny the request and return an authorization error.

### Requirement 18: Mobile Access and Push Notifications

**User Story:** As a Parent, Student, or Teacher, I want mobile access and push notifications, so that I can view information and receive timely alerts on my device.

#### Acceptance Criteria

1. WHEN a Mobile_Client submits valid credentials, THE Identity_Service SHALL establish an authenticated session scoped to that User's Tenant.
2. WHEN an authenticated Mobile_Client requests Tenant-scoped data the User is permitted to access, THE Notification_Service SHALL return that data through the mobile access interface, subject to the Isolation_Guard and the Authorization_Service.
3. WHEN a Mobile_Client registers a device for push notifications, THE Notification_Service SHALL associate the device with the User and the User's Tenant.
4. WHEN a Teacher records attendance that marks a Student absent or tardy, THE Notification_Service SHALL send a push notification to the linked Parent and the Student.
5. WHEN a Teacher posts a grade for a Student, THE Notification_Service SHALL send a push notification to the linked Parent and the Student.
6. WHEN the Fee_Service generates a fee reminder, THE Notification_Service SHALL send a push notification to the associated Parent and Student.
7. WHEN an Administrator publishes an announcement, THE Notification_Service SHALL send a push notification to the targeted Users within the Administrator's Tenant.
8. IF a push notification target device is not registered to a User within the originating Tenant, THEN THE Notification_Service SHALL withhold the notification from that device.

### Requirement 19: Flexible Attendance Capture

**User Story:** As a Teacher or Administrator, I want to capture attendance through multiple methods including biometric, so that the school can record attendance accurately and conveniently.

#### Acceptance Criteria

1. WHEN attendance is submitted for a Class session, THE Attendance_Service SHALL record an attendance status and a Capture_Method from the set {manual, biometric, card, mobile} for each recorded Student.
2. WHEN a Biometric_Capture event matches a Student's enrolled biometric identifier within the Tenant, THE Attendance_Service SHALL record that Student's attendance status as "present" with Capture_Method "biometric".
3. IF a Biometric_Capture event does not match any enrolled biometric identifier within the Tenant, THEN THE Attendance_Service SHALL reject the capture and return an unrecognized-biometric error.
4. IF an attendance capture references a Student who is not on the Class roster, THEN THE Attendance_Service SHALL reject the capture and return a not-on-roster error.
5. WHEN attendance is recorded through any Capture_Method, THE Isolation_Guard SHALL associate the attendance record with the requesting context's tenant identifier.
6. WHEN attendance recorded through any Capture_Method is created or updated, THE Audit_Log SHALL record the action, the Capture_Method, the User or device identifier, the tenant identifier, and the timestamp.

### Requirement 20: Offline-First and Low-Bandwidth Synchronization

**User Story:** As a Teacher or Administrator working with intermittent connectivity, I want to capture attendance, grades, and fee payments while offline and have them synchronize reliably when connectivity returns, so that the school can keep operating in low-bandwidth environments without losing data or violating tenant isolation.

#### Acceptance Criteria

1. WHILE a Mobile_Client has no Platform connectivity, THE Mobile_Client SHALL record attendance statuses, grade entries, and Fee_Payments as Offline_Records and persist each Offline_Record in local storage.
2. WHEN a Mobile_Client persists an Offline_Record, THE Mobile_Client SHALL store the originating User identifier, the device identifier, the tenant identifier, and a capture timestamp with that Offline_Record.
3. WHEN a Mobile_Client regains Platform connectivity, THE Sync_Service SHALL transmit each unsynchronized Offline_Record from that Mobile_Client to the Platform.
4. WHEN the Sync_Service receives an Offline_Record, THE Isolation_Guard SHALL verify that the Offline_Record's tenant identifier matches the authenticated session's Tenant, and associate the applied record with that tenant identifier.
5. IF a received Offline_Record carries a tenant identifier that differs from the authenticated session's Tenant, THEN THE Sync_Service SHALL reject the Offline_Record and return a cross-tenant-sync error.
6. WHEN the Sync_Service applies an Offline_Record, THE Authorization_Service SHALL permit the application only if the originating User's Role includes the permission required for the corresponding attendance, grading, or Fee_Payment action, and otherwise THE Sync_Service SHALL reject the Offline_Record and return an authorization error.
7. IF a received Offline_Record belongs to a Tenant whose status is "suspended", THEN THE Sync_Service SHALL reject the Offline_Record and return a tenant-suspended error, consistent with Requirement 2.4.
8. WHEN a received Offline_Record targets a server record that was last modified on the Platform at a time after the Offline_Record's capture timestamp, THE Sync_Service SHALL classify the Offline_Record as a Sync_Conflict.
9. WHEN the Sync_Service classifies an Offline_Record as a Sync_Conflict, THE Sync_Service SHALL retain the server record, reject the conflicting Offline_Record, and flag the Sync_Conflict for Administrator review.
10. WHEN a received Offline_Record targets a server record whose last modification time is at or before the Offline_Record's capture timestamp, THE Sync_Service SHALL apply the Offline_Record as the current value of the server record.
11. WHILE Low_Bandwidth_Mode is enabled for a Mobile_Client, THE Sync_Service SHALL synchronize Offline_Records classified as Essential_Data before synchronizing any non-essential data for that Mobile_Client.
12. WHEN the Sync_Service applies, rejects, or flags an Offline_Record, THE Audit_Log SHALL record the synchronization outcome, the affected record type, the originating User identifier, the device identifier, the tenant identifier, the Offline_Record capture timestamp, and the synchronization timestamp.

### Requirement 21: Group Administration and Policy Governance

**User Story:** As a Group_Administrator of a multi-school group, I want to govern selected operational domains across all campuses from headquarters, so that the group can enforce consistent standards while remaining within one isolated tenant.

#### Acceptance Criteria

1. WHEN a Tenant is created, THE Group_Policy_Service SHALL treat that Tenant as the Group headquarters and the data-isolation boundary for all Group_Policies defined within that Tenant.
2. WHEN a Group_Administrator defines a Group_Policy, THE Group_Policy_Service SHALL associate the Group_Policy with exactly one Policy_Domain from the set {grading scheme, academic calendar/terms, fee structures, attendance rules, role definitions, branding, data/compliance settings} within the Group_Administrator's Tenant.
3. WHEN a Group_Administrator defines a Group_Policy, THE Group_Policy_Service SHALL assign the Group_Policy exactly one Inheritance_Mode from the set {locked, guardrails, approval, local}.
4. IF a Group_Administrator defines more than one Group_Policy for the same Policy_Domain within the same Tenant, THEN THE Group_Policy_Service SHALL reject the request and return a duplicate-policy-domain error.
5. WHERE a Group_Policy is assigned the guardrails Inheritance_Mode, THE Group_Policy_Service SHALL record a headquarters default value and a Policy_Constraint expressed as a range or an allow-list for that Group_Policy.
6. IF a User who does not hold the Group_Administrator Role submits a request to define or modify a Group_Policy, THEN THE Authorization_Service SHALL deny the request and return an authorization error.
7. WHEN a Group_Administrator requests the Group_Policies for the Tenant, THE Group_Policy_Service SHALL return only Group_Policies belonging to the Group_Administrator's Tenant.

### Requirement 22: Policy Inheritance Modes and Campus Override Resolution

**User Story:** As a Group_Administrator, I want each policy domain to follow a defined inheritance mode, so that campuses retain exactly the level of control headquarters intends and the effective value is determined deterministically.

#### Acceptance Criteria

1. WHERE a Group_Policy is in locked Inheritance_Mode, THE Group_Policy_Service SHALL resolve the effective value for every Campus in the Tenant to the headquarters value.
2. IF a Campus submits a value for a Group_Policy in locked Inheritance_Mode, THEN THE Group_Policy_Service SHALL reject the submission and return a policy-locked error.
3. WHERE a Group_Policy is in guardrails Inheritance_Mode AND a Campus submits a value that satisfies the Group_Policy's Policy_Constraint, THE Group_Policy_Service SHALL record the submitted value as that Campus's effective value.
4. IF a Campus submits a value for a Group_Policy in guardrails Inheritance_Mode that violates the Group_Policy's Policy_Constraint, THEN THE Group_Policy_Service SHALL reject the submission and return a guardrail-violation error.
5. WHERE a Group_Policy is in approval Inheritance_Mode AND a Campus submits a value, THE Group_Policy_Service SHALL create an Override_Proposal in "pending" status and SHALL retain the prior effective value until the Override_Proposal is approved.
6. WHEN a Group_Administrator approves an Override_Proposal, THE Group_Policy_Service SHALL record the proposed value as the submitting Campus's effective value and set the Override_Proposal status to "approved".
7. WHEN a Group_Administrator rejects an Override_Proposal, THE Group_Policy_Service SHALL leave the submitting Campus's effective value unchanged and set the Override_Proposal status to "rejected".
8. WHERE a Group_Policy is in local Inheritance_Mode, THE Group_Policy_Service SHALL resolve the effective value for each Campus to that Campus's own value and SHALL NOT apply a headquarters value.
9. WHEN the Group_Policy_Service resolves the effective value of a Group_Policy for a Campus, THE Group_Policy_Service SHALL apply the headquarters value for a locked Group_Policy, apply a valid Campus value when one exists for a guardrails or approval Group_Policy, and otherwise apply the headquarters default value.

### Requirement 23: Group Policy Propagation

**User Story:** As a Group_Administrator, I want policy changes to apply going forward by default and only affect existing records when I explicitly confirm, so that historical grades and fees are never silently rewritten.

#### Acceptance Criteria

1. WHEN a Group_Administrator changes a Group_Policy value, THE Group_Policy_Service SHALL apply the changed value to records and periods created after the change and SHALL leave existing grade records and Fee_Payment records unchanged.
2. WHERE a Group_Administrator requests retroactive application of a Group_Policy change, THE Group_Policy_Service SHALL require an explicit confirmation before applying the change to existing records.
3. WHEN a Group_Administrator provides explicit confirmation for a retroactive Group_Policy change, THE Group_Policy_Service SHALL apply the change to the identified existing records and record the retroactive application in the Audit_Log.
4. IF a retroactive Group_Policy change is requested without explicit confirmation, THEN THE Group_Policy_Service SHALL apply the change forward only and leave existing records unchanged.

### Requirement 24: Consolidated Group Reporting

**User Story:** As a Group_Administrator, I want consolidated reports across all campuses with the ability to drill into a single campus, so that I can oversee group-wide performance without breaching tenant isolation.

#### Acceptance Criteria

1. WHEN a Group_Administrator requests a consolidated rollup report, THE Group_Policy_Service SHALL return aggregated results across all Campuses within the Group_Administrator's Tenant.
2. WHEN a Group_Administrator requests a report scoped to a single Campus, THE Group_Policy_Service SHALL return results for that Campus within the Group_Administrator's Tenant.
3. WHEN a Group_Administrator requests any consolidated or Campus-scoped report, THE Isolation_Guard SHALL restrict the underlying data to records belonging to the Group_Administrator's Tenant.
4. IF a Group_Administrator requests a report scoped to a Campus that belongs to a different Tenant, THEN THE Group_Policy_Service SHALL reject the request and return a cross-tenant-campus error.

### Requirement 25: Group Administration Audit Logging

**User Story:** As a Group_Administrator, I want all group governance actions recorded, so that the group has an accountable history of policy and override decisions.

#### Acceptance Criteria

1. WHEN a Group_Administrator defines or changes a Group_Policy, THE Audit_Log SHALL record the action, the acting User identifier, the tenant identifier, the affected Campus when one applies, and the timestamp.
2. WHEN a Campus submits an Override_Proposal, THE Audit_Log SHALL record the submission, the acting User identifier, the tenant identifier, the affected Campus, and the timestamp.
3. WHEN a Group_Administrator approves or rejects an Override_Proposal, THE Audit_Log SHALL record the decision, the acting User identifier, the tenant identifier, the affected Campus, and the timestamp.
4. WHEN the Group_Policy_Service applies a retroactive Group_Policy change, THE Audit_Log SHALL record the retroactive application, the acting User identifier, the tenant identifier, the affected Campus when one applies, and the timestamp.
