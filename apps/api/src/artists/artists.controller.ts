import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/auth.types';
import { ArtistsService } from './artists.service';
import { AddTeamMemberDto, CreateArtistDto, UpdateArtistDto } from './artists.dto';

@ApiTags('Artists')
@ApiBearerAuth()
@Controller()
export class ArtistsController {
  constructor(private readonly artists: ArtistsService) {}

  @Get('genres')
  @RequirePermissions('artist:read')
  genres(@CurrentUser() user: AuthenticatedUser) {
    return this.artists.listGenres(user);
  }

  @Get('artists')
  @RequirePermissions('artist:read')
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('status') status?: string,
    @Query('genreId') genreId?: string,
    @Query('search') search?: string,
  ) {
    return this.artists.list(user, { status, genreId, search });
  }

  @Post('artists')
  @RequirePermissions('artist:write')
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateArtistDto) {
    return this.artists.create(user, dto);
  }

  @Get('artists/:id')
  @RequirePermissions('artist:read')
  get(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.artists.get(user, id);
  }

  @Patch('artists/:id')
  @RequirePermissions('artist:write')
  update(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: UpdateArtistDto) {
    return this.artists.update(user, id, dto);
  }

  @Post('artists/:id/team')
  @RequirePermissions('artist:write')
  addTeam(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: AddTeamMemberDto) {
    return this.artists.addTeamMember(user, id, dto);
  }

  @Delete('artists/:id/team/:memberId')
  @RequirePermissions('artist:write')
  removeTeam(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Param('memberId') memberId: string) {
    return this.artists.removeTeamMember(user, id, memberId);
  }
}
