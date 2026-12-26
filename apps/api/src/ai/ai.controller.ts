import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/auth.types';
import { AiService } from './ai.service';
import { AiAssistDto } from './ai.dto';

@ApiTags('AI')
@ApiBearerAuth()
@Controller('ai')
export class AiController {
  constructor(private readonly ai: AiService) {}

  @Get('status')
  @RequirePermissions('ai:read')
  status(@CurrentUser() user: AuthenticatedUser) {
    return this.ai.status(user);
  }

  @Post('assist')
  @RequirePermissions('ai:use')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  assist(@CurrentUser() user: AuthenticatedUser, @Body() dto: AiAssistDto) {
    return this.ai.assist(user, dto);
  }
}
