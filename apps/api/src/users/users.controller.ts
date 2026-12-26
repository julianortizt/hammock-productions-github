import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/auth.types';
import { UsersService } from './users.service';
import { CreateRoleDto, CreateUserDto, UpdateUserDto } from './users.dto';

@ApiTags('Users')
@ApiBearerAuth()
@Controller()
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get('users')
  @RequirePermissions('user:read')
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.users.list(user.orgId);
  }

  @Post('users')
  @RequirePermissions('user:write')
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateUserDto) {
    return this.users.create(user, dto);
  }

  @Patch('users/:id')
  @RequirePermissions('user:write')
  update(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: UpdateUserDto) {
    return this.users.update(user, id, dto);
  }

  @Get('roles')
  @RequirePermissions('user:read')
  roles(@CurrentUser() user: AuthenticatedUser) {
    return this.users.listRoles(user.orgId);
  }

  @Post('roles')
  @RequirePermissions('user:write')
  createRole(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateRoleDto) {
    return this.users.createRole(user, dto);
  }

  @Get('permissions')
  @RequirePermissions('user:read')
  permissions() {
    return this.users.listPermissions();
  }
}
