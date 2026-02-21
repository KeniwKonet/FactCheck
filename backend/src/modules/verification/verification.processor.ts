import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { PrismaService } from '../../common/prisma.service';

@Processor('verification')
export class VerificationProcessor extends WorkerHost {
  private readonly logger = new Logger(VerificationProcessor.name);

  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async process(job: Job): Promise<void> {
    switch (job.name) {
      case 'analytics':
        await this.handleAnalytics(job.data);
        break;
      case 'deep-check':
        await this.handleDeepCheck(job.data);
        break;
      default:
        this.logger.warn(`Unknown job type: ${job.name}`);
    }
  }

  private async handleAnalytics(data: {
    event: string;
    factCheckId: string;
    processingTimeMs?: number;
  }) {
    await this.prisma.analyticsEvent.create({
      data: {
        event: data.event,
        factCheckId: data.factCheckId,
        metadata: {
          processingTimeMs: data.processingTimeMs,
        },
      },
    });

    this.logger.debug(`Analytics: ${data.event} for ${data.factCheckId}`);
  }

  private async handleDeepCheck(data: { factCheckId: string }) {
    // Placeholder for deeper background verification
    // Could include: web scraping, cross-reference checking, etc.
    this.logger.log(`Deep check queued for ${data.factCheckId}`);
  }
}
