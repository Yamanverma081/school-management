import { Module } from '@nestjs/common';
import { IdentityService } from './identity.service';

/**
 * Identity stage of the cross-cutting enforcement pipeline.
 * Exposed so other modules and the global guard chain can consume it.
 */
@Module({
  providers: [IdentityService],
  exports: [IdentityService],
})
export class IdentityModule {}
