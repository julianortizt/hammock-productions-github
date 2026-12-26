import {
  IsArray,
  IsEmail,
  IsIn,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export const BOOKING_STATUSES = [
  'received',
  'pending',
  'evaluating',
  'quote_sent',
  'negotiating',
  'approved',
  'contract_pending',
  'deposit_pending',
  'confirmed',
  'in_progress',
  'completed',
  'cancelled',
] as const;

export class CreateBookingDto {
  @IsUUID()
  artistId!: string;

  @IsOptional()
  @IsUUID()
  contactId?: string;

  @IsString()
  @MinLength(3)
  @MaxLength(180)
  eventName!: string;

  @IsString()
  @MaxLength(60)
  eventType!: string;

  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  eventDate!: string;

  @IsOptional()
  @Matches(/^\d{2}:\d{2}$/)
  startTime?: string;

  @IsOptional()
  @Matches(/^\d{2}:\d{2}$/)
  endTime?: string;

  @IsOptional()
  @IsString()
  @MaxLength(180)
  venueName?: string;

  @IsString()
  @MaxLength(120)
  city!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(2)
  country!: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  capacity?: number;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  audienceType?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  budgetAmount?: number;

  @IsOptional()
  @IsString()
  @Length(3, 3)
  currency?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  services?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  technicalRequirements?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  notes?: string;
}

export class PublicBookingDto {
  @IsString()
  @MinLength(2)
  @MaxLength(140)
  artistSlug!: string;

  @IsString()
  @MinLength(3)
  @MaxLength(180)
  eventName!: string;

  @IsString()
  @MaxLength(60)
  eventType!: string;

  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  eventDate!: string;

  @IsOptional()
  @Matches(/^\d{2}:\d{2}$/)
  startTime?: string;

  @IsOptional()
  @Matches(/^\d{2}:\d{2}$/)
  endTime?: string;

  @IsOptional()
  @IsString()
  @MaxLength(180)
  venueName?: string;

  @IsString()
  @MaxLength(120)
  city!: string;

  @IsString()
  @Length(2, 2)
  country!: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  capacity?: number;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  audienceType?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  budgetAmount?: number;

  @IsOptional()
  @IsString()
  @Length(3, 3)
  currency?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  services?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  technicalRequirements?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  notes?: string;

  @IsString()
  @MinLength(2)
  @MaxLength(160)
  contactName!: string;

  @IsOptional()
  @IsString()
  @MaxLength(180)
  company?: string;

  @IsEmail()
  contactEmail!: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  contactPhone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  taxId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  address?: string;
}

export class UpdateBookingStatusDto {
  @IsIn(BOOKING_STATUSES)
  status!: (typeof BOOKING_STATUSES)[number];

  @IsOptional()
  @IsString()
  @MaxLength(3000)
  notes?: string;
}

class QuoteItemDto {
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  description!: string;

  @IsNumber()
  @Min(0)
  quantity!: number;

  @IsNumber()
  @Min(0)
  unitPrice!: number;
}

export class CreateQuoteDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => QuoteItemDto)
  lineItems!: QuoteItemDto[];

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  taxPercent?: number;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  validUntil?: string;

  @IsOptional()
  @IsString()
  @MaxLength(3000)
  terms?: string;

  @IsOptional()
  @IsString()
  @Length(3, 3)
  currency?: string;
}

export class CreateLogisticsDto {
  @IsIn(['transport', 'lodging', 'catering', 'staff', 'equipment'])
  type!: 'transport' | 'lodging' | 'catering' | 'staff' | 'equipment';

  @IsOptional()
  @IsString()
  @MaxLength(180)
  provider?: string;

  @IsOptional()
  @IsObject()
  details?: Record<string, unknown>;

  @IsOptional()
  @IsNumber()
  @Min(0)
  costAmount?: number;

  @IsOptional()
  @IsString()
  @Length(3, 3)
  currency?: string;

  @IsOptional()
  @IsUUID()
  responsibleId?: string;
}
