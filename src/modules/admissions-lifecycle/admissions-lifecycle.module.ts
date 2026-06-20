import { Module } from '@nestjs/common';
import { AdmissionsModule } from './admissions/admissions.module';
import { LifecycleModule } from './lifecycle/lifecycle.module';

/**
 * Functional group: Admissions & Lifecycle.
 * Services: Admissions, Lifecycle.
 */
@Module({
  imports: [AdmissionsModule, LifecycleModule],
  exports: [AdmissionsModule, LifecycleModule],
})
export class AdmissionsLifecycleModule {}
