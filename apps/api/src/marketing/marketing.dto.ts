import {
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  IsUrl,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export const CAMPAIGN_STATUSES = ['draft', 'pending_approval', 'active', 'paused', 'completed', 'cancelled'] as const;

export class CreateCampaignDto {
  @IsUUID()
  artistId!: string;

  @IsString()
  @MinLength(3)
  @MaxLength(180)
  name!: string;

  @IsString()
  @MaxLength(60)
  objective!: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  startDate?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  endDate?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  budgetAmount?: number;

  @IsOptional()
  @IsString()
  @Length(3, 3)
  currency?: string;

  @IsOptional()
  @IsObject()
  audience?: Record<string, unknown>;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  territories?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  channels?: string[];
}

export class UpdateCampaignStatusDto {
  @IsIn(CAMPAIGN_STATUSES)
  status!: (typeof CAMPAIGN_STATUSES)[number];

  @IsOptional()
  @IsString()
  @MaxLength(3000)
  note?: string;
}

export const PLATFORMS = [
  // Redes sociales
  'instagram',
  'tiktok',
  'youtube',
  'facebook',
  'x',
  'threads',
  'snapchat',
  'linkedin',
  'twitch',
  'kick',
  'pinterest',
  'reddit',
  'discord',
  'telegram',
  'whatsapp',
  'vimeo',
  'bluesky',
  'mastodon',
  // Música y streaming
  'spotify',
  'apple_music',
  'amazon_music',
  'youtube_music',
  'deezer',
  'tidal',
  'soundcloud',
  'bandcamp',
  'audiomack',
  'boomplay',
  'pandora',
  'anghami',
  'other',
] as const;

export class CreateSocialAccountDto {
  @IsUUID()
  artistId!: string;

  @IsIn(PLATFORMS)
  platform!: (typeof PLATFORMS)[number];

  @IsString()
  @MinLength(1)
  @MaxLength(120)
  handle!: string;

  @IsOptional()
  @IsUrl({ require_tld: false })
  profileUrl?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  followers?: number;
}

export class CreatePublicationDto {
  @IsUUID()
  artistId!: string;

  @IsOptional()
  @IsUUID()
  campaignId?: string;

  @IsString()
  @MinLength(3)
  @MaxLength(180)
  title!: string;

  @IsString()
  @MinLength(3)
  @MaxLength(5000)
  baseText!: string;

  @IsOptional()
  @IsArray()
  @IsUUID(undefined, { each: true })
  mediaFileIds?: string[];

  @IsOptional()
  @IsUrl({ require_tld: false })
  linkUrl?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  hashtags?: string[];

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}T/)
  scheduledFor?: string;

  @IsArray()
  @IsIn(PLATFORMS, { each: true })
  platforms!: Array<(typeof PLATFORMS)[number]>;
}

export class SchedulePublicationDto {
  @Matches(/^\d{4}-\d{2}-\d{2}T/)
  scheduledFor!: string;
}

export class CreateInfluencerDto {
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  name!: string;

  @IsOptional()
  @IsString()
  @Length(2, 2)
  country?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  city?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  niche?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  followers?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  engagementRate?: number;

  @IsOptional()
  @IsEmail()
  contactEmail?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  rateAmount?: number;

  @IsOptional()
  @IsString()
  @Length(3, 3)
  currency?: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  notes?: string;
}

export class CreateSocialMetricDto {
  @IsUUID()
  artistId!: string;

  @IsIn(PLATFORMS)
  platform!: (typeof PLATFORMS)[number];

  @IsString()
  @MinLength(2)
  @MaxLength(60)
  metricKey!: string;

  @IsNumber()
  @Min(0)
  value!: number;

  @IsOptional()
  @IsIn(['organic', 'paid'])
  kind?: 'organic' | 'paid';

  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  periodStart!: string;

  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  periodEnd!: string;
}

export class CreateNewsletterDto {
  @IsOptional()
  @IsUUID()
  artistId?: string;

  @IsString()
  @MinLength(3)
  @MaxLength(200)
  subject!: string;

  @IsString()
  @MinLength(20)
  @MaxLength(50000)
  body!: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}T/)
  scheduledFor?: string;
}

export class PublicFanSubscriptionDto {
  @IsString()
  @MinLength(2)
  @MaxLength(140)
  artistSlug!: string;

  @IsEmail()
  email!: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  name?: string;

  @IsOptional()
  @IsString()
  @Length(2, 2)
  country?: string;

  @IsBoolean()
  consent!: boolean;
}
