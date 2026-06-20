import { Module } from '@nestjs/common';
import { EnforcementModule } from './enforcement/enforcement.module';
import { TenancyGovernanceModule } from './modules/tenancy-governance/tenancy-governance.module';
import { AcademicCoreModule } from './modules/academic-core/academic-core.module';
import { AdmissionsLifecycleModule } from './modules/admissions-lifecycle/admissions-lifecycle.module';
import { MoneyModule } from './modules/money/money.module';
import { EngagementInsightsModule } from './modules/engagement-insights/engagement-insights.module';
import { DataComplianceModule } from './modules/data-compliance/data-compliance.module';
import { HealthController } from './health.controller';

/**
 * Root application module for the Multi-Tenant School Management System.
 *
 * Composition mirrors the design's architecture:
 *  - EnforcementModule: the cross-cutting pipeline (Identity -> Authorization
 *    -> Isolation_Guard -> Audit) applied to every channel.
 *  - Six functional-group modules aggregating the 19 domain services.
 *
 * Domain services inherit isolation/authorization/audit from the enforcement
 * layer; they never re-implement those concerns.
 */
@Module({
  imports: [
    EnforcementModule,
    TenancyGovernanceModule,
    AcademicCoreModule,
    AdmissionsLifecycleModule,
    MoneyModule,
    EngagementInsightsModule,
    DataComplianceModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
