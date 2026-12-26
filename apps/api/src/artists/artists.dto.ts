import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Length,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

const statuses = ['prospect', 'active', 'paused', 'archived'] as const;

export class CreateArtistDto {
  @IsString()
  @Length(2, 140)
  stageName!: string;

  @IsOptional()
  @IsString()
  @MaxLength(180)
  legalName?: string;

  @IsOptional()
  @IsIn(statuses)
  status?: (typeof statuses)[number];

  @IsOptional()
  @IsUUID()
  genreId?: string;

  @IsOptional()
  @IsUUID()
  subgenreId?: string;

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
  @MaxLength(400)
  shortBio?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20000)
  bio?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  phone?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  birthDate?: string;

  @IsOptional()
  @Matches(/^\d{4}$/)
  debutYear?: string;

  @IsOptional()
  @IsUrl({ require_tld: false })
  imageUrl?: string;

  @IsOptional()
  @IsUrl({ require_tld: false })
  heroImageUrl?: string;

  @IsOptional()
  @Matches(/^#[0-9a-fA-F]{6}$/)
  accentColor?: string;

  @IsOptional()
  @IsUrl({ require_tld: false })
  spotifyUrl?: string;

  @IsOptional()
  @IsUrl({ require_tld: false })
  appleMusicUrl?: string;

  @IsOptional()
  @IsUrl({ require_tld: false })
  youtubeUrl?: string;

  @IsOptional()
  @IsUrl({ require_tld: false })
  instagramUrl?: string;

  @IsOptional()
  @IsUrl({ require_tld: false })
  tiktokUrl?: string;

  @IsOptional()
  @IsUrl({ require_tld: false })
  facebookUrl?: string;
}

export class UpdateArtistDto extends CreateArtistDto {
  @IsOptional()
  @IsString()
  @Length(2, 140)
  declare stageName: string;

  @IsOptional()
  @IsString()
  declare country?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  declare city?: string;

  @IsOptional()
  @IsString()
  @MaxLength(400)
  declare shortBio?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20000)
  declare bio?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  declare phone?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  declare birthDate?: string;

  @IsOptional()
  @Matches(/^\d{4}$/)
  declare debutYear?: string;
}

export class AddTeamMemberDto {
  @IsUUID()
  userId!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(80)
  roleLabel!: string;
}
