import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SubmissionStatus } from '@prisma/client';
import { PrismaService } from '../../common/prisma.service';
import { RedisService } from '../../common/redis.service';
import { CreateSubmissionDto } from './submission.dto';
import * as _sanitizeHtml from 'sanitize-html';
const sanitizeHtml = (_sanitizeHtml as any).default || _sanitizeHtml;

@Injectable()
export class SubmissionService {
  private readonly logger = new Logger(SubmissionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly config: ConfigService,
  ) {}

  async create(dto: CreateSubmissionDto, ipAddress?: string) {
    // Rate limit by IP: max 5 submissions per hour
    if (ipAddress) {
      const rateLimitKey = `submit:${ipAddress}`;
      const limited = await this.redis.isRateLimited(rateLimitKey, 5, 3600);
      if (limited) {
        throw new BadRequestException('Submission rate limit exceeded. Please try again later.');
      }
    }

    // Verify reCAPTCHA (if configured)
    if (dto.captchaToken) {
      const captchaValid = await this.verifyCaptcha(dto.captchaToken);
      if (!captchaValid) {
        throw new BadRequestException('CAPTCHA verification failed.');
      }
    }

    // Sanitize inputs
    const cleanClaim = sanitizeHtml(dto.claim.trim(), {
      allowedTags: [],
      allowedAttributes: {},
    });

    const submission = await this.prisma.submission.create({
      data: {
        claim: cleanClaim,
        sourceUrl: dto.sourceUrl?.trim(),
        category: dto.category,
        submitterEmail: dto.submitterEmail?.toLowerCase().trim(),
        submitterName: dto.submitterName?.trim() || 'anonymous',
        status: SubmissionStatus.PENDING,
      },
    });

    this.logger.log(`New submission: ${submission.id} — "${cleanClaim.substring(0, 50)}..."`);

    return {
      id: submission.id,
      status: submission.status,
      message: 'Your submission has been received and will be reviewed by our team.',
    };
  }

  async findAll(status?: string, limit = 50, offset = 0) {
    const where: any = {};
    if (status && status !== 'all') {
      where.status = status.toUpperCase() as SubmissionStatus;
    }

    const [data, total] = await Promise.all([
      this.prisma.submission.findMany({
        where,
        orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
        take: limit,
        skip: offset,
      }),
      this.prisma.submission.count({ where }),
    ]);

    return { data, total, limit, offset };
  }

  async updateStatus(
    id: string,
    status: SubmissionStatus,
    reviewNotes?: string,
    adminId?: string,
  ) {
    const submission = await this.prisma.submission.update({
      where: { id },
      data: {
        status,
        reviewNotes,
        assignedToId: adminId,
      },
    });

    // Log audit event
    if (adminId) {
      await this.prisma.auditLog.create({
        data: {
          action: `submission.${status.toLowerCase()}`,
          entityType: 'Submission',
          entityId: id,
          newValue: { status, reviewNotes },
          adminId,
        },
      });
    }

    return submission;
  }

  async getStats() {
    const [total, pending, reviewing, approved, rejected] = await Promise.all([
      this.prisma.submission.count(),
      this.prisma.submission.count({ where: { status: SubmissionStatus.PENDING } }),
      this.prisma.submission.count({ where: { status: SubmissionStatus.REVIEWING } }),
      this.prisma.submission.count({ where: { status: SubmissionStatus.APPROVED } }),
      this.prisma.submission.count({ where: { status: SubmissionStatus.REJECTED } }),
    ]);

    return { total, pending, reviewing, approved, rejected };
  }

  private async verifyCaptcha(token: string): Promise<boolean> {
    const secret = this.config.get<string>('RECAPTCHA_SECRET_KEY');
    if (!secret || secret === 'your-recaptcha-secret-key') {
      return true; // Skip in development
    }

    try {
      const response = await fetch('https://www.google.com/recaptcha/api/siteverify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `secret=${secret}&response=${token}`,
      });
      const data = await response.json();
      return data.success === true;
    } catch {
      this.logger.error('reCAPTCHA verification failed');
      return false;
    }
  }
}
