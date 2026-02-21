import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import * as crypto from 'crypto';

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async track(event: string, factCheckId?: string, metadata?: any, ip?: string, userAgent?: string) {
    const ipHash = ip ? crypto.createHash('sha256').update(ip).digest('hex').substring(0, 16) : undefined;

    await this.prisma.analyticsEvent.create({
      data: { event, factCheckId, metadata, ipHash, userAgent },
    });
  }

  async getEventCounts(days = 30) {
    const since = new Date();
    since.setDate(since.getDate() - days);

    const events = await this.prisma.analyticsEvent.groupBy({
      by: ['event'],
      where: { createdAt: { gte: since } },
      _count: true,
    });

    return events.reduce((acc: Record<string, number>, e) => {
      acc[e.event] = e._count;
      return acc;
    }, {});
  }

  async getDailyChecks(days = 30) {
    const since = new Date();
    since.setDate(since.getDate() - days);

    const checks = await this.prisma.factCheck.findMany({
      where: { createdAt: { gte: since } },
      select: { createdAt: true, verdict: true },
      orderBy: { createdAt: 'asc' },
    });

    const dailyMap: Record<string, { total: number; byVerdict: Record<string, number> }> = {};
    for (const check of checks) {
      const day = check.createdAt.toISOString().split('T')[0];
      if (!dailyMap[day]) dailyMap[day] = { total: 0, byVerdict: {} };
      dailyMap[day].total++;
      dailyMap[day].byVerdict[check.verdict] = (dailyMap[day].byVerdict[check.verdict] || 0) + 1;
    }

    return Object.entries(dailyMap).map(([date, data]) => ({ date, ...data }));
  }

  async getTopFlaggedClaims(limit = 10) {
    return this.prisma.factCheck.findMany({
      where: { flags: { some: {} } },
      include: { flags: true, _count: { select: { flags: true } } },
      orderBy: { riskScore: 'desc' },
      take: limit,
    });
  }
}
