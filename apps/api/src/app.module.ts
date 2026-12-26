import { Module, type MiddlewareConsumer, type NestModule } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { RequestLoggerMiddleware } from './common/request-logger.middleware';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { validateEnv } from './config/env';
import { DatabaseModule } from './database/database.module';
import { CommonModule } from './common/common.module';
import { AccessModule } from './common/access.module';
import { FilesModule } from './files/files.module';
import { AuthGuard } from './common/guards/auth.guard';
import { PermissionsGuard } from './common/guards/permissions.guard';
import { AuditInterceptor } from './common/audit.interceptor';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { ArtistsModule } from './artists/artists.module';
import { TalentModule } from './talent/talent.module';
import { WebsitesModule } from './websites/websites.module';
import { MusicModule } from './music/music.module';
import { BookingsModule } from './bookings/bookings.module';
import { ContractsModule } from './contracts/contracts.module';
import { CrmModule } from './crm/crm.module';
import { MarketingModule } from './marketing/marketing.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { PortalModule } from './portal/portal.module';
import { FinanceModule } from './finance/finance.module';
import { MarketModule } from './market/market.module';
import { IntegrationsModule } from './integrations/integrations.module';
import { AiModule } from './ai/ai.module';
import { NotificationsModule } from './notifications/notifications.module';
import { PublicModule } from './public/public.module';
import { JobsModule } from './common/jobs.module';
import { PodcastsModule } from './podcasts/podcasts.module';
import { CommerceModule } from './commerce/commerce.module';
import { HealthModule } from './health/health.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../../.env'],
      validate: validateEnv,
    }),
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => [
        {
          ttl: Number(config.get('THROTTLE_TTL_MS') ?? 60_000),
          limit: Number(config.get('THROTTLE_LIMIT') ?? 120),
        },
      ],
    }),
    DatabaseModule,
    CommonModule,
    AccessModule,
    FilesModule,
    AuthModule,
    UsersModule,
    ArtistsModule,
    TalentModule,
    WebsitesModule,
    MusicModule,
    BookingsModule,
    ContractsModule,
    CrmModule,
    MarketingModule,
    AnalyticsModule,
    PortalModule,
    FinanceModule,
    MarketModule,
    IntegrationsModule,
    AiModule,
    NotificationsModule,
    PublicModule,
    PodcastsModule,
    CommerceModule,
    HealthModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
    { provide: APP_INTERCEPTOR, useClass: AuditInterceptor },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestLoggerMiddleware).forRoutes('{*path}');
  }
}

