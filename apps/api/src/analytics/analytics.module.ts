import { Module } from '@nestjs/common';
import { AnalyticsController } from './analytics.controller';
import { AnalyticsService } from './analytics.service';
import { AuditController } from './audit.controller';
import { AuditService } from './audit.service';

@Module({
  controllers: [AnalyticsController, AuditController],
  providers: [AnalyticsService, AuditService],
  exports: [AnalyticsService],
})
export class AnalyticsModule {}
