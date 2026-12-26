import {
  IsEmail,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class LoginDto {
  @IsEmail()
  @MaxLength(180)
  email!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(200)
  password!: string;

  @IsOptional()
  @IsString()
  @Matches(/^\d{6}$/, { message: 'El código MFA debe tener 6 dígitos' })
  mfaCode?: string;

  @IsOptional()
  @IsString()
  @Length(2, 100)
  orgSlug?: string;
}

export class RefreshDto {
  @IsString()
  @MinLength(20)
  refreshToken!: string;
}

export class MfaEnableDto {
  @IsString()
  @Matches(/^\d{6}$/)
  code!: string;
}

export class MfaDisableDto {
  @IsString()
  @MinLength(1)
  password!: string;

  @IsString()
  @Matches(/^\d{6}$/)
  code!: string;
}

export class PasswordResetRequestDto {
  @IsEmail()
  email!: string;

  @IsOptional()
  @IsString()
  orgSlug?: string;
}

export class PasswordResetConfirmDto {
  @IsString()
  @MinLength(20)
  token!: string;

  @IsString()
  @MinLength(10)
  @MaxLength(200)
  newPassword!: string;
}
