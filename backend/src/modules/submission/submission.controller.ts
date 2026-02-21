import {
  Controller, Post, Get, Body, Query,
  HttpCode, HttpStatus, Ip,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiQuery } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SubmissionService } from './submission.service';
import { CreateSubmissionDto } from './submission.dto';

@ApiTags('submissions')
@Controller('submissions')
export class SubmissionController {
  constructor(private readonly service: SubmissionService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Throttle({ default: { limit: 5, ttl: 3600000 } }) // 5 per hour
  @ApiOperation({ summary: 'Submit a claim for manual review' })
  @ApiResponse({ status: 201, description: 'Submission created' })
  @ApiResponse({ status: 400, description: 'Validation error or rate limit' })
  async create(@Body() dto: CreateSubmissionDto, @Ip() ip: string) {
    return this.service.create(dto, ip);
  }

  @Get('stats')
  @ApiOperation({ summary: 'Get submission statistics' })
  async getStats() {
    return this.service.getStats();
  }
}
