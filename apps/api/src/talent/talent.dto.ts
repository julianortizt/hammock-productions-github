import {
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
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
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export const TALENT_STATUSES = [
  'received',
  'pending_review',
  'in_evaluation',
  'audition_requested',
  'second_evaluation',
  'preselected',
  'interview',
  'approved',
  'negotiating',
  'contract_pending',
  'represented',
  'rejected',
  'on_hold',
] as const;

export class CreateCallDto {
  @IsString()
  @Length(3, 180)
  title!: string;

  @IsOptional()
  @IsString()
  @Matches(/^[a-z0-9-]{3,120}$/)
  slug?: string;

  @IsOptional()
  @IsUUID()
  genreId?: string;

  @IsString()
  @MinLength(20)
  @MaxLength(10000)
  description!: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  requirements?: string;

  @IsOptional()
  @IsString()
  @Length(2, 2)
  country?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  city?: string;

  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}/, { message: 'opensAt debe ser una fecha ISO' })
  opensAt!: string;

  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}/, { message: 'closesAt debe ser una fecha ISO' })
  closesAt!: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10000)
  slots?: number;

  @IsOptional()
  @IsObject()
  formConfig?: Record<string, unknown>;
}

export class PublicApplicationDto {
  @IsOptional()
  @IsUUID()
  callId?: string;

  @IsString()
  @Length(2, 160)
  fullName!: string;

  @IsOptional()
  @IsString()
  @MaxLength(140)
  stageName?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  birthDate?: string;

  @IsOptional()
  @IsBoolean()
  isMinor?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  guardianName?: string;

  @IsOptional()
  @IsEmail()
  guardianEmail?: string;

  @IsString()
  @Length(2, 2)
  country!: string;

  @IsString()
  @Length(2, 120)
  city!: string;

  @IsOptional()
  @IsUUID()
  genreId?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(70)
  experienceYears?: number;

  @IsString()
  @MinLength(30)
  @MaxLength(8000)
  bio!: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  repertoire?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  influences?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  availability?: string;

  @IsEmail()
  email!: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  phone?: string;

  @IsOptional()
  @IsObject()
  socialLinks?: Record<string, string>;

  @IsOptional()
  @IsArray()
  @IsObject({ each: true })
  mediaLinks?: Array<Record<string, string>>;

  @IsBoolean()
  consentData!: boolean;

  @IsOptional()
  @IsBoolean()
  consentMarketing?: boolean;
}

export class UpdateApplicationStatusDto {
  @IsIn(TALENT_STATUSES)
  status!: (typeof TALENT_STATUSES)[number];

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  rejectionReason?: string;

  @IsOptional()
  @IsUUID()
  assignedTo?: string;
}

export class CreateEvaluationDto {
  @IsObject()
  criteria!: Record<string, number>;

  @IsIn(['reject', 'hold', 'audition', 'preselect', 'approve'])
  recommendation!: 'reject' | 'hold' | 'audition' | 'preselect' | 'approve';

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  comments?: string;
}

export class CreateAuditionDto {
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}T/)
  scheduledAt!: string;

  @IsIn(['virtual', 'in_person'])
  mode!: 'virtual' | 'in_person';

  @IsOptional()
  @IsString()
  @MaxLength(500)
  location?: string;

  @IsOptional()
  @IsUrl({ require_tld: false })
  meetingUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

class CriterionItemDto {
  @IsString()
  @Length(2, 60)
  key!: string;

  @IsString()
  @Length(2, 120)
  label!: string;

  @IsInt()
  @Min(1)
  @Max(100)
  weight!: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  maxScore?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateCriteriaDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CriterionItemDto)
  items!: CriterionItemDto[];

  @IsOptional()
  @IsUUID()
  callId?: string;
}
