import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { BullModule } from '@nestjs/bullmq';

import { PrismaModule } from './common/prisma.module';
import { RedisModule } from './common/redis.module';
import { VerificationModule } from './modules/verification/verification.module';
import { DomainModule } from './modules/domain/domain.module';
import { HeuristicModule } from './modules/heuristic/heuristic.module';
import { AiModule } from './modules/ai/ai.module';
import { SubmissionModule } from './modules/submission/submission.module';
import { AdminModule } from './modules/admin/admin.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';

@Module({
  imports: [
    // Config
    ConfigModule.forRoot({ isGlobal: true }),

    // Rate limiting
    ThrottlerModule.forRoot([
      {
        ttl: parseInt(process.env.RATE_LIMIT_TTL || '60') * 1000,
        limit: parseInt(process.env.RATE_LIMIT_MAX || '30'),
      },
    ]),

    // Scheduler
    ScheduleModule.forRoot(),

    // BullMQ
    BullModule.forRoot({
      connection: {
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT || '6379'),
        password: process.env.REDIS_PASSWORD,
      },
    }),

    // Core
    PrismaModule,
    RedisModule,

    // Feature modules
    VerificationModule,
    DomainModule,
    HeuristicModule,
    AiModule,
    SubmissionModule,
    AdminModule,
    AnalyticsModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
