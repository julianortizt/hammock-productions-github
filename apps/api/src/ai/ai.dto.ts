import { IsIn, IsObject, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

export const AI_TASKS = [
  'artist_bio',
  'press_release',
  'social_caption',
  'campaign_ideas',
  'email_draft',
  'contract_summary',
  'talent_summary',
  'market_brief',
] as const;

export class AiAssistDto {
  @IsIn(AI_TASKS)
  task!: (typeof AI_TASKS)[number];

  @IsOptional()
  @IsUUID()
  artistId?: string;

  @IsString()
  @MinLength(5)
  @MaxLength(8000)
  input!: string;

  @IsOptional()
  @IsObject()
  context?: Record<string, unknown>;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  locale?: string;
}
