import { Module } from '@nestjs/common';
import { TenantManagerService } from './tenant-manager.service';

@Module({
  providers: [TenantManagerService],
  exports: [TenantManagerService],
})
export class TenantManagerModule {}
