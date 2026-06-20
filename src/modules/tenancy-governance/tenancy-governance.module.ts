import { Module } from '@nestjs/common';
import { TenantManagerModule } from './tenant-manager/tenant-manager.module';
import { CampusManagerModule } from './campus-manager/campus-manager.module';
import { GroupPolicyModule } from './group-policy/group-policy.module';

/**
 * Functional group: Tenancy & Governance.
 * Services: Tenant_Manager, Campus_Manager, Group_Policy_Service.
 */
@Module({
  imports: [TenantManagerModule, CampusManagerModule, GroupPolicyModule],
  exports: [TenantManagerModule, CampusManagerModule, GroupPolicyModule],
})
export class TenancyGovernanceModule {}
