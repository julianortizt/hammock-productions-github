import { Body, Controller, Get, Headers, HttpCode, Param, Post, Query, RawBodyRequest, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { Public } from '../common/decorators/public.decorator';
import { PublicService } from './public.service';
import { PublicContactDto, PublicOrderDto, PublicTrackDto } from './public.dto';
import { PublicApplicationDto } from '../talent/talent.dto';
import { PublicBookingDto } from '../bookings/bookings.dto';
import { PublicFanSubscriptionDto } from '../marketing/marketing.dto';

@ApiTags('Public')
@Public()
@Controller('public')
export class PublicController {
  constructor(private readonly publicService: PublicService) {}

  @Get('site-domain')
  @Throttle({ default: { limit: 240, ttl: 60_000 } })
  domain(@Query('host') host?: string) {
    return this.publicService.resolveArtistDomain(host ?? '');
  }

  @Get('roster')
  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  roster(@Headers('host') host?: string, @Query('org') org?: string) {
    return this.publicService.roster(host, org);
  }

  @Get('sites/:artistSlug')
  @Throttle({ default: { limit: 240, ttl: 60_000 } })
  site(
    @Param('artistSlug') artistSlug: string,
    @Headers('host') host?: string,
    @Query('org') org?: string,
  ) {
    return this.publicService.site(artistSlug, host, org);
  }

  @Get('podcasts')
  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  podcasts(@Headers('host') host?: string, @Query('org') org?: string) {
    return this.publicService.podcasts(host, org);
  }

  @Post('sites/:artistSlug/orders')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  order(
    @Param('artistSlug') artistSlug: string,
    @Body() dto: PublicOrderDto,
    @Headers('host') host?: string,
    @Query('org') org?: string,
  ) {
    return this.publicService.createStoreOrder(artistSlug, dto, host, org);
  }

  @Get('talent/calls')
  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  calls(@Headers('host') host?: string, @Query('org') org?: string) {
    return this.publicService.openCalls(host, org);
  }

  @Post('talent/applications')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  apply(
    @Body() dto: PublicApplicationDto,
    @Headers('host') host?: string,
    @Query('org') org?: string,
  ) {
    return this.publicService.apply(dto, host, org);
  }

  @Post('bookings')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  booking(
    @Body() dto: PublicBookingDto,
    @Req() req: Request,
    @Headers('host') host?: string,
    @Query('org') org?: string,
  ) {
    return this.publicService.requestBooking(dto, host, org, req.ip);
  }

  @Post('fans')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  subscribe(
    @Body() dto: PublicFanSubscriptionDto,
    @Headers('host') host?: string,
    @Query('org') org?: string,
  ) {
    return this.publicService.subscribeFan(dto, host, org);
  }

  @Post('contact')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  contact(
    @Body() dto: PublicContactDto,
    @Headers('host') host?: string,
    @Query('org') org?: string,
  ) {
    return this.publicService.contact(dto, host, org);
  }

  @Post('track')
  @HttpCode(200)
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  track(
    @Body() dto: PublicTrackDto,
    @Req() req: Request,
    @Headers('host') host?: string,
    @Query('org') org?: string,
  ) {
    return this.publicService.track(
      dto,
      { ip: req.ip, userAgent: req.headers['user-agent'] },
      host,
      org,
    );
  }

  @Post('payments/stripe/webhook')
  @HttpCode(200)
  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  stripeWebhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('stripe-signature') signature?: string,
  ) {
    return this.publicService.handleStripeWebhook(req.rawBody, signature);
  }
}
