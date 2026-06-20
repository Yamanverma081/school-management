import { Module } from '@nestjs/common';
import { AuthorizationService } from './authorization.service';

/**
 * Authorization stage of the cross-cutting enforcement pipeline.
 */
@Module({
  providers: [AuthorizationService],
  exports: [AuthorizationService],
})
export class AuthorizationModule {}
