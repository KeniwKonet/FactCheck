import { Injectable, UnauthorizedException, NotFoundException, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Verdict, SubmissionStatus } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../common/prisma.service';
import { LoginDto, UpdateVerdictDto, UpdateSubmissionDto } from './admin.dto';

@Injectable()
export class AdminService {
  private readonly logger = new Logger(AdminService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async login(dto: LoginDto) {
    const user = await this.prisma.adminUser.findUnique({
      where: { email: dto.email.toLowerCase() },
    });
    if (!user || !user.isActive) throw new UnauthorizedException('Invalid credentials');

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) throw new UnauthorizedException('Invalid credentials');

    await this.prisma.adminUser.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });

    const token = this.jwt.sign({ sub: user.id, email: user.email, role: user.role });
    this.logger.log(`Admin login: ${user.email}`);

    return { token, user: { id: user.id, email: user.email, name: user.name, role: user.role } };
  }

  async getDashboardStats() {
    const [totalChecks, totalSubmissions, pendingSubmissions, checksToday, verdictCounts, recentChecks] = await Promise.all([
      this.prisma.factCheck.count(),
      this.prisma.submission.count(),
      this.prisma.submission.count({ where: { status: SubmissionStatus.PENDING } }),
      this.prisma.factCheck.count({ where: { createdAt: { gte: new Date(new Date().setHours(0, 0, 0, 0)) } } }),
      this.prisma.factCheck.groupBy({ by: ['verdict'], _count: true }),
      this.prisma.factCheck.findMany({ orderBy: { createdAt: 'desc' }, take: 5, select: { id: true, input: true, verdict: true, confidence: true, createdAt: true } }),
    ]);

    return {
      totalChecks, totalSubmissions, pendingSubmissions, checksToday,
      verdictBreakdown: verdictCounts.reduce((acc: Record<string, number>, v) => { acc[v.verdict] = v._count; return acc; }, {}),
      recentChecks,
    };
  }

  async getSubmissions(status?: string, limit = 50, offset = 0) {
    const where: any = {};
    if (status && status !== 'all') where.status = status.toUpperCase() as SubmissionStatus;

    const [data, total] = await Promise.all([
      this.prisma.submission.findMany({
        where, orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
        take: limit, skip: offset,
        include: { assignedTo: { select: { name: true, email: true } } },
      }),
      this.prisma.submission.count({ where }),
    ]);
    return { data, total, limit, offset };
  }

  async updateSubmission(id: string, dto: UpdateSubmissionDto, adminId: string) {
    const existing = await this.prisma.submission.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Submission not found');

    const updated = await this.prisma.submission.update({
      where: { id },
      data: { status: dto.status as SubmissionStatus, reviewNotes: dto.reviewNotes, assignedToId: adminId },
    });

    await this.prisma.auditLog.create({
      data: {
        action: `submission.${dto.status.toLowerCase()}`, entityType: 'Submission', entityId: id,
        oldValue: { status: existing.status }, newValue: { status: dto.status, reviewNotes: dto.reviewNotes }, adminId,
      },
    });
    return updated;
  }

  async updateVerdict(factCheckId: string, dto: UpdateVerdictDto, adminId: string) {
    const existing = await this.prisma.factCheck.findUnique({ where: { id: factCheckId } });
    if (!existing) throw new NotFoundException('Fact check not found');

    const updated = await this.prisma.factCheck.update({
      where: { id: factCheckId },
      data: {
        verdict: dto.verdict as Verdict, confidence: dto.confidence, explanation: dto.explanation,
        isFeatured: dto.isFeatured ?? existing.isFeatured, category: dto.category ?? existing.category, reviewedById: adminId,
      },
    });

    await this.prisma.auditLog.create({
      data: {
        action: 'verdict.override', entityType: 'FactCheck', entityId: factCheckId,
        oldValue: { verdict: existing.verdict, confidence: existing.confidence },
        newValue: { verdict: dto.verdict, confidence: dto.confidence }, adminId,
      },
    });
    return updated;
  }

  async toggleFeatured(factCheckId: string, adminId: string) {
    const existing = await this.prisma.factCheck.findUnique({ where: { id: factCheckId } });
    if (!existing) throw new NotFoundException('Fact check not found');
    return this.prisma.factCheck.update({ where: { id: factCheckId }, data: { isFeatured: !existing.isFeatured } });
  }

  async getFlaggedDomains(limit = 50) {
    return this.prisma.domainProfile.findMany({
      where: { OR: [{ isKnownFake: true }, { trustScore: { lte: 30 } }] },
      include: { flags: true, _count: { select: { factChecks: true } } },
      orderBy: { trustScore: 'asc' }, take: limit,
    });
  }

  async getAuditLog(limit = 100, offset = 0) {
    return this.prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' }, take: limit, skip: offset,
      include: { admin: { select: { name: true, email: true } } },
    });
  }
}
