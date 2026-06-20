import { Module } from '@nestjs/common';
import { GroupPolicyService } from './group-policy.service';

@Module({
  providers: [GroupPolicyService],
  exports: [GroupPolicyService],
})
export class GroupPolicyModule {}
