import { Module } from '@nestjs/common';
import { TalentModule } from '../talent/talent.module';
import { BookingsModule } from '../bookings/bookings.module';
import { MarketingModule } from '../marketing/marketing.module';
import { AnalyticsModule } from '../analytics/analytics.module';
import { PublicController } from './public.controller';
import { PublicService } from './public.service';

@Module({
  imports: [TalentModule, BookingsModule, MarketingModule, AnalyticsModule],
  controllers: [PublicController],
  providers: [PublicService],
})
export class PublicModule {}
