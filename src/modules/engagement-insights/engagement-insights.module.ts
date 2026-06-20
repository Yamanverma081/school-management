import { Module } from '@nestjs/common';
import { NotificationModule } from './notification/notification.module';
import { CommunicationModule } from './communication/communication.module';
import { InsightsModule } from './insights/insights.module';
import { SyncModule } from './sync/sync.module';

/**
 * Functional group: Engagement & Insights.
 * Services: Notification, Communication, Insights, Sync.
 */
@Module({
  imports: [
    NotificationModule,
    CommunicationModule,
    InsightsModule,
    SyncModule,
  ],
  exports: [
    NotificationModule,
    CommunicationModule,
    InsightsModule,
    SyncModule,
  ],
})
export class EngagementInsightsModule {}
