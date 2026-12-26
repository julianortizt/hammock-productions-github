import {
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export const CONTRACT_TYPES = [
  'representation',
  'booking',
  'licensing',
  'distribution',
  'management',
  'recording',
  'publishing',
  'synchronization',
  'live',
  'producer',
  'merchandising',
  'nda',
  'other',
] as const;

export class CreateTemplateDto {
  @IsString()
  @Matches(/^[a-z0-9-]{3,80}$/)
  key!: string;

  @IsString()
  @MinLength(3)
  @MaxLength(180)
  name!: string;

  @IsString()
  @MaxLength(80)
  type!: string;

  @IsOptional()
  @IsString()
  @Length(2, 80)
  jurisdiction?: string;

  @IsString()
  @MinLength(50)
  body!: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  variables?: string[];

  @IsOptional()
  @IsBoolean()
  legalReviewRequired?: boolean;
}

export class CreateContractDto {
  @IsOptional()
  @IsUUID()
  artistId?: string;

  @IsOptional()
  @IsUUID()
  bookingId?: string;

  @IsOptional()
  @IsUUID()
  templateId?: string;

  @IsIn(CONTRACT_TYPES)
  type!: (typeof CONTRACT_TYPES)[number];

  @IsString()
  @MinLength(3)
  @MaxLength(200)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(180)
  counterpartyName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  counterpartyTaxId?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  startDate?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  endDate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  territory?: string;

  @IsOptional()
  @IsBoolean()
  exclusivity?: boolean;

  @IsOptional()
  @IsObject()
  compensation?: Record<string, unknown>;

  @IsOptional()
  @IsArray()
  @IsObject({ each: true })
  clauses?: Array<Record<string, unknown>>;

  /** Cuerpo editable manualmente o vista previa generada desde la plantilla. */
  @IsOptional()
  @IsString()
  @MaxLength(200000)
  renderedBody?: string;

  /** Variables para reemplazar en la plantilla {{variable}}. */
  @IsOptional()
  @IsObject()
  variables?: Record<string, string>;
}

export class PreviewContractDto {
  @IsOptional()
  @IsUUID()
  templateId?: string;

  @IsOptional()
  @IsObject()
  variables?: Record<string, string>;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(180)
  counterpartyName?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  startDate?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  endDate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  territory?: string;
}

export class UpdateContractDto {
  @IsOptional()
  @IsIn(CONTRACT_TYPES)
  type?: (typeof CONTRACT_TYPES)[number];

  @IsOptional()
  @IsUUID()
  templateId?: string;

  @IsOptional()
  @IsObject()
  variables?: Record<string, string>;

  /** Cuerpo editable manualmente. Si se envía, prevalece sobre la plantilla. */
  @IsOptional()
  @IsString()
  @MaxLength(200000)
  renderedBody?: string;

  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(200)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(180)
  counterpartyName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  counterpartyTaxId?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  startDate?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  endDate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  territory?: string;

  @IsOptional()
  @IsBoolean()
  exclusivity?: boolean;

  @IsOptional()
  @IsObject()
  compensation?: Record<string, unknown>;

  @IsOptional()
  @IsArray()
  @IsObject({ each: true })
  clauses?: Array<Record<string, unknown>>;
}

export class LegalReviewDto {
  @IsBoolean()
  approved!: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(3000)
  notes?: string;
}

export class SignContractDto {
  @IsString()
  @MinLength(2)
  @MaxLength(180)
  signerName!: string;

  @IsEmail()
  signerEmail!: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  signerRole?: string;

  @IsIn(['internal_evidence', 'provider'])
  method!: 'internal_evidence' | 'provider';

  @IsOptional()
  @IsString()
  @MaxLength(180)
  providerRef?: string;

  /** Aceptación explícita del firmante; sin ella no se registra la firma. */
  @IsBoolean()
  consent!: boolean;
}
