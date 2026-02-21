import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  Query,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiQuery } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { VerificationService } from './verification.service';
import { VerifyClaimDto, FactCheckResponseDto } from './verification.dto';

@ApiTags('verification')
@Controller('verify')
export class VerificationController {
  constructor(private readonly service: VerificationService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60000 } }) // 10 checks per minute
  @ApiOperation({ summary: 'Verify a claim, headline, or URL' })
  @ApiResponse({ status: 200, description: 'Verification result' })
  @ApiResponse({ status: 429, description: 'Rate limit exceeded' })
  async verify(@Body() dto: VerifyClaimDto): Promise<FactCheckResponseDto> {
    return this.service.verify(dto);
  }

  @Get('featured')
  @ApiOperation({ summary: 'Get featured fact-checks' })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'verdict', required: false, enum: ['TRUE', 'FALSE', 'MISLEADING', 'UNVERIFIED', 'SATIRE', 'ALL'] })
  async getFeatured(
    @Query('limit') limit?: number,
    @Query('verdict') verdict?: string,
  ) {
    return this.service.getFeatured(limit || 10, verdict);
  }

  @Get('recent')
  @ApiOperation({ summary: 'Get recent fact-checks with pagination' })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'offset', required: false, type: Number })
  async getRecent(
    @Query('limit') limit?: number,
    @Query('offset') offset?: number,
  ) {
    return this.service.getRecent(limit || 20, offset || 0);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a fact-check by ID' })
  @ApiResponse({ status: 200, description: 'Fact-check result' })
  @ApiResponse({ status: 404, description: 'Not found' })
  async getById(@Param('id') id: string): Promise<FactCheckResponseDto> {
    return this.service.getById(id);
  }

  @Get('slug/:slug')
  @ApiOperation({ summary: 'Get a fact-check by SEO slug' })
  async getBySlug(@Param('slug') slug: string): Promise<FactCheckResponseDto> {
    return this.service.getBySlug(slug);
  }
}
