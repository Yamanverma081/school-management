import { Injectable } from '@nestjs/common';

/**
 * Audit_Log — append-only, tenant-scoped event store.
 *
 * Cross-cutting pipeline stage 4 (Audit). Records authentication events and
 * data create/modify/delete actions in the SAME transaction as the triggering
 * operation, so an audit failure rolls back the operation. Queries return only
 * the requesting tenant's records.
 *
 * Full behavior is implemented in Task 6. This is the scaffold skeleton.
 * Requirements: 11, and all auditable operations across the spec.
 */
@Injectable()
export class AuditService {}
