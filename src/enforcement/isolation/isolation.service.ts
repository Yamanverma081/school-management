import { Injectable } from '@nestjs/common';

/**
 * Isolation_Guard — the single tenant-isolation choke point.
 *
 * Cross-cutting pipeline stage 3 (Isolation). Binds the session `tenant_id`
 * into a request-scoped context, forces `WHERE tenant_id = :session_tenant` on
 * every read, tags writes with the session tenant, denies cross-tenant
 * references, gates suspended tenants, and narrows campus scope strictly inside
 * tenant scope. Backed by PostgreSQL row-level security (`app.tenant_id`).
 *
 * Full behavior is implemented in Task 3. This is the scaffold skeleton.
 * Requirements: 2, 16.
 */
@Injectable()
export class IsolationService {}
