import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/auth.types';
import { PodcastsService } from './podcasts.service';
import {
  CreateEpisodeDto,
  CreatePodcastDto,
  UpdateEpisodeDto,
  UpdatePodcastDto,
} from './podcasts.dto';

@ApiTags('Podcasts')
@ApiBearerAuth()
@Controller('podcasts')
export class PodcastsController {
  constructor(private readonly podcasts: PodcastsService) {}

  @Get()
  @RequirePermissions('podcast:read')
  list(@CurrentUser() user: AuthenticatedUser, @Query('artistId') artistId?: string) {
    return this.podcasts.list(user, artistId);
  }

  @Get(':id')
  @RequirePermissions('podcast:read')
  get(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.podcasts.get(user, id);
  }

  @Post()
  @RequirePermissions('podcast:write')
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreatePodcastDto) {
    return this.podcasts.create(user, dto);
  }

  @Patch(':id')
  @RequirePermissions('podcast:write')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdatePodcastDto,
  ) {
    return this.podcasts.update(user, id, dto);
  }

  @Delete(':id')
  @RequirePermissions('podcast:write')
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.podcasts.remove(user, id);
  }

  @Get(':id/episodes')
  @RequirePermissions('podcast:read')
  listEpisodes(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.podcasts.listEpisodes(user, id);
  }

  @Post(':id/episodes')
  @RequirePermissions('podcast:write')
  createEpisode(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: CreateEpisodeDto,
  ) {
    return this.podcasts.createEpisode(user, id, dto);
  }

  @Patch(':id/episodes/:episodeId')
  @RequirePermissions('podcast:write')
  updateEpisode(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Param('episodeId') episodeId: string,
    @Body() dto: UpdateEpisodeDto,
  ) {
    return this.podcasts.updateEpisode(user, id, episodeId, dto);
  }

  @Delete(':id/episodes/:episodeId')
  @RequirePermissions('podcast:write')
  removeEpisode(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Param('episodeId') episodeId: string,
  ) {
    return this.podcasts.removeEpisode(user, id, episodeId);
  }
}
