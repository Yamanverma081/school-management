import { Module } from '@nestjs/common';
import { AuditService } from './audit.service';

/**
 * Audit stage of the cross-cutting enforcement pipeline.
 */
@Module({
  providers: [AuditService],
  exports: [AuditService],
})
export class AuditModule {}
