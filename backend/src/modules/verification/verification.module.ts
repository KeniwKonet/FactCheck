import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { VerificationService } from './verification.service';
import { VerificationController } from './verification.controller';
import { VerificationProcessor } from './verification.processor';
import { HeuristicModule } from '../heuristic/heuristic.module';
import { DomainModule } from '../domain/domain.module';
import { AiModule } from '../ai/ai.module';

@Module({
  imports: [
    BullModule.registerQueue({ name: 'verification' }),
    HeuristicModule,
    DomainModule,
    AiModule,
  ],
  controllers: [VerificationController],
  providers: [VerificationService, VerificationProcessor],
  exports: [VerificationService],
})
export class VerificationModule {}
