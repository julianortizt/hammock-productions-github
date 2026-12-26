import {
  IsDateString,
  IsIn,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Length,
  MaxLength,
} from 'class-validator';

export const PODCAST_STATUSES = ['active', 'draft'] as const;

export class CreatePodcastDto {
  @IsUUID()
  artistId!: string;

  @IsString()
  @Length(3, 180)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(10000)
  description?: string;
}

export class UpdatePodcastDto {
  @IsOptional()
  @IsString()
  @Length(3, 180)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10000)
  description?: string;

  @IsOptional()
  @IsIn(PODCAST_STATUSES as unknown as string[])
  status?: (typeof PODCAST_STATUSES)[number];
}

export class CreateEpisodeDto {
  @IsString()
  @Length(3, 180)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(10000)
  description?: string;

  @IsOptional()
  @IsUrl()
  audioUrl?: string;

  @IsOptional()
  @IsDateString()
  publishedAt?: string;
}

export class UpdateEpisodeDto {
  @IsOptional()
  @IsString()
  @Length(3, 180)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10000)
  description?: string;

  @IsOptional()
  @IsUrl()
  audioUrl?: string;

  @IsOptional()
  @IsDateString()
  publishedAt?: string;
}
