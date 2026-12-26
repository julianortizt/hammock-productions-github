import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/auth.types';
import { TalentService } from './talent.service';
import {
  CreateAuditionDto,
  CreateCallDto,
  CreateEvaluationDto,
  UpdateApplicationStatusDto,
  UpdateCriteriaDto,
} from './talent.dto';

@ApiTags('Talent')
@ApiBearerAuth()
@Controller('talent')
export class TalentController {
  constructor(private readonly talent: TalentService) {}

  @Get('calls')
  @RequirePermissions('talent:read')
  listCalls(@CurrentUser() user: AuthenticatedUser) {
    return this.talent.listCalls(user);
  }

  @Post('calls')
  @RequirePermissions('talent:write')
  createCall(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateCallDto) {
    return this.talent.createCall(user, dto);
  }

  @Get('applications')
  @RequirePermissions('talent:read')
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('status') status?: string,
    @Query('callId') callId?: string,
    @Query('search') search?: string,
  ) {
    return this.talent.listApplications(user, { status, callId, search });
  }

  @Get('applications/:id')
  @RequirePermissions('talent:read')
  get(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.talent.getApplication(user, id);
  }

  @Patch('applications/:id/status')
  @RequirePermissions('talent:write')
  updateStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateApplicationStatusDto,
  ) {
    return this.talent.updateStatus(user, id, dto);
  }

  @Post('applications/:id/evaluations')
  @RequirePermissions('talent:write')
  evaluate(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: CreateEvaluationDto,
  ) {
    return this.talent.createEvaluation(user, id, dto);
  }

  @Post('applications/:id/auditions')
  @RequirePermissions('talent:write')
  audition(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: CreateAuditionDto,
  ) {
    return this.talent.createAudition(user, id, dto);
  }

  @Get('criteria')
  @RequirePermissions('talent:read')
  criteria(@CurrentUser() user: AuthenticatedUser) {
    return this.talent.listCriteria(user);
  }

  @Put('criteria')
  @RequirePermissions('talent:write')
  replaceCriteria(@CurrentUser() user: AuthenticatedUser, @Body() dto: UpdateCriteriaDto) {
    return this.talent.replaceCriteria(user, dto);
  }
}
