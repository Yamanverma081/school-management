import { Module } from '@nestjs/common';
import { BillingModule } from './billing/billing.module';
import { FeeModule } from './fee/fee.module';

/**
 * Functional group: Money.
 * Services: Billing (platform->tenant), Fee (school->student).
 */
@Module({
  imports: [BillingModule, FeeModule],
  exports: [BillingModule, FeeModule],
})
export class MoneyModule {}
