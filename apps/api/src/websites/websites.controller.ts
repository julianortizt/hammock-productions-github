import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/auth.types';
import { WebsitesService } from './websites.service';
import {
  CreateDomainDto,
  CreatePageDto,
  CreateTemplateDto,
  CreateWebsiteDto,
  SaveSectionsDto,
  UpdatePageDto,
  UpdateWebsiteDto,
} from './websites.dto';

@ApiTags('Websites')
@ApiBearerAuth()
@Controller()
export class WebsitesController {
  constructor(private readonly websites: WebsitesService) {}

  @Get('website-templates')
  @RequirePermissions('website:read')
  templates(@CurrentUser() user: AuthenticatedUser) {
    return this.websites.listTemplates(user);
  }

  @Post('website-templates')
  @RequirePermissions('website:write')
  createTemplate(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateTemplateDto) {
    return this.websites.createTemplate(user, dto);
  }

  @Get('websites')
  @RequirePermissions('website:read')
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.websites.list(user);
  }

  @Post('websites')
  @RequirePermissions('website:write')
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateWebsiteDto) {
    return this.websites.create(user, dto);
  }

  @Get('websites/:id')
  @RequirePermissions('website:read')
  get(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.websites.get(user, id);
  }

  @Patch('websites/:id')
  @RequirePermissions('website:write')
  update(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: UpdateWebsiteDto) {
    return this.websites.update(user, id, dto);
  }

  @Post('websites/:id/pages')
  @RequirePermissions('website:write')
  createPage(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: CreatePageDto) {
    return this.websites.createPage(user, id, dto);
  }

  @Patch('websites/:id/pages/:pageId')
  @RequirePermissions('website:write')
  updatePage(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Param('pageId') pageId: string,
    @Body() dto: UpdatePageDto,
  ) {
    return this.websites.updatePage(user, id, pageId, dto);
  }

  @Delete('websites/:id/pages/:pageId')
  @RequirePermissions('website:write')
  deletePage(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Param('pageId') pageId: string,
  ) {
    return this.websites.deletePage(user, id, pageId);
  }

  @Put('websites/:id/pages/:pageId/sections')
  @RequirePermissions('website:write')
  saveSections(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Param('pageId') pageId: string,
    @Body() dto: SaveSectionsDto,
  ) {
    return this.websites.saveSections(user, id, pageId, dto);
  }

  @Post('websites/:id/publish')
  @RequirePermissions('website:publish')
  publish(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateWebsiteDto,
  ) {
    return this.websites.publish(user, id, dto.publicationNote);
  }

  @Get('websites/:id/versions')
  @RequirePermissions('website:read')
  versions(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.websites.listVersions(user, id);
  }

  @Post('websites/:id/versions/:versionId/restore')
  @RequirePermissions('website:write')
  restore(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Param('versionId') versionId: string,
  ) {
    return this.websites.restoreVersion(user, id, versionId);
  }

  @Post('websites/:id/apply-template/:templateId')
  @RequirePermissions('website:write')
  applyTemplate(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Param('templateId') templateId: string,
  ) {
    return this.websites.applyTemplate(user, id, templateId);
  }

  @Post('websites/:id/domains')
  @RequirePermissions('website:write')
  addDomain(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: CreateDomainDto) {
    return this.websites.addDomain(user, id, dto);
  }

  @Post('websites/:id/domains/:domainId/verify')
  @RequirePermissions('website:write')
  verifyDomain(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Param('domainId') domainId: string,
  ) {
    return this.websites.verifyDomain(user, id, domainId);
  }

  @Delete('websites/:id/domains/:domainId')
  @RequirePermissions('website:write')
  removeDomain(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Param('domainId') domainId: string,
  ) {
    return this.websites.removeDomain(user, id, domainId);
  }
}
