import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import type { AuthenticatedUser } from '../common/auth.types';
import { AuditService, type AuditFilters } from './audit.service';

@ApiTags('Audit')
@ApiBearerAuth()
@Controller('audit')
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get()
  @RequirePermissions('audit:read')
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('limit') limit?: string,
    @Query('action') action?: string,
    @Query('entityType') entityType?: string,
    @Query('actorId') actorId?: string,
  ) {
    const filters: AuditFilters = {
      limit: limit ? Number(limit) : undefined,
      action: action?.slice(0, 80) || undefined,
      entityType: entityType?.slice(0, 60) || undefined,
      actorId: actorId?.slice(0, 80) || undefined,
    };
    return this.audit.list(user, filters);
  }

  @Get('summary')
  @RequirePermissions('audit:read')
  summary(@CurrentUser() user: AuthenticatedUser) {
    return this.audit.summary(user);
  }
}
