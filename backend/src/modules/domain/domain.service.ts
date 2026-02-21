import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { RedisService } from '../../common/redis.service';

// ============================================
// Domain Intelligence Service
// Analyzes URLs and domains for trust signals
// ============================================

export interface DomainAnalysis {
  hostname: string;
  trustScore: number;          // 0-100
  isUrl: boolean;
  isHttps: boolean;
  isKnownTrusted: boolean;
  isKnownFake: boolean;
  isSuspiciousTld: boolean;
  impersonates: string | null;
  flags: DomainFlag[];
}

export interface DomainFlag {
  type: string;
  description: string;
  severity: number;
}

// --- Constants ---

const TRUSTED_DOMAINS: Record<string, number> = {
  'reuters.com': 95, 'apnews.com': 95, 'bbc.com': 93, 'bbc.co.uk': 93,
  'nytimes.com': 90, 'washingtonpost.com': 90, 'theguardian.com': 90,
  'aljazeera.com': 88, 'who.int': 96, 'cdc.gov': 96, 'nih.gov': 96,
  'un.org': 95, 'worldbank.org': 92, 'nature.com': 94, 'sciencemag.org': 94,
  'lancet.com': 94, 'snopes.com': 90, 'factcheck.org': 92,
  'politifact.com': 90, 'fullfact.org': 90, 'afp.com': 92,
  'france24.com': 88, 'dw.com': 88, 'npr.org': 90, 'pbs.org': 90,
  'economist.com': 88, 'ft.com': 88, 'bloomberg.com': 88,
};

const SUSPICIOUS_TLDS = [
  '.xyz', '.top', '.click', '.buzz', '.info', '.tk', '.ml',
  '.ga', '.cf', '.gq', '.work', '.link', '.space', '.site',
  '.online', '.live', '.store', '.club',
];

const IMPERSONATION_MAP: Record<string, string[]> = {
  'cnn.com': ['cnn-news', 'cnn24', 'cnnbreaking', 'reallycnn', 'cnn-live', 'cnnworldnews'],
  'bbc.com': ['bbc-news', 'bbcworld24', 'bbcnewstoday', 'bbc-breaking', 'bbcnow'],
  'reuters.com': ['reuters-news', 'reuterstoday', 'reuters24', 'reutersnow'],
  'who.int': ['who-health', 'whoofficial', 'worldhealthorg', 'who-global'],
  'nytimes.com': ['nytimes-news', 'newyorktimes-live', 'nyt-breaking'],
  'whitehouse.gov': ['whitehouse-news', 'whitehouseofficial', 'thewhitehouse-gov'],
};

@Injectable()
export class DomainService {
  private readonly logger = new Logger(DomainService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async analyze(input: string): Promise<DomainAnalysis> {
    // Parse URL
    let url: URL;
    try {
      url = new URL(input.startsWith('http') ? input : `https://${input}`);
    } catch {
      return this.nullResult();
    }

    const hostname = url.hostname.replace(/^www\./, '');

    // Check cache first
    const cached = await this.redis.getJson<DomainAnalysis>(`domain:${hostname}`);
    if (cached) return cached;

    // Check database
    const dbProfile = await this.prisma.domainProfile.findUnique({
      where: { hostname },
      include: { flags: true },
    });

    if (dbProfile) {
      const result: DomainAnalysis = {
        hostname,
        trustScore: dbProfile.trustScore,
        isUrl: true,
        isHttps: url.protocol === 'https:',
        isKnownTrusted: dbProfile.isKnownTrusted,
        isKnownFake: dbProfile.isKnownFake,
        isSuspiciousTld: dbProfile.isSuspiciousTld,
        impersonates: dbProfile.impersonates,
        flags: dbProfile.flags.map(f => ({
          type: f.type,
          description: f.description,
          severity: f.severity,
        })),
      };
      await this.redis.setJson(`domain:${hostname}`, result, 3600); // 1hr cache
      return result;
    }

    // Fresh analysis
    const result = this.performAnalysis(hostname, url);

    // Store in DB for future lookups
    await this.prisma.domainProfile.create({
      data: {
        hostname,
        trustScore: result.trustScore,
        isHttps: result.isHttps,
        isKnownTrusted: result.isKnownTrusted,
        isKnownFake: result.isKnownFake,
        isSuspiciousTld: result.isSuspiciousTld,
        impersonates: result.impersonates,
      },
    }).catch(() => {
      // Domain may already exist via race condition — ignore
    });

    await this.redis.setJson(`domain:${hostname}`, result, 3600);
    return result;
  }

  private performAnalysis(hostname: string, url: URL): DomainAnalysis {
    const flags: DomainFlag[] = [];
    let trustScore = 50;

    // 1. Check trusted domains
    const trustedScore = TRUSTED_DOMAINS[hostname];
    let isKnownTrusted = false;
    if (trustedScore) {
      trustScore = trustedScore;
      isKnownTrusted = true;
      flags.push({
        type: 'TRUSTED',
        description: `Recognized trusted source (trust score: ${trustedScore})`,
        severity: 0,
      });
    }

    // Also check if it's a subdomain of a trusted domain
    if (!isKnownTrusted) {
      for (const [domain, score] of Object.entries(TRUSTED_DOMAINS)) {
        if (hostname.endsWith(`.${domain}`)) {
          trustScore = Math.max(trustScore, score - 10);
          isKnownTrusted = true;
          flags.push({
            type: 'TRUSTED',
            description: `Subdomain of trusted source ${domain}`,
            severity: 0,
          });
          break;
        }
      }
    }

    // 2. HTTPS check
    const isHttps = url.protocol === 'https:';
    if (!isHttps) {
      trustScore -= 15;
      flags.push({
        type: 'SUSPICIOUS_DOMAIN',
        description: 'Site does not use HTTPS — potential security risk',
        severity: 5,
      });
    }

    // 3. Suspicious TLDs
    const isSuspiciousTld = SUSPICIOUS_TLDS.some(tld => hostname.endsWith(tld));
    if (isSuspiciousTld) {
      trustScore -= 25;
      const tld = hostname.substring(hostname.lastIndexOf('.'));
      flags.push({
        type: 'SUSPICIOUS_DOMAIN',
        description: `Suspicious top-level domain "${tld}" — commonly used by fake sites`,
        severity: 7,
      });
    }

    // 4. Impersonation detection
    let impersonates: string | null = null;
    let isKnownFake = false;

    for (const [realDomain, fakePatterns] of Object.entries(IMPERSONATION_MAP)) {
      for (const pattern of fakePatterns) {
        if (hostname.includes(pattern)) {
          impersonates = realDomain;
          isKnownFake = true;
          trustScore -= 40;
          flags.push({
            type: 'IMPERSONATION',
            description: `Possible impersonation of ${realDomain} — domain name is suspiciously similar`,
            severity: 9,
          });
          break;
        }
      }
      if (impersonates) break;
    }

    // 5. Structural anomalies
    const hyphens = (hostname.match(/-/g) || []).length;
    if (hyphens >= 3) {
      trustScore -= 15;
      flags.push({
        type: 'SUSPICIOUS_DOMAIN',
        description: `Domain contains ${hyphens} hyphens — atypical for legitimate news outlets`,
        severity: 5,
      });
    }

    // Number-heavy domains
    if (/\d{4,}/.test(hostname)) {
      trustScore -= 10;
      flags.push({
        type: 'SUSPICIOUS_DOMAIN',
        description: 'Domain contains long number sequences — unusual for news sources',
        severity: 4,
      });
    }

    // Very long domains
    if (hostname.length > 40) {
      trustScore -= 5;
      flags.push({
        type: 'SUSPICIOUS_DOMAIN',
        description: 'Unusually long domain name',
        severity: 3,
      });
    }

    // 6. Government / education domains get a boost
    if (hostname.endsWith('.gov') || hostname.endsWith('.edu') || hostname.endsWith('.ac.uk')) {
      trustScore = Math.max(trustScore, 80);
      flags.push({
        type: 'TRUSTED',
        description: 'Government or educational institution domain',
        severity: 0,
      });
    }

    trustScore = Math.max(0, Math.min(100, trustScore));

    return {
      hostname,
      trustScore,
      isUrl: true,
      isHttps,
      isKnownTrusted,
      isKnownFake,
      isSuspiciousTld,
      impersonates,
      flags: flags.filter(f => f.severity > 0), // Only return flags with severity
    };
  }

  private nullResult(): DomainAnalysis {
    return {
      hostname: '',
      trustScore: 50,
      isUrl: false,
      isHttps: false,
      isKnownTrusted: false,
      isKnownFake: false,
      isSuspiciousTld: false,
      impersonates: null,
      flags: [],
    };
  }
}
