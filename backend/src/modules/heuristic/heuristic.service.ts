import { Injectable, Logger } from '@nestjs/common';

// ============================================
// Heuristic Analysis Engine
// Deterministic checks — no AI involved
// ============================================

export interface HeuristicResult {
  clickbaitScore: number;       // 0-100
  contextRiskScore: number;     // 0-100
  overallRiskScore: number;     // 0-100
  flags: HeuristicFlag[];
  isSatire: boolean;
  isClickbait: boolean;
}

export interface HeuristicFlag {
  type: string;
  description: string;
  severity: number; // 1-10
}

// --- Constant dictionaries ---

const CLICKBAIT_PHRASES = [
  'you won\'t believe', 'shocking', 'miracle', 'secret they don\'t want you to know',
  'doctors hate', 'one weird trick', 'this changes everything', 'exposed',
  'breaking:', 'urgent:', 'just in:', 'gone wrong', 'what happens next',
  'mind-blowing', 'jaw-dropping', 'unbelievable', 'incredible', 'insane',
  'destroy', 'obliterate', 'game-changer', 'life-changing', 'hack',
  'must see', 'share now', 'share before', 'they don\'t want you to see',
  'big if true', 'wake up', 'open your eyes', 'truth revealed',
];

const URGENCY_PHRASES = [
  'act now', 'limited time', 'don\'t miss', 'hurry', 'last chance',
  'before it\'s too late', 'running out', 'expires today', 'only hours left',
  'share immediately', 'forward this', 'repost before',
];

const CONSPIRACY_MARKERS = [
  'cover-up', 'cover up', 'they don\'t want you', 'wake up', 'sheeple',
  'sheep', 'mainstream media lies', 'deep state', 'plandemic', 'false flag',
  'new world order', 'illuminati', 'controlled opposition', 'psyop',
  'manufactured crisis', 'paid actors', 'crisis actors',
];

const HEALTH_MISINFO_MARKERS = [
  'big pharma', 'suppress', 'natural cure', 'they banned', 'detox',
  'cleanse', 'homeopathic', 'essential oils cure', 'alkaline water cures',
  'colloidal silver', 'miracle supplement', 'FDA doesn\'t want',
];

const HEALTH_TOPICS = [
  'cancer', 'covid', 'disease', 'virus', 'cure', 'vaccine', 'treatment',
  'diabetes', 'HIV', 'AIDS', 'autism', 'tumor', 'infection',
];

const SATIRE_SIGNALS = [
  'satire', 'parody', 'the onion', 'babylon bee', 'not real news',
  'satirical', 'humor', 'comedic', 'borowitz report', 'daily mash',
  'waterford whispers', 'clickhole', 'hard times', 'reductress',
  'obviously fake', 'this is not real',
];

const ABSOLUTE_CLAIM_MARKERS = [
  'guaranteed', '100%', 'proven', 'scientifically proven', 'certified',
  'no side effects', 'risk-free', 'impossible to fail', 'always works',
  'never fails', 'instant results',
];

@Injectable()
export class HeuristicService {
  private readonly logger = new Logger(HeuristicService.name);

  analyze(text: string): HeuristicResult {
    const lower = text.toLowerCase();
    const flags: HeuristicFlag[] = [];

    // --- 1. Clickbait Detection ---
    let clickbaitScore = 0;

    // Check emotional manipulation phrases
    for (const phrase of CLICKBAIT_PHRASES) {
      if (lower.includes(phrase)) {
        flags.push({
          type: 'CLICKBAIT',
          description: `Contains clickbait phrase: "${phrase}"`,
          severity: 6,
        });
        clickbaitScore += 12;
      }
    }

    // ALL CAPS detection
    const words = text.split(/\s+/).filter(w => w.length > 2);
    const capsWords = words.filter(w => w === w.toUpperCase() && /[A-Z]/.test(w));
    const capsRatio = words.length > 0 ? capsWords.length / words.length : 0;

    if (capsWords.length > 3 || capsRatio > 0.3) {
      flags.push({
        type: 'CAPS_ABUSE',
        description: `Excessive ALL CAPS (${capsWords.length} words, ${Math.round(capsRatio * 100)}% of text)`,
        severity: 5,
      });
      clickbaitScore += 18;
    }

    // Exclamation marks
    const exclamations = (text.match(/!/g) || []).length;
    if (exclamations >= 3) {
      flags.push({
        type: 'CLICKBAIT',
        description: `Excessive exclamation marks (${exclamations}) — sensationalist tone`,
        severity: 4,
      });
      clickbaitScore += 12;
    } else if (exclamations === 2) {
      clickbaitScore += 5;
    }

    // Urgency language
    for (const phrase of URGENCY_PHRASES) {
      if (lower.includes(phrase)) {
        flags.push({
          type: 'URGENCY_MANIPULATION',
          description: `Urgency tactic detected: "${phrase}"`,
          severity: 6,
        });
        clickbaitScore += 10;
        break; // One urgency flag is enough
      }
    }

    // Absolute / miracle claims
    for (const phrase of ABSOLUTE_CLAIM_MARKERS) {
      if (lower.includes(phrase)) {
        flags.push({
          type: 'CLICKBAIT',
          description: `Contains absolute/miracle claim: "${phrase}"`,
          severity: 7,
        });
        clickbaitScore += 15;
        break;
      }
    }

    clickbaitScore = Math.min(100, clickbaitScore);

    // --- 2. Context & Content Analysis ---
    let contextRiskScore = 0;

    // Outdated references
    const currentYear = new Date().getFullYear();
    const yearMatches = text.match(/\b(19\d{2}|20[0-1]\d|20[2-9]\d)\b/g);
    const oldYears = yearMatches?.filter(y => parseInt(y) < currentYear - 2) || [];

    if (oldYears.length > 0) {
      const hasUrgency = /\b(just|breaking|now|today|happening)\b/i.test(lower);
      if (hasUrgency) {
        flags.push({
          type: 'OUTDATED_CONTEXT',
          description: `Urgency language combined with old dates (${oldYears.join(', ')}) — likely recycled content`,
          severity: 8,
        });
        contextRiskScore += 30;
      } else {
        flags.push({
          type: 'OUTDATED_CONTEXT',
          description: `References year(s) ${oldYears.join(', ')} — may be outdated context`,
          severity: 4,
        });
        contextRiskScore += 10;
      }
    }

    // Unverifiable sources
    if (/\b(sources say|anonymous source|insider reveals?|leaked|rumor has it|allegedly|reportedly)\b/i.test(lower)) {
      flags.push({
        type: 'NO_CORROBORATION',
        description: 'Uses unverifiable attribution — no named sources',
        severity: 5,
      });
      contextRiskScore += 12;
    }

    // Conspiracy patterns
    let conspiracyHits = 0;
    for (const marker of CONSPIRACY_MARKERS) {
      if (lower.includes(marker)) {
        conspiracyHits++;
        if (conspiracyHits === 1) {
          flags.push({
            type: 'CONSPIRACY',
            description: `Contains conspiracy theory language pattern: "${marker}"`,
            severity: 7,
          });
        }
      }
    }
    contextRiskScore += Math.min(40, conspiracyHits * 15);

    // Health misinformation
    const hasHealthMisinfo = HEALTH_MISINFO_MARKERS.some(m => lower.includes(m));
    const hasHealthTopic = HEALTH_TOPICS.some(t => lower.includes(t));

    if (hasHealthMisinfo && hasHealthTopic) {
      flags.push({
        type: 'HEALTH_MISINFO',
        description: 'Potential health misinformation — unverified medical claims detected',
        severity: 9,
      });
      contextRiskScore += 30;
    } else if (hasHealthMisinfo) {
      contextRiskScore += 10;
    }

    // Financial scam patterns
    if (/\b(\d{3,}%\s*(return|profit|gain)|get rich|make money fast|passive income guaranteed|bitcoin millionaire)\b/i.test(lower)) {
      flags.push({
        type: 'CLICKBAIT',
        description: 'Contains financial scam language patterns',
        severity: 8,
      });
      contextRiskScore += 25;
    }

    contextRiskScore = Math.min(100, contextRiskScore);

    // --- 3. Satire Detection ---
    const isSatire = SATIRE_SIGNALS.some(s => lower.includes(s));
    if (isSatire) {
      flags.push({
        type: 'SATIRE',
        description: 'Content appears to be satire or parody',
        severity: 1,
      });
    }

    // --- 4. Overall Risk ---
    const overallRiskScore = isSatire
      ? Math.max(0, Math.round(clickbaitScore * 0.1 + contextRiskScore * 0.1))
      : Math.round(clickbaitScore * 0.45 + contextRiskScore * 0.55);

    this.logger.debug(
      `Heuristic analysis: clickbait=${clickbaitScore}, context=${contextRiskScore}, overall=${overallRiskScore}, flags=${flags.length}`,
    );

    return {
      clickbaitScore,
      contextRiskScore,
      overallRiskScore,
      flags,
      isSatire,
      isClickbait: clickbaitScore >= 30,
    };
  }
}
