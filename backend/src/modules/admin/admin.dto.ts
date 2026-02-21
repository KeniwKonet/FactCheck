import { IsString, IsEmail, MinLength, IsOptional, IsEnum, IsBoolean, IsInt } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class LoginDto {
  @ApiProperty({ example: 'admin@factcheck.com' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'Admin!2025Secure' })
  @IsString()
  @MinLength(8)
  password: string;
}

export class UpdateVerdictDto {
  @ApiProperty()
  @IsString()
  verdict: 'TRUE' | 'FALSE' | 'MISLEADING' | 'UNVERIFIED' | 'SATIRE';

  @ApiProperty()
  @IsInt()
  confidence: number;

  @ApiProperty()
  @IsString({ each: true })
  explanation: string[];

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  isFeatured?: boolean;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  category?: string;
}

export class UpdateSubmissionDto {
  @ApiProperty()
  @IsString()
  status: 'PENDING' | 'REVIEWING' | 'APPROVED' | 'REJECTED' | 'PUBLISHED';

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  reviewNotes?: string;
}
