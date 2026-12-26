import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/auth.types';
import { AnalyticsService } from './analytics.service';
import { CreateAnalyticsMetricDto } from './analytics.dto';

@ApiTags('Analytics')
@ApiBearerAuth()
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  @Get('overview')
  @RequirePermissions('analytics:read')
  overview(@CurrentUser() user: AuthenticatedUser, @Query('artistId') artistId?: string) {
    return this.analytics.overview(user, artistId);
  }

  @Get('metrics')
  @RequirePermissions('analytics:read')
  metrics(@CurrentUser() user: AuthenticatedUser, @Query('artistId') artistId?: string) {
    return this.analytics.listMetrics(user, artistId);
  }

  @Post('metrics')
  @RequirePermissions('analytics:write')
  createMetric(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateAnalyticsMetricDto) {
    return this.analytics.createMetric(user, dto);
  }

  @Get('web-status')
  @RequirePermissions('analytics:read')
  webStatus() {
    return this.analytics.webAnalyticsStatus();
  }
}
