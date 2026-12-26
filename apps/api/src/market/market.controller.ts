import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/auth.types';
import { MarketService } from './market.service';
import { CreateOpportunityDto, CreateResearchDto, UpdateOpportunityStatusDto } from './market.dto';

@ApiTags('Market')
@ApiBearerAuth()
@Controller('market')
export class MarketController {
  constructor(private readonly market: MarketService) {}

  @Get('research')
  @RequirePermissions('market:read')
  research(@CurrentUser() user: AuthenticatedUser, @Query('artistId') artistId?: string) {
    return this.market.listResearch(user, artistId);
  }

  @Post('research')
  @RequirePermissions('market:write')
  createResearch(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateResearchDto) {
    return this.market.createResearch(user, dto);
  }

  @Get('opportunities')
  @RequirePermissions('market:read')
  opportunities(@CurrentUser() user: AuthenticatedUser, @Query('artistId') artistId?: string) {
    return this.market.listOpportunities(user, artistId);
  }

  @Get('compare')
  @RequirePermissions('market:read')
  compare(@CurrentUser() user: AuthenticatedUser, @Query('artistId') artistId?: string) {
    return this.market.compare(user, artistId);
  }

  @Post('opportunities')
  @RequirePermissions('market:write')
  createOpportunity(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateOpportunityDto) {
    return this.market.createOpportunity(user, dto);
  }

  @Patch('opportunities/:id/status')
  @RequirePermissions('market:write')
  updateStatus(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: UpdateOpportunityStatusDto) {
    return this.market.updateStatus(user, id, dto);
  }
}
