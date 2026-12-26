import { Body, Controller, Get, Param, Patch, Post, Query, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/auth.types';
import { BookingsService } from './bookings.service';
import {
  CreateBookingDto,
  CreateLogisticsDto,
  CreateQuoteDto,
  UpdateBookingStatusDto,
} from './bookings.dto';

@ApiTags('Bookings')
@ApiBearerAuth()
@Controller()
export class BookingsController {
  constructor(private readonly bookings: BookingsService) {}

  @Get('bookings')
  @RequirePermissions('booking:read')
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('status') status?: string,
    @Query('artistId') artistId?: string,
  ) {
    return this.bookings.list(user, { status, artistId });
  }

  @Post('bookings')
  @RequirePermissions('booking:write')
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateBookingDto) {
    return this.bookings.create(user, dto);
  }

  @Get('bookings/:id')
  @RequirePermissions('booking:read')
  get(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.bookings.get(user, id);
  }

  @Patch('bookings/:id/status')
  @RequirePermissions('booking:write')
  status(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: UpdateBookingStatusDto) {
    return this.bookings.updateStatus(user, id, dto);
  }

  @Post('bookings/:id/quotes')
  @RequirePermissions('finance:write')
  createQuote(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: CreateQuoteDto) {
    return this.bookings.createQuote(user, id, dto);
  }

  @Post('bookings/:id/quotes/:quoteId/accept')
  @RequirePermissions('booking:write')
  acceptQuote(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Param('quoteId') quoteId: string,
  ) {
    return this.bookings.acceptQuote(user, id, quoteId);
  }

  @Get('bookings/:id/quotes/:quoteId/pdf')
  @RequirePermissions('booking:read')
  async quotePdf(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Param('quoteId') quoteId: string,
    @Res() res: Response,
  ) {
    const file = await this.bookings.getQuoteFile(user, id, quoteId);
    return this.bookings.streamFile(user, file.id, res);
  }

  @Get('bookings/:id/quote-pdf')
  @RequirePermissions('booking:read')
  async latestQuotePdf(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const file = await this.bookings.getLatestQuoteFile(user, id);
    return this.bookings.streamFile(user, file.id, res);
  }

  @Post('bookings/:id/logistics')
  @RequirePermissions('booking:write')
  logistics(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: CreateLogisticsDto) {
    return this.bookings.addLogistics(user, id, dto);
  }

  @Get('events')
  @RequirePermissions('booking:read')
  events(@CurrentUser() user: AuthenticatedUser, @Query('artistId') artistId?: string) {
    return this.bookings.listEvents(user, artistId);
  }
}
