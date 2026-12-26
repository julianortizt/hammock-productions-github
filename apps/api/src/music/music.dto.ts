import {
  IsBoolean,
  IsInt,
  IsISO8601,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  IsUrl,
  Length,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateWorkDto {
  @IsString()
  @Length(2, 200)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  iswc?: string;

  @IsOptional()
  @IsUUID()
  genreId?: string;

  @IsOptional()
  @IsString()
  @Length(2, 10)
  language?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50000)
  lyrics?: string;
}

export class CreateRecordingDto {
  @IsUUID()
  artistId!: string;

  @IsOptional()
  @IsUUID()
  workId?: string;

  @IsString()
  @Length(2, 200)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  isrc?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  version?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  durationSeconds?: number;

  @IsOptional()
  @IsUrl({ require_tld: false })
  masterUrl?: string;

  @IsOptional()
  @IsBoolean()
  isExplicit?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  releaseDate?: string;
}

export class CreateReleaseDto {
  @IsUUID()
  artistId!: string;

  @IsString()
  @Length(2, 200)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  type?: 'single' | 'ep' | 'album';

  @IsOptional()
  @IsString()
  @MaxLength(20)
  upc?: string;

  @IsOptional()
  @IsUrl({ require_tld: false })
  coverUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  releaseDate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  distributor?: string;
}

export class CreateRightsHolderDto {
  @IsString()
  @Length(2, 180)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  type?: 'person' | 'company';

  @IsOptional()
  @IsString()
  @MaxLength(60)
  taxId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(180)
  email?: string;

  @IsOptional()
  @IsString()
  @Length(2, 2)
  country?: string;
}

export class CreateRightsAssignmentDto {
  @IsOptional()
  @IsUUID()
  workId?: string;

  @IsOptional()
  @IsUUID()
  recordingId?: string;

  @IsUUID()
  holderId!: string;

  @IsString()
  @MaxLength(60)
  rightType!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  territory?: string;

  @IsNumber()
  @Min(0)
  sharePercent!: number;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  startDate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  endDate?: string;
}

export class CreateLicenseDto {
  @IsOptional()
  @IsUUID()
  workId?: string;

  @IsOptional()
  @IsUUID()
  recordingId?: string;

  @IsString()
  @Length(2, 180)
  licenseeName!: string;

  @IsString()
  @MaxLength(120)
  territory!: string;

  @IsString()
  @MaxLength(60)
  usageType!: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  startDate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  endDate?: string;

  @IsOptional()
  @IsNumber()
  feeAmount?: number;

  @IsOptional()
  @IsString()
  @Length(3, 3)
  currency?: string;
}
