import {
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateBudgetDto {
  @IsOptional()
  @IsUUID()
  artistId?: string;

  @IsOptional()
  @IsUUID()
  campaignId?: string;

  @IsString()
  @MinLength(3)
  @MaxLength(180)
  name!: string;

  @IsString()
  @MaxLength(60)
  category!: string;

  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  periodStart!: string;

  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  periodEnd!: string;

  @IsNumber()
  @Min(0)
  plannedAmount!: number;

  @IsOptional()
  @IsString()
  @Length(3, 3)
  currency?: string;
}

export class CreateTransactionDto {
  @IsOptional()
  @IsUUID()
  artistId?: string;

  @IsIn(['income', 'expense'])
  type!: 'income' | 'expense';

  @IsString()
  @MaxLength(60)
  category!: string;

  @IsString()
  @MinLength(3)
  @MaxLength(240)
  description!: string;

  @IsNumber()
  @Min(0)
  amount!: number;

  @IsOptional()
  @IsString()
  @Length(3, 3)
  currency?: string;

  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  occurredAt!: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  referenceType?: string;

  @IsOptional()
  @IsUUID()
  referenceId?: string;
}

export class CreateCommissionDto {
  @IsUUID()
  artistId!: string;

  @IsOptional()
  @IsUUID()
  bookingId?: string;

  @IsOptional()
  @IsUUID()
  contractId?: string;

  @IsNumber()
  @Min(0)
  baseAmount!: number;

  @IsNumber()
  @Min(0)
  percent!: number;

  @IsOptional()
  @IsString()
  @Length(3, 3)
  currency?: string;
}

export class CreateInvoiceDto {
  @IsOptional()
  @IsUUID()
  bookingId?: string;

  @IsOptional()
  @IsUUID()
  contractId?: string;

  @IsString()
  @MinLength(2)
  @MaxLength(180)
  counterpartyName!: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  counterpartyTaxId?: string;

  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  issueDate!: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  dueDate?: string;

  @IsOptional()
  @IsString()
  @Length(3, 3)
  currency?: string;

  @IsNumber()
  @Min(0)
  subtotal!: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  taxes?: number;
}

export class RegisterPaymentDto {
  @IsUUID()
  invoiceId!: string;

  @IsNumber()
  @Min(0.01)
  amount!: number;

  @IsOptional()
  @IsString()
  @Length(3, 3)
  currency?: string;

  @IsString()
  @MaxLength(40)
  method!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  reference?: string;

  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  paidAt!: string;
}
