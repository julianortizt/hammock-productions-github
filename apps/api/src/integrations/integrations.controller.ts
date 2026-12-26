import { Body, Controller, Delete, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/auth.types';
import { IntegrationsService } from './integrations.service';
import { SaveCredentialsDto } from './integrations.dto';

@ApiTags('Integrations')
@ApiBearerAuth()
@Controller('integrations')
export class IntegrationsController {
  constructor(private readonly integrations: IntegrationsService) {}

  @Get('catalog')
  @RequirePermissions('integration:read')
  catalog() {
    return this.integrations.catalog();
  }

  @Get()
  @RequirePermissions('integration:read')
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.integrations.list(user);
  }

  @Post(':provider/credentials')
  @RequirePermissions('integration:write')
  save(
    @CurrentUser() user: AuthenticatedUser,
    @Param('provider') provider: string,
    @Body() dto: SaveCredentialsDto,
  ) {
    return this.integrations.saveCredentials(user, provider, dto);
  }

  @Post(':provider/test')
  @RequirePermissions('integration:write')
  test(@CurrentUser() user: AuthenticatedUser, @Param('provider') provider: string) {
    return this.integrations.test(user, provider);
  }

  @Delete(':provider')
  @RequirePermissions('integration:write')
  disconnect(@CurrentUser() user: AuthenticatedUser, @Param('provider') provider: string) {
    return this.integrations.disconnect(user, provider);
  }
}
