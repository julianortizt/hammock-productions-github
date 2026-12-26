import {
  ArrayUnique,
  IsArray,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateUserDto {
  @IsString()
  @Length(2, 160)
  fullName!: string;

  @IsEmail()
  @MaxLength(180)
  email!: string;

  @IsString()
  @MinLength(10)
  @MaxLength(200)
  password!: string;

  @IsString()
  @Length(2, 60)
  roleKey!: string;

  @IsOptional()
  @IsUUID()
  artistId?: string;
}

export class UpdateUserDto {
  @IsOptional()
  @IsString()
  @Length(2, 160)
  fullName?: string;

  @IsOptional()
  @IsIn(['active', 'invited', 'suspended'])
  status?: 'active' | 'invited' | 'suspended';

  @IsOptional()
  @IsString()
  roleKey?: string;

  @IsOptional()
  @IsUUID()
  artistId?: string;
}

export class CreateRoleDto {
  @IsString()
  @Matches(/^[a-z0-9_]{3,60}$/)
  key!: string;

  @IsString()
  @Length(3, 100)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  description?: string;

  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  permissions!: string[];
}
