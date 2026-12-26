import { IsIn, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

export class CreateNotificationDto {
  @IsOptional()
  @IsUUID()
  userId?: string;

  @IsOptional()
  @IsIn(['in_app', 'email', 'sms', 'whatsapp'])
  channel?: 'in_app' | 'email' | 'sms' | 'whatsapp';

  @IsString()
  @MinLength(2)
  @MaxLength(60)
  type!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(180)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  body?: string;
}
