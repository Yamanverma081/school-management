import { Module } from '@nestjs/common';
import { CampusManagerService } from './campus-manager.service';

@Module({
  providers: [CampusManagerService],
  exports: [CampusManagerService],
})
export class CampusManagerModule {}
