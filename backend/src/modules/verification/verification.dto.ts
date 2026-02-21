import { IsString, IsEnum, IsOptional, MinLength, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export enum InputTypeDto {
  HEADLINE = 'HEADLINE',
  CLAIM = 'CLAIM',
  URL = 'URL',
}

export class VerifyClaimDto {
  @ApiProperty({ example: 'COVID vaccine contains microchips', description: 'The claim, headline, or URL to verify' })
  @IsString()
  @MinLength(5, { message: 'Input must be at least 5 characters' })
  @MaxLength(2000, { message: 'Input must be under 2000 characters' })
  input: string;

  @ApiProperty({ enum: InputTypeDto, example: 'CLAIM' })
  @IsEnum(InputTypeDto)
  inputType: InputTypeDto;

  @ApiProperty({ required: false, example: 'Health & Science' })
  @IsOptional()
  @IsString()
  category?: string;
}

export class FactCheckResponseDto {
  id: string;
  input: string;
  inputType: string;
  verdict: string;
  confidence: number;
  explanation: string[];
  flags: Array<{ type: string; description: string; severity: number }>;
  scores: {
    clickbait: number;
    domainTrust: number;
    contextRisk: number;
    aiConfidence: number | null;
    overallRisk: number;
  };
  domain: {
    hostname: string;
    trustScore: number;
    isKnownTrusted: boolean;
    isKnownFake: boolean;
    impersonates: string | null;
  } | null;
  aiSummary: string | null;
  slug: string | null;
  createdAt: string;
}
