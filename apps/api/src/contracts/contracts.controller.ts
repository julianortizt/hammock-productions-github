import { Body, Controller, Get, Param, Patch, Post, Query, Req, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/auth.types';
import { ContractsService } from './contracts.service';
import {
  CreateContractDto,
  CreateTemplateDto,
  LegalReviewDto,
  PreviewContractDto,
  SignContractDto,
  UpdateContractDto,
} from './contracts.dto';

@ApiTags('Contracts')
@ApiBearerAuth()
@Controller('contracts')
export class ContractsController {
  constructor(private readonly contracts: ContractsService) {}

  @Get('templates')
  @RequirePermissions('contract:read')
  templates(@CurrentUser() user: AuthenticatedUser) {
    return this.contracts.listTemplates(user);
  }

  @Post('templates')
  @RequirePermissions('contract:write')
  createTemplate(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateTemplateDto) {
    return this.contracts.createTemplate(user, dto);
  }

  @Get()
  @RequirePermissions('contract:read')
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('status') status?: string,
    @Query('artistId') artistId?: string,
  ) {
    return this.contracts.list(user, { status, artistId });
  }

  @Get('expiring')
  @RequirePermissions('contract:read')
  expiring(@CurrentUser() user: AuthenticatedUser) {
    return this.contracts.expiringSoon(user);
  }

  @Post('preview')
  @RequirePermissions('contract:read')
  preview(@CurrentUser() user: AuthenticatedUser, @Body() dto: PreviewContractDto) {
    return this.contracts.preview(user, dto);
  }

  @Post()
  @RequirePermissions('contract:write')
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateContractDto) {
    return this.contracts.create(user, dto);
  }

  @Get(':id')
  @RequirePermissions('contract:read')
  get(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.contracts.get(user, id);
  }

  @Patch(':id')
  @RequirePermissions('contract:write')
  update(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: UpdateContractDto) {
    return this.contracts.update(user, id, dto);
  }

  @Post(':id/legal-review')
  @RequirePermissions('contract:legal_review')
  review(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: LegalReviewDto) {
    return this.contracts.legalReview(user, id, dto);
  }

  @Post(':id/sign')
  @RequirePermissions('contract:sign')
  sign(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: SignContractDto,
    @Req() req: Request,
  ) {
    return this.contracts.sign(user, id, dto, req.ip, req.headers['user-agent']);
  }

  @Patch(':id/status')
  @RequirePermissions('contract:write')
  status(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body('status') status: string) {
    return this.contracts.changeStatus(user, id, status);
  }

  @Get(':id/pdf')
  @RequirePermissions('contract:read')
  async pdf(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const file = await this.contracts.downloadPdf(user, id);
    return this.contracts.streamFile(user, file.id, res);
  }
}
