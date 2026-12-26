import { IsArray, IsObject, IsOptional, IsString, MinLength } from 'class-validator';

export class SaveCredentialsDto {
  @IsObject()
  credentials!: Record<string, string>;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  scopes?: string[];
}

export class ConnectIntegrationDto {
  @IsString()
  @MinLength(1)
  provider!: string;
}
