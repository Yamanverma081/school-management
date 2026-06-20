import { Module } from '@nestjs/common';
import { IsolationService } from './isolation.service';

/**
 * Isolation stage of the cross-cutting enforcement pipeline.
 */
@Module({
  providers: [IsolationService],
  exports: [IsolationService],
})
export class IsolationModule {}
