import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { Verdict, InputType, FlagType } from '@prisma/client';

import { PrismaService } from '../../common/prisma.service';
import { RedisService } from '../../common/redis.service';
import { HeuristicService } from '../heuristic/heuristic.service';
import { DomainService } from '../domain/domain.service';
import { AiService } from '../ai/ai.service';
import { VerifyClaimDto, FactCheckResponseDto } from './verification.dto';
import * as _sanitizeHtml from 'sanitize-html';
const sanitizeHtml = (_sanitizeHtml as any).default || _sanitizeHtml;

// ============================================
// Verification Engine — Core Orchestrator
//
// VERIFICATION ALGORITHM:
//   1. Sanitize input
//   2. Check cache for duplicate checks
//   3. Run heuristic analysis (deterministic)
//   4. Run domain analysis (if URL)
//   5. Run AI-assisted reasoning
//   6. Compute weighted verdict
//   7. Store result
//   8. Return structured response
//
// WEIGHTED VERDICT FORMULA:
//   final_risk = (heuristic_risk * 0.35)
//              + (domain_distrust * 0.30)
//              + (ai_implausibility * 0.35)
//
//   Verdict thresholds:
//     risk >= 65  → FALSE
//     risk >= 40  → MISLEADING
//     risk < 20 && domain_trust >= 80 → TRUE
//     satire_detected → SATIRE
//     else → UNVERIFIED
// ============================================

@Injectable()
export class VerificationService {
  private readonly logger = new Logger(VerificationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly heuristic: HeuristicService,
    private readonly domain: DomainService,
    private readonly ai: AiService,
    @InjectQueue('verification') private readonly verificationQueue: Queue,
  ) {}

  async verify(dto: VerifyClaimDto): Promise<FactCheckResponseDto> {
    const startTime = Date.now();

    // 1. Sanitize input
    const cleanInput = this.sanitizeInput(dto.input);
    const inputType = dto.inputType as unknown as InputType;

    // 2. Check cache
    const cacheKey = `check:${Buffer.from(cleanInput).toString('base64').substring(0, 80)}`;
    const cached = await this.redis.getJson<FactCheckResponseDto>(cacheKey);
    if (cached) {
      this.logger.debug(`Cache hit for: ${cleanInput.substring(0, 50)}...`);
      return cached;
    }

    // 3. Heuristic analysis (deterministic, fast)
    const heuristicResult = this.heuristic.analyze(cleanInput);

    // 4. Domain analysis (if URL)
    const isUrl = dto.inputType === 'URL' || this.looksLikeUrl(cleanInput);
    const domainResult = isUrl ? await this.domain.analyze(cleanInput) : null;
    const domainTrustScore = domainResult?.trustScore ?? 50;

    // 5. AI-assisted reasoning
    const aiResult = await this.ai.analyze(cleanInput, dto.inputType, {
      clickbaitScore: heuristicResult.clickbaitScore,
      contextRiskScore: heuristicResult.contextRiskScore,
      domainTrustScore,
      flags: heuristicResult.flags.map(f => f.description),
    });

    // 6. Compute weighted verdict
    const { verdict, confidence, riskScore } = this.computeVerdict(
      heuristicResult,
      domainTrustScore,
      aiResult.plausibilityScore,
      aiResult.confidence,
      heuristicResult.isSatire,
    );

    // 7. Build explanation
    const explanation = this.buildExplanation(
      heuristicResult,
      domainResult,
      aiResult,
      verdict,
    );

    // 8. Generate slug
    const slug = this.generateSlug(cleanInput, verdict);

    // 9. Store in database
    const factCheck = await this.prisma.factCheck.create({
      data: {
        input: cleanInput,
        inputType,
        verdict,
        confidence,
        explanation,
        riskScore,
        clickbaitScore: heuristicResult.clickbaitScore,
        domainTrustScore,
        contextRiskScore: heuristicResult.contextRiskScore,
        aiConfidence: aiResult.confidence,
        aiSummary: aiResult.summary,
        category: dto.category,
        slug,
        domainProfileId: domainResult?.hostname
          ? (await this.prisma.domainProfile.findUnique({ where: { hostname: domainResult.hostname } }))?.id
          : undefined,
        metaTitle: `Fact Check: ${cleanInput.substring(0, 60)} — ${verdict}`,
        metaDescription: explanation[0] || `Verdict: ${verdict} with ${confidence}% confidence.`,
      },
    });

    // Store flags
    const allFlags = [
      ...heuristicResult.flags,
      ...(domainResult?.flags || []),
    ];

    for (const flag of allFlags) {
      const flagType = this.mapFlagType(flag.type);
      if (flagType) {
        await this.prisma.flag.create({
          data: {
            type: flagType,
            description: flag.description,
            severity: flag.severity,
            factCheckId: factCheck.id,
          },
        });
      }
    }

    // 10. Enqueue analytics event
    await this.verificationQueue.add('analytics', {
      event: 'check.performed',
      factCheckId: factCheck.id,
      processingTimeMs: Date.now() - startTime,
    });

    // Build response
    const response: FactCheckResponseDto = {
      id: factCheck.id,
      input: cleanInput,
      inputType: dto.inputType,
      verdict,
      confidence,
      explanation,
      flags: allFlags.map(f => ({
        type: f.type,
        description: f.description,
        severity: f.severity,
      })),
      scores: {
        clickbait: heuristicResult.clickbaitScore,
        domainTrust: domainTrustScore,
        contextRisk: heuristicResult.contextRiskScore,
        aiConfidence: aiResult.confidence,
        overallRisk: riskScore,
      },
      domain: domainResult ? {
        hostname: domainResult.hostname,
        trustScore: domainResult.trustScore,
        isKnownTrusted: domainResult.isKnownTrusted,
        isKnownFake: domainResult.isKnownFake,
        impersonates: domainResult.impersonates,
      } : null,
      aiSummary: aiResult.summary,
      slug,
      createdAt: factCheck.createdAt.toISOString(),
    };

    // Cache for 15 minutes
    await this.redis.setJson(cacheKey, response, 900);

    this.logger.log(
      `Verified: "${cleanInput.substring(0, 40)}..." → ${verdict} (${confidence}%) in ${Date.now() - startTime}ms`,
    );

    return response;
  }

  async getById(id: string): Promise<FactCheckResponseDto> {
    const fc = await this.prisma.factCheck.findUnique({
      where: { id },
      include: { flags: true, domainProfile: true },
    });

    if (!fc) throw new NotFoundException('Fact check not found');

    // Increment view count
    await this.prisma.factCheck.update({
      where: { id },
      data: { viewCount: { increment: 1 } },
    });

    return this.mapToResponse(fc);
  }

  async getBySlug(slug: string): Promise<FactCheckResponseDto> {
    const fc = await this.prisma.factCheck.findUnique({
      where: { slug },
      include: { flags: true, domainProfile: true },
    });

    if (!fc) throw new NotFoundException('Fact check not found');

    await this.prisma.factCheck.update({
      where: { id: fc.id },
      data: { viewCount: { increment: 1 } },
    });

    return this.mapToResponse(fc);
  }

  async getFeatured(limit: number = 10, verdict?: string) {
    const where: any = { isFeatured: true };
    if (verdict && verdict !== 'ALL') {
      where.verdict = verdict as Verdict;
    }

    const results = await this.prisma.factCheck.findMany({
      where,
      include: { flags: true },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });

    return results.map(r => this.mapToResponse(r));
  }

  async getRecent(limit: number = 20, offset: number = 0) {
    const results = await this.prisma.factCheck.findMany({
      include: { flags: true },
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip: offset,
    });

    const total = await this.prisma.factCheck.count();

    return {
      data: results.map(r => this.mapToResponse(r)),
      total,
      limit,
      offset,
    };
  }

  // ---- PRIVATE HELPERS ----

  private computeVerdict(
    heuristic: { clickbaitScore: number; contextRiskScore: number; overallRiskScore: number; isSatire: boolean },
    domainTrustScore: number,
    aiPlausibility: number,
    aiConfidence: number,
    isSatire: boolean,
  ): { verdict: Verdict; confidence: number; riskScore: number } {
    // Satire override
    if (isSatire) {
      return { verdict: Verdict.SATIRE, confidence: 80, riskScore: 5 };
    }

    // Weighted risk calculation
    const heuristicRisk = heuristic.overallRiskScore;
    const domainDistrust = 100 - domainTrustScore;
    const aiImplausibility = 100 - aiPlausibility;

    const finalRisk = Math.round(
      heuristicRisk * 0.35 +
      domainDistrust * 0.30 +
      aiImplausibility * 0.35
    );

    let verdict: Verdict;
    let confidence: number;

    if (finalRisk >= 65) {
      verdict = Verdict.FALSE;
      confidence = Math.min(95, Math.round(55 + finalRisk * 0.45));
    } else if (finalRisk >= 40) {
      verdict = Verdict.MISLEADING;
      confidence = Math.round(55 + (finalRisk - 40) * 1.0);
    } else if (finalRisk < 20 && domainTrustScore >= 80 && heuristic.clickbaitScore < 15) {
      verdict = Verdict.TRUE;
      confidence = Math.min(92, Math.round(domainTrustScore * 0.6 + aiPlausibility * 0.4));
    } else {
      verdict = Verdict.UNVERIFIED;
      confidence = Math.round(45 + Math.abs(50 - finalRisk) * 0.6);
    }

    return { verdict, confidence, riskScore: finalRisk };
  }

  private buildExplanation(
    heuristic: any,
    domain: any,
    ai: any,
    verdict: Verdict,
  ): string[] {
    const bullets: string[] = [];

    // AI explanation bullets come first
    if (ai.explanationBullets?.length > 0) {
      bullets.push(...ai.explanationBullets.slice(0, 3));
    }

    // AI inconsistencies
    if (ai.inconsistencies?.length > 0) {
      bullets.push(...ai.inconsistencies.slice(0, 2));
    }

    // Heuristic-derived explanations
    if (heuristic.isClickbait) {
      bullets.push('This content uses language patterns commonly associated with clickbait or sensationalized reporting.');
    }

    if (domain?.isKnownTrusted) {
      bullets.push('The source is a recognized, credible news outlet or institution.');
    } else if (domain?.isKnownFake) {
      bullets.push('The source domain has been flagged as potentially fraudulent.');
    } else if (domain?.trustScore < 30) {
      bullets.push('The source domain has low trust indicators.');
    }

    if (domain?.impersonates) {
      bullets.push(`This domain appears to impersonate ${domain.impersonates}.`);
    }

    // Ensure at least one explanation
    if (bullets.length === 0) {
      bullets.push(
        verdict === Verdict.UNVERIFIED
          ? 'Insufficient evidence to confirm or deny this claim. Cross-reference with multiple trusted sources.'
          : 'Analysis complete — see scores and flags for detailed breakdown.',
      );
    }

    // Deduplicate
    return [...new Set(bullets)].slice(0, 5);
  }

  private sanitizeInput(input: string): string {
    return sanitizeHtml(input.trim(), {
      allowedTags: [],
      allowedAttributes: {},
    }).substring(0, 2000);
  }

  private looksLikeUrl(input: string): boolean {
    return /^https?:\/\//i.test(input) || /^www\./i.test(input) || /\.[a-z]{2,}\//.test(input);
  }

  private generateSlug(input: string, verdict: Verdict): string {
    const base = input
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, '')
      .replace(/\s+/g, '-')
      .substring(0, 50)
      .replace(/-+$/, '');

    return `${base}-${verdict.toLowerCase()}-${Date.now().toString(36)}`;
  }

  private mapFlagType(type: string): FlagType | null {
    const map: Record<string, FlagType> = {
      'CLICKBAIT': FlagType.CLICKBAIT,
      'IMPERSONATION': FlagType.IMPERSONATION,
      'OUTDATED_CONTEXT': FlagType.OUTDATED_CONTEXT,
      'NO_CORROBORATION': FlagType.NO_CORROBORATION,
      'CONSPIRACY': FlagType.CONSPIRACY,
      'HEALTH_MISINFO': FlagType.HEALTH_MISINFO,
      'URGENCY_MANIPULATION': FlagType.URGENCY_MANIPULATION,
      'CAPS_ABUSE': FlagType.CAPS_ABUSE,
      'SUSPICIOUS_DOMAIN': FlagType.SUSPICIOUS_DOMAIN,
      'RECYCLED_CONTENT': FlagType.RECYCLED_CONTENT,
    };
    return map[type] || null;
  }

  private mapToResponse(fc: any): FactCheckResponseDto {
    return {
      id: fc.id,
      input: fc.input,
      inputType: fc.inputType,
      verdict: fc.verdict,
      confidence: fc.confidence,
      explanation: fc.explanation || [],
      flags: (fc.flags || []).map((f: any) => ({
        type: f.type,
        description: f.description,
        severity: f.severity,
      })),
      scores: {
        clickbait: fc.clickbaitScore,
        domainTrust: fc.domainTrustScore,
        contextRisk: fc.contextRiskScore,
        aiConfidence: fc.aiConfidence,
        overallRisk: fc.riskScore,
      },
      domain: fc.domainProfile ? {
        hostname: fc.domainProfile.hostname,
        trustScore: fc.domainProfile.trustScore,
        isKnownTrusted: fc.domainProfile.isKnownTrusted,
        isKnownFake: fc.domainProfile.isKnownFake,
        impersonates: fc.domainProfile.impersonates,
      } : null,
      aiSummary: fc.aiSummary,
      slug: fc.slug,
      createdAt: fc.createdAt.toISOString(),
    };
  }
}
