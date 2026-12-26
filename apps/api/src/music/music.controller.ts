import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/auth.types';
import { MusicService } from './music.service';
import {
  CreateLicenseDto,
  CreateRecordingDto,
  CreateReleaseDto,
  CreateRightsAssignmentDto,
  CreateRightsHolderDto,
  CreateWorkDto,
} from './music.dto';

@ApiTags('Music')
@ApiBearerAuth()
@Controller('music')
export class MusicController {
  constructor(private readonly music: MusicService) {}

  @Get('releases')
  @RequirePermissions('music:read')
  releases(@CurrentUser() user: AuthenticatedUser, @Query('artistId') artistId?: string) {
    return this.music.listReleases(user, artistId);
  }

  @Post('releases')
  @RequirePermissions('music:write')
  createRelease(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateReleaseDto) {
    return this.music.createRelease(user, dto);
  }

  @Get('recordings')
  @RequirePermissions('music:read')
  recordings(@CurrentUser() user: AuthenticatedUser, @Query('artistId') artistId?: string) {
    return this.music.listRecordings(user, artistId);
  }

  @Post('recordings')
  @RequirePermissions('music:write')
  createRecording(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateRecordingDto) {
    return this.music.createRecording(user, dto);
  }

  @Get('works')
  @RequirePermissions('music:read')
  works(@CurrentUser() user: AuthenticatedUser) {
    return this.music.listWorks(user);
  }

  @Post('works')
  @RequirePermissions('music:write')
  createWork(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateWorkDto) {
    return this.music.createWork(user, dto);
  }

  @Get('rights-holders')
  @RequirePermissions('royalty:read')
  holders(@CurrentUser() user: AuthenticatedUser) {
    return this.music.listHolders(user);
  }

  @Post('rights-holders')
  @RequirePermissions('royalty:write')
  createHolder(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateRightsHolderDto) {
    return this.music.createHolder(user, dto);
  }

  @Get('rights-assignments')
  @RequirePermissions('royalty:read')
  assignments(@CurrentUser() user: AuthenticatedUser) {
    return this.music.listAssignments(user);
  }

  @Post('rights-assignments')
  @RequirePermissions('royalty:write')
  createAssignment(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateRightsAssignmentDto) {
    return this.music.createAssignment(user, dto);
  }

  @Get('licenses')
  @RequirePermissions('royalty:read')
  licenses(@CurrentUser() user: AuthenticatedUser) {
    return this.music.listLicenses(user);
  }

  @Post('licenses')
  @RequirePermissions('royalty:write')
  createLicense(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateLicenseDto) {
    return this.music.createLicense(user, dto);
  }
}
