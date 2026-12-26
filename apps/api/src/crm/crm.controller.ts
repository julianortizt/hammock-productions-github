import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/auth.types';
import { CrmService } from './crm.service';
import {
  CreateContactDto,
  CreateOpportunityDto,
  CreateVenueDto,
  UpdateContactDto,
  UpdateOpportunityDto,
} from './crm.dto';

@ApiTags('CRM')
@ApiBearerAuth()
@Controller('crm')
export class CrmController {
  constructor(private readonly crm: CrmService) {}

  @Get('contacts')
  @RequirePermissions('crm:read')
  contacts(@CurrentUser() user: AuthenticatedUser, @Query('search') search?: string) {
    return this.crm.listContacts(user, search);
  }

  @Post('contacts')
  @RequirePermissions('crm:write')
  createContact(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateContactDto) {
    return this.crm.createContact(user, dto);
  }

  @Get('contacts/:id')
  @RequirePermissions('crm:read')
  contact(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.crm.contactDetail(user, id);
  }

  @Patch('contacts/:id')
  @RequirePermissions('crm:write')
  updateContact(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: UpdateContactDto) {
    return this.crm.updateContact(user, id, dto);
  }

  @Get('opportunities')
  @RequirePermissions('crm:read')
  opportunities(@CurrentUser() user: AuthenticatedUser, @Query('artistId') artistId?: string) {
    return this.crm.listOpportunities(user, artistId);
  }

  @Get('pipeline')
  @RequirePermissions('crm:read')
  pipeline(@CurrentUser() user: AuthenticatedUser) {
    return this.crm.pipeline(user);
  }

  @Post('opportunities')
  @RequirePermissions('crm:write')
  createOpportunity(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateOpportunityDto) {
    return this.crm.createOpportunity(user, dto);
  }

  @Patch('opportunities/:id')
  @RequirePermissions('crm:write')
  updateOpportunity(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: UpdateOpportunityDto) {
    return this.crm.updateOpportunity(user, id, dto);
  }

  @Get('venues')
  @RequirePermissions('crm:read')
  venues(@CurrentUser() user: AuthenticatedUser) {
    return this.crm.listVenues(user);
  }

  @Post('venues')
  @RequirePermissions('crm:write')
  createVenue(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateVenueDto) {
    return this.crm.createVenue(user, dto);
  }
}
