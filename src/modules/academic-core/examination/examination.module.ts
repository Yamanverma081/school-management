import { Module } from '@nestjs/common';
import { ExaminationService } from './examination.service';

@Module({
  providers: [ExaminationService],
  exports: [ExaminationService],
})
export class ExaminationModule {}
