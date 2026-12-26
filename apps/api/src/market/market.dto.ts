import {
  IsIn,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateResearchDto {
  @IsOptional()
  @IsUUID()
  artistId?: string;

  @IsString()
  @Length(2, 2)
  country!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  city?: string;

  @IsOptional()
  @IsUUID()
  genreId?: string;

  @IsString()
  @MinLength(3)
  @MaxLength(80)
  source!: string;

  @IsObject()
  observed!: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  estimated?: Record<string, unknown>;
}

export const SCORE_KEYS = [
  'demand',
  'growth',
  'affinity',
  'competition',
  'monetization',
  'acquisitionCost',
  'hiring',
] as const;

export class CreateOpportunityDto {
  @IsOptional()
  @IsUUID()
  artistId?: string;

  @IsString()
  @Length(2, 2)
  country!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  city?: string;

  @IsOptional()
  @IsUUID()
  genreId?: string;

  @IsString()
  @MinLength(3)
  @MaxLength(180)
  title!: string;

  @IsNumber()
  @Min(0)
  @Max(100)
  demandScore!: number;

  @IsNumber()
  @Min(0)
  @Max(100)
  growthScore!: number;

  @IsNumber()
  @Min(0)
  @Max(100)
  affinityScore!: number;

  /** A mayor competencia, menor atractivo: se invierte en el cálculo. */
  @IsNumber()
  @Min(0)
  @Max(100)
  competitionScore!: number;

  @IsNumber()
  @Min(0)
  @Max(100)
  monetizationScore!: number;

  @IsNumber()
  @Min(0)
  @Max(100)
  acquisitionCostScore!: number;

  @IsNumber()
  @Min(0)
  @Max(100)
  hiringScore!: number;

  @IsOptional()
  @IsObject()
  weights?: Record<string, number>;

  @IsString()
  @MinLength(20)
  @MaxLength(4000)
  rationale!: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  dataMode?: string;
}

export class UpdateOpportunityStatusDto {
  @IsIn(['new', 'analyzing', 'qualified', 'dismissed', 'converted'])
  status!: 'new' | 'analyzing' | 'qualified' | 'dismissed' | 'converted';
}
