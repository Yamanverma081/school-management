import { Module } from '@nestjs/common';
import { EnrollmentModule } from './enrollment/enrollment.module';
import { AttendanceModule } from './attendance/attendance.module';
import { GradingModule } from './grading/grading.module';
import { SchedulingModule } from './scheduling/scheduling.module';
import { ExaminationModule } from './examination/examination.module';

/**
 * Functional group: Academic Core.
 * Services: Enrollment, Attendance, Grading, Scheduling, Examination.
 */
@Module({
  imports: [
    EnrollmentModule,
    AttendanceModule,
    GradingModule,
    SchedulingModule,
    ExaminationModule,
  ],
  exports: [
    EnrollmentModule,
    AttendanceModule,
    GradingModule,
    SchedulingModule,
    ExaminationModule,
  ],
})
export class AcademicCoreModule {}
