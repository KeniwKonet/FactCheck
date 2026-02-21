import {
  Controller, Post, Get, Put, Patch, Body, Param, Query,
  UseGuards, Request, HttpCode, HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { JwtAuthGuard } from './jwt-auth.guard';
import { AdminService } from './admin.service';
import { LoginDto, UpdateVerdictDto, UpdateSubmissionDto } from './admin.dto';

@ApiTags('admin')
@Controller('admin')
export class AdminController {
  constructor(private readonly service: AdminService) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Admin login' })
  async login(@Body() dto: LoginDto) {
    return this.service.login(dto);
  }

  @Get('dashboard')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get dashboard statistics' })
  async getDashboard() {
    return this.service.getDashboardStats();
  }

  @Get('submissions')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'offset', required: false, type: Number })
  async getSubmissions(@Query('status') status?: string, @Query('limit') limit?: number, @Query('offset') offset?: number) {
    return this.service.getSubmissions(status, limit || 50, offset || 0);
  }

  @Put('submissions/:id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  async updateSubmission(@Param('id') id: string, @Body() dto: UpdateSubmissionDto, @Request() req: any) {
    return this.service.updateSubmission(id, dto, req.user.id);
  }

  @Put('factchecks/:id/verdict')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  async updateVerdict(@Param('id') id: string, @Body() dto: UpdateVerdictDto, @Request() req: any) {
    return this.service.updateVerdict(id, dto, req.user.id);
  }

  @Patch('factchecks/:id/featured')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  async toggleFeatured(@Param('id') id: string, @Request() req: any) {
    return this.service.toggleFeatured(id, req.user.id);
  }

  @Get('domains/flagged')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  async getFlaggedDomains(@Query('limit') limit?: number) {
    return this.service.getFlaggedDomains(limit || 50);
  }

  @Get('audit-log')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  async getAuditLog(@Query('limit') limit?: number, @Query('offset') offset?: number) {
    return this.service.getAuditLog(limit || 100, offset || 0);
  }
}
