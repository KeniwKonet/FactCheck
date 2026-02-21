import { Controller, Get, Post, Body, Query, Ip, Headers } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { AnalyticsService } from './analytics.service';

@ApiTags('analytics')
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly service: AnalyticsService) {}

  @Post('track')
  @ApiOperation({ summary: 'Track an analytics event' })
  async track(
    @Body() body: { event: string; factCheckId?: string; metadata?: any },
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string,
  ) {
    await this.service.track(body.event, body.factCheckId, body.metadata, ip, userAgent);
    return { ok: true };
  }

  @Get('events')
  @ApiOperation({ summary: 'Get event counts' })
  async getEventCounts(@Query('days') days?: number) {
    return this.service.getEventCounts(days || 30);
  }

  @Get('daily')
  @ApiOperation({ summary: 'Get daily check counts' })
  async getDailyChecks(@Query('days') days?: number) {
    return this.service.getDailyChecks(days || 30);
  }

  @Get('top-flagged')
  @ApiOperation({ summary: 'Get top flagged claims' })
  async getTopFlagged(@Query('limit') limit?: number) {
    return this.service.getTopFlaggedClaims(limit || 10);
  }
}
