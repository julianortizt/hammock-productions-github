import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/auth.types';
import { CommerceService } from './commerce.service';
import {
  CreateOrderDto,
  CreateProductDto,
  UpdateOrderStatusDto,
  UpdateProductDto,
} from './commerce.dto';

@ApiTags('Commerce')
@ApiBearerAuth()
@Controller('commerce')
export class CommerceController {
  constructor(private readonly commerce: CommerceService) {}

  @Get('summary')
  @RequirePermissions('product:read')
  summary(@CurrentUser() user: AuthenticatedUser) {
    return this.commerce.summary(user);
  }

  @Get('products')
  @RequirePermissions('product:read')
  products(@CurrentUser() user: AuthenticatedUser, @Query('artistId') artistId?: string) {
    return this.commerce.listProducts(user, artistId);
  }

  @Post('products')
  @RequirePermissions('product:write')
  createProduct(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateProductDto) {
    return this.commerce.createProduct(user, dto);
  }

  @Patch('products/:id')
  @RequirePermissions('product:write')
  updateProduct(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateProductDto,
  ) {
    return this.commerce.updateProduct(user, id, dto);
  }

  @Get('orders')
  @RequirePermissions('product:read')
  orders(@CurrentUser() user: AuthenticatedUser) {
    return this.commerce.listOrders(user);
  }

  @Post('orders')
  @RequirePermissions('product:write')
  createOrder(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateOrderDto) {
    return this.commerce.createOrder(user, dto);
  }

  @Patch('orders/:id/status')
  @RequirePermissions('product:write')
  updateOrder(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateOrderStatusDto,
  ) {
    return this.commerce.updateOrderStatus(user, id, dto.status);
  }
}
