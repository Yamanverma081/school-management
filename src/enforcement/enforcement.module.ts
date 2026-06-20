import { Module } from '@nestjs/common';
import { IdentityModule } from './identity/identity.module';
import { AuthorizationModule } from './authorization/authorization.module';
import { IsolationModule } from './isolation/isolation.module';
import { AuditModule } from './audit/audit.module';

/**
 * EnforcementModule — the cross-cutting pipeline applied to EVERY channel
 * (web, mobile, sync, gateway callback):
 *
 *   Identity -> Authorization -> Isolation_Guard -> Audit
 *
 * Per the design and tech stack, these stages are implemented once here as
 * NestJS guards/interceptors and applied globally so domain code never
 * re-implements isolation, authorization, or audit. The concrete global guard
 * and interceptor bindings (APP_GUARD / APP_INTERCEPTOR) land in Tasks 3-6;
 * this scaffold wires the stage modules together and re-exports their
 * providers for consumers.
 */
@Module({
  imports: [IdentityModule, AuthorizationModule, IsolationModule, AuditModule],
  exports: [IdentityModule, AuthorizationModule, IsolationModule, AuditModule],
})
export class EnforcementModule {}
