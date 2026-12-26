import {
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateAnalyticsMetricDto {
  @IsOptional()
  @IsUUID()
  artistId?: string;

  @IsString()
  @MinLength(2)
  @MaxLength(40)
  platform!: string;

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

  @IsString()
  @MinLength(2)
  @MaxLength(80)
  source!: string;

  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  periodStart!: string;

  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  periodEnd!: string;
}
