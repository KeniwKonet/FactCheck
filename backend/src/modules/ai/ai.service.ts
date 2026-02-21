import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Anthropic from '@anthropic-ai/sdk';
import { RedisService } from '../../common/redis.service';

// ============================================
// AI Reasoning Service
// STRICT RULE: AI does NOT decide truth alone
// AI is used ONLY to:
//   • Summarize claims
//   • Explain inconsistencies
//   • Assess plausibility
//   • Generate human-readable explanations
// ============================================

export interface AiAnalysis {
  summary: string;
  plausibilityScore: number;     // 0-100
  explanationBullets: string[];
  inconsistencies: string[];
  suggestedVerdict: string;      // Advisory only — NOT final
  confidence: number;            // 0-100
  reasoning: string;
}

interface HeuristicContext {
  clickbaitScore: number;
  contextRiskScore: number;
  domainTrustScore: number;
  flags: string[];
}

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private client: Anthropic | null = null;

  constructor(
    private readonly config: ConfigService,
    private readonly redis: RedisService,
  ) {
    const apiKey = this.config.get<string>('ANTHROPIC_API_KEY');
    if (apiKey && apiKey !== 'sk-ant-your-key-here') {
      this.client = new Anthropic({ apiKey });
      this.logger.log('Anthropic AI client initialized');
    } else {
      this.logger.warn('No Anthropic API key — AI analysis will use fallback heuristic reasoning');
    }
  }

  async analyze(
    claim: string,
    inputType: string,
    heuristicContext: HeuristicContext,
  ): Promise<AiAnalysis> {
    // Check cache
    const cacheKey = `ai:${Buffer.from(claim).toString('base64').substring(0, 64)}`;
    const cached = await this.redis.getJson<AiAnalysis>(cacheKey);
    if (cached) return cached;

    let result: AiAnalysis;

    if (this.client) {
      result = await this.analyzeWithClaude(claim, inputType, heuristicContext);
    } else {
      result = this.fallbackAnalysis(claim, inputType, heuristicContext);
    }

    // Cache for 30 minutes
    await this.redis.setJson(cacheKey, result, 1800);
    return result;
  }

  private async analyzeWithClaude(
    claim: string,
    inputType: string,
    ctx: HeuristicContext,
  ): Promise<AiAnalysis> {
    const systemPrompt = `You are a fact-checking analysis assistant for FACTCHECK.COM.

CRITICAL RULES:
1. You do NOT determine truth or make final verdicts.
2. You ONLY analyze claims for plausibility, consistency, and provide explanations.
3. Your output is ONE input in a weighted verification system.
4. Be neutral, objective, and evidence-based.
5. Never claim certainty — always express as probability/plausibility.
6. Flag when you lack sufficient information to assess.

You are given a claim and heuristic analysis context. Provide structured analysis.

Respond ONLY with valid JSON matching this exact schema:
{
  "summary": "1-2 sentence neutral summary of the claim",
  "plausibilityScore": <0-100 number>,
  "explanationBullets": ["bullet 1", "bullet 2", "bullet 3"],
  "inconsistencies": ["any logical or factual inconsistencies found"],
  "suggestedVerdict": "TRUE|FALSE|MISLEADING|UNVERIFIED|SATIRE",
  "confidence": <0-100 number>,
  "reasoning": "Brief explanation of your analytical reasoning"
}`;

    const userPrompt = `Analyze this ${inputType}:

"${claim}"

Heuristic context (from deterministic analysis):
- Clickbait score: ${ctx.clickbaitScore}/100
- Context risk score: ${ctx.contextRiskScore}/100
- Domain trust score: ${ctx.domainTrustScore}/100
- Flags detected: ${ctx.flags.length > 0 ? ctx.flags.join('; ') : 'None'}

Provide your structured analysis as JSON only. No markdown, no backticks.`;

    try {
      const response = await this.client!.messages.create({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 1024,
        messages: [
          { role: 'user', content: userPrompt },
        ],
        system: systemPrompt,
      });

      const text = response.content
        .filter((block): block is Anthropic.TextBlock => block.type === 'text')
        .map(block => block.text)
        .join('');

      // Parse JSON response
      const cleaned = text.replace(/```json\s*|```\s*/g, '').trim();
      const parsed = JSON.parse(cleaned);

      return {
        summary: parsed.summary || 'Unable to generate summary.',
        plausibilityScore: Math.max(0, Math.min(100, parsed.plausibilityScore || 50)),
        explanationBullets: parsed.explanationBullets || [],
        inconsistencies: parsed.inconsistencies || [],
        suggestedVerdict: parsed.suggestedVerdict || 'UNVERIFIED',
        confidence: Math.max(0, Math.min(100, parsed.confidence || 50)),
        reasoning: parsed.reasoning || '',
      };
    } catch (error) {
      this.logger.error(`AI analysis failed: ${error}`);
      return this.fallbackAnalysis(claim, inputType, ctx);
    }
  }

  /**
   * Fallback analysis when no API key is available.
   * Uses rule-based reasoning derived from heuristic scores.
   */
  private fallbackAnalysis(
    claim: string,
    inputType: string,
    ctx: HeuristicContext,
  ): AiAnalysis {
    const lower = claim.toLowerCase();
    const explanationBullets: string[] = [];
    const inconsistencies: string[] = [];
    let plausibilityScore = 50;
    let suggestedVerdict = 'UNVERIFIED';

    // Derive plausibility from heuristic context
    const combinedRisk = (ctx.clickbaitScore * 0.3 + ctx.contextRiskScore * 0.4 + (100 - ctx.domainTrustScore) * 0.3);
    plausibilityScore = Math.max(5, Math.min(95, Math.round(100 - combinedRisk)));

    // Generate explanations based on scores
    if (ctx.clickbaitScore >= 40) {
      explanationBullets.push('The language patterns in this content are consistent with clickbait or sensationalized reporting.');
    }
    if (ctx.contextRiskScore >= 40) {
      explanationBullets.push('Content analysis reveals markers commonly found in misleading or fabricated information.');
    }
    if (ctx.domainTrustScore >= 80) {
      explanationBullets.push('The source has established credibility indicators.');
    } else if (ctx.domainTrustScore <= 30) {
      explanationBullets.push('The source has low trust indicators and may not be reliable.');
    }

    // Check for factual impossibilities
    if (/\b(cure[sd]? (all|every|any)|100% effective|zero side effects|guaranteed)\b/i.test(lower)) {
      inconsistencies.push('Absolute claims like "cures all" or "100% effective" are scientifically unrealistic.');
      plausibilityScore = Math.min(plausibilityScore, 15);
    }

    // Health-related extra caution
    if (/\b(cancer|covid|virus|disease)\b/i.test(lower) && /\b(cure|treat|prevent|heal)\b/i.test(lower)) {
      if (ctx.domainTrustScore < 70) {
        explanationBullets.push('Health claims require verification from established medical sources.');
        inconsistencies.push('Medical claims from non-authoritative sources should be treated with caution.');
      }
    }

    if (explanationBullets.length === 0) {
      explanationBullets.push('No strong misinformation indicators were detected, but the claim could not be independently verified.');
    }

    // Determine suggested verdict
    if (combinedRisk >= 60) {
      suggestedVerdict = 'FALSE';
    } else if (combinedRisk >= 35) {
      suggestedVerdict = 'MISLEADING';
    } else if (ctx.domainTrustScore >= 85 && ctx.clickbaitScore < 10) {
      suggestedVerdict = 'TRUE';
    } else {
      suggestedVerdict = 'UNVERIFIED';
    }

    // Summary
    const summary = `This ${inputType.toLowerCase()} ${
      plausibilityScore >= 60
        ? 'does not exhibit strong misinformation indicators'
        : plausibilityScore >= 30
          ? 'contains some patterns associated with misleading content'
          : 'exhibits multiple indicators commonly found in misinformation'
    }.`;

    return {
      summary,
      plausibilityScore,
      explanationBullets,
      inconsistencies,
      suggestedVerdict,
      confidence: Math.round(Math.abs(plausibilityScore - 50) + 40),
      reasoning: `Analysis based on heuristic scoring: clickbait(${ctx.clickbaitScore}), context_risk(${ctx.contextRiskScore}), domain_trust(${ctx.domainTrustScore}).`,
    };
  }
}
