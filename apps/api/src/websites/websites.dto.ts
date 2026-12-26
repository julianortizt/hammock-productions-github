import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  IsUrl,
  Matches,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export const SECTION_TYPES = [
  'hero',
  'bio',
  'music',
  'video',
  'gallery',
  'social',
  'events',
  'news',
  'press',
  'awards',
  'testimonials',
  'merch',
  'booking',
  'contact',
  'custom',
] as const;

export class CreateWebsiteDto {
  @IsUUID()
  artistId!: string;

  @IsOptional()
  @IsUUID()
  templateId?: string;
}

export class UpdateWebsiteDto {
  @IsOptional()
  @IsObject()
  theme?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  seo?: Record<string, unknown>;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  publicationNote?: string;
}

export class SectionDto {
  @IsOptional()
  @IsUUID()
  id?: string;

  @IsIn(SECTION_TYPES)
  type!: (typeof SECTION_TYPES)[number];

  @IsObject()
  content!: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  style?: Record<string, unknown>;

  @IsOptional()
  @IsBoolean()
  isVisible?: boolean;
}

export class SaveSectionsDto {
  @IsArray()
  @ArrayMaxSize(40)
  @ValidateNested({ each: true })
  @Type(() => SectionDto)
  sections!: SectionDto[];
}

export class CreateTemplateDto {
  @IsString()
  @Matches(/^[a-z0-9-]{3,80}$/)
  key!: string;

  @IsString()
  @MinLength(3)
  @MaxLength(140)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  genreKey?: string;

  @IsOptional()
  @IsString()
  @MaxLength(400)
  description?: string;

  @IsObject()
  config!: Record<string, unknown>;
}

export class CreatePageDto {
  @IsString()
  @Matches(/^[a-z0-9-]{2,60}$/, { message: 'Slug inválido: use minúsculas, números y guiones' })
  slug!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(180)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(180)
  seoTitle?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  seoDescription?: string;
}

export class UpdatePageDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(180)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(180)
  seoTitle?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  seoDescription?: string;
}

export class CreateDomainDto {
  @IsString()
  @Matches(/^(?=.{4,255}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/i, {
    message: 'Dominio inválido',
  })
  hostname!: string;
}

export class UpdateThemeDto {
  @IsOptional()
  @IsString()
  @Matches(/^#[0-9a-fA-F]{6}$/)
  bg?: string;

  @IsOptional()
  @IsString()
  @Matches(/^#[0-9a-fA-F]{6}$/)
  surface?: string;

  @IsOptional()
  @IsString()
  @Matches(/^#[0-9a-fA-F]{6}$/)
  ink?: string;

  @IsOptional()
  @IsString()
  @Matches(/^#[0-9a-fA-F]{6}$/)
  accent?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  displayFont?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  bodyFont?: string;
}
