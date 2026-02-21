import { IsString, IsOptional, IsEmail, MinLength, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateSubmissionDto {
  @ApiProperty({ example: 'Claim that needs checking' })
  @IsString()
  @MinLength(10)
  @MaxLength(2000)
  claim: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  sourceUrl?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  category?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsEmail()
  submitterEmail?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  submitterName?: string;

  @ApiProperty({ required: false, description: 'reCAPTCHA token' })
  @IsOptional()
  @IsString()
  captchaToken?: string;
}

export class UpdateSubmissionStatusDto {
  @IsString()
  status: 'PENDING' | 'REVIEWING' | 'APPROVED' | 'REJECTED' | 'PUBLISHED';

  @IsOptional()
  @IsString()
  reviewNotes?: string;
}
