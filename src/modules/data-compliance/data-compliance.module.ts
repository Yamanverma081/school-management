import { Module } from '@nestjs/common';
import { ComplianceModule } from './compliance/compliance.module';
import { ImportModule } from './import/import.module';
import { ExportModule } from './export/export.module';

/**
 * Functional group: Data & Compliance.
 * Services: Compliance, Import, Export.
 */
@Module({
  imports: [ComplianceModule, ImportModule, ExportModule],
  exports: [ComplianceModule, ImportModule, ExportModule],
})
export class DataComplianceModule {}
