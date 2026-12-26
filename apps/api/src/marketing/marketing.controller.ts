import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/auth.types';
import { MarketingService } from './marketing.service';
import {
  CreateCampaignDto,
  CreateInfluencerDto,
  CreateNewsletterDto,
  CreatePublicationDto,
  CreateSocialAccountDto,
  CreateSocialMetricDto,
  SchedulePublicationDto,
  UpdateCampaignStatusDto,
} from './marketing.dto';

@ApiTags('Marketing')
@ApiBearerAuth()
@Controller('marketing')
export class MarketingController {
  constructor(private readonly marketing: MarketingService) {}

  @Get('campaigns')
  @RequirePermissions('campaign:read')
  campaigns(@CurrentUser() user: AuthenticatedUser, @Query('artistId') artistId?: string) {
    return this.marketing.listCampaigns(user, artistId);
  }

  @Get('campaigns/summary')
  @RequirePermissions('campaign:read')
  summary(@CurrentUser() user: AuthenticatedUser) {
    return this.marketing.campaignSummary(user);
  }

  @Post('campaigns')
  @RequirePermissions('campaign:write')
  createCampaign(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateCampaignDto) {
    return this.marketing.createCampaign(user, dto);
  }

  @Patch('campaigns/:id/status')
  @RequirePermissions('campaign:write')
  campaignStatus(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: UpdateCampaignStatusDto) {
    return this.marketing.updateCampaignStatus(user, id, dto);
  }

  @Post('campaigns/:id/approve')
  @RequirePermissions('campaign:approve')
  approveCampaign(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.marketing.approveCampaign(user, id);
  }

  @Get('social-accounts')
  @RequirePermissions('social:read')
  accounts(@CurrentUser() user: AuthenticatedUser, @Query('artistId') artistId?: string) {
    return this.marketing.listSocialAccounts(user, artistId);
  }

  @Post('social-accounts')
  @RequirePermissions('social:write')
  createAccount(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateSocialAccountDto) {
    return this.marketing.createSocialAccount(user, dto);
  }

  @Get('publications')
  @RequirePermissions('social:read')
  publications(@CurrentUser() user: AuthenticatedUser, @Query('artistId') artistId?: string) {
    return this.marketing.listPublications(user, artistId);
  }

  @Post('publications')
  @RequirePermissions('social:write')
  createPublication(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreatePublicationDto) {
    return this.marketing.createPublication(user, dto);
  }

  @Post('publications/:id/approve')
  @RequirePermissions('social:approve')
  approvePublication(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.marketing.approvePublication(user, id);
  }

  @Post('publications/:id/schedule')
  @RequirePermissions('social:write')
  schedulePublication(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: SchedulePublicationDto,
  ) {
    return this.marketing.schedulePublication(user, id, dto.scheduledFor);
  }

  @Post('publications/:id/deliver')
  @RequirePermissions('social:publish')
  deliverPublication(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.marketing.deliverPublication(user, id);
  }

  @Get('influencers')
  @RequirePermissions('marketing:read')
  influencers(@CurrentUser() user: AuthenticatedUser) {
    return this.marketing.listInfluencers(user);
  }

  @Post('influencers')
  @RequirePermissions('marketing:write')
  createInfluencer(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateInfluencerDto) {
    return this.marketing.createInfluencer(user, dto);
  }

  @Get('metrics')
  @RequirePermissions('analytics:read')
  metrics(@CurrentUser() user: AuthenticatedUser, @Query('artistId') artistId?: string) {
    return this.marketing.listMetrics(user, artistId);
  }

  @Post('metrics')
  @RequirePermissions('analytics:write')
  createMetric(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateSocialMetricDto) {
    return this.marketing.createMetric(user, dto);
  }

  @Get('fans')
  @RequirePermissions('marketing:read')
  fans(@CurrentUser() user: AuthenticatedUser, @Query('artistId') artistId?: string) {
    return this.marketing.listFans(user, artistId);
  }

  @Get('newsletters')
  @RequirePermissions('marketing:read')
  newsletters(@CurrentUser() user: AuthenticatedUser) {
    return this.marketing.listNewsletters(user);
  }

  @Post('newsletters')
  @RequirePermissions('marketing:write')
  createNewsletter(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateNewsletterDto) {
    return this.marketing.createNewsletter(user, dto);
  }

  @Post('newsletters/:id/send')
  @RequirePermissions('marketing:write')
  sendNewsletter(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.marketing.sendNewsletter(user, id);
  }
}
