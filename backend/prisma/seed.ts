import { PrismaClient, Verdict, InputType, AdminRole, FlagType, SubmissionStatus } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding FACTCHECK.COM database...');

  // --- Admin Users ---
  const adminPassword = await bcrypt.hash(process.env.ADMIN_DEFAULT_PASSWORD || 'Admin!2025Secure', 12);

  const superAdmin = await prisma.adminUser.upsert({
    where: { email: 'admin@factcheck.com' },
    update: {},
    create: {
      email: 'admin@factcheck.com',
      name: 'Super Admin',
      passwordHash: adminPassword,
      role: AdminRole.SUPER_ADMIN,
    },
  });

  const reviewer = await prisma.adminUser.upsert({
    where: { email: 'reviewer@factcheck.com' },
    update: {},
    create: {
      email: 'reviewer@factcheck.com',
      name: 'Fact Checker',
      passwordHash: adminPassword,
      role: AdminRole.REVIEWER,
    },
  });

  console.log('  ✓ Admin users created');

  // --- Domain Profiles ---
  const trustedDomains = [
    'reuters.com', 'apnews.com', 'bbc.com', 'nytimes.com',
    'who.int', 'cdc.gov', 'nature.com', 'snopes.com',
  ];

  for (const hostname of trustedDomains) {
    await prisma.domainProfile.upsert({
      where: { hostname },
      update: {},
      create: {
        hostname,
        trustScore: 92,
        isHttps: true,
        isKnownTrusted: true,
        hasContactPage: true,
        hasAboutPage: true,
      },
    });
  }

  const fakeDomains = [
    { hostname: 'cnn-breaking-news24.xyz', impersonates: 'cnn.com', trustScore: 8 },
    { hostname: 'bbc-world-news.top', impersonates: 'bbc.com', trustScore: 5 },
    { hostname: 'free-govt-laptops.click', impersonates: null, trustScore: 3 },
  ];

  for (const d of fakeDomains) {
    const profile = await prisma.domainProfile.upsert({
      where: { hostname: d.hostname },
      update: {},
      create: {
        hostname: d.hostname,
        trustScore: d.trustScore,
        isHttps: false,
        isKnownFake: true,
        isSuspiciousTld: true,
        impersonates: d.impersonates,
      },
    });

    await prisma.domainFlag.create({
      data: {
        type: d.impersonates ? FlagType.IMPERSONATION : FlagType.SUSPICIOUS_DOMAIN,
        description: d.impersonates
          ? `Impersonates ${d.impersonates}`
          : 'Known fraudulent domain',
        severity: 9,
        domainProfileId: profile.id,
      },
    });
  }

  console.log('  ✓ Domain profiles created');

  // --- Featured Fact Checks ---
  const factChecks = [
    {
      input: '5G towers cause COVID-19 infections',
      inputType: InputType.CLAIM,
      verdict: Verdict.FALSE,
      confidence: 92,
      explanation: [
        'No scientific evidence links 5G technology to viral infections.',
        'This claim has been debunked by WHO, multiple health agencies, and peer-reviewed research.',
        'COVID-19 is caused by the SARS-CoV-2 virus, which spreads via respiratory droplets.',
      ],
      riskScore: 85,
      clickbaitScore: 20,
      domainTrustScore: 50,
      contextRiskScore: 55,
      isFeatured: true,
      category: 'Health & Science',
      slug: '5g-towers-covid-false',
      flags: [
        { type: FlagType.HEALTH_MISINFO, description: 'Unverified medical/health claim', severity: 9 },
        { type: FlagType.CONSPIRACY, description: 'Conspiracy theory pattern detected', severity: 8 },
      ],
    },
    {
      input: 'Government announces free laptop distribution program for all university students',
      inputType: InputType.HEADLINE,
      verdict: Verdict.UNVERIFIED,
      confidence: 62,
      explanation: [
        'No official government source has confirmed this specific program.',
        'Similar claims have circulated as phishing scams targeting students.',
      ],
      riskScore: 45,
      clickbaitScore: 15,
      domainTrustScore: 50,
      contextRiskScore: 25,
      isFeatured: true,
      category: 'Government',
      slug: 'free-laptops-students-unverified',
      flags: [
        { type: FlagType.NO_CORROBORATION, description: 'No official corroboration found', severity: 6 },
      ],
    },
    {
      input: 'Drinking bleach can cure COVID-19',
      inputType: InputType.CLAIM,
      verdict: Verdict.FALSE,
      confidence: 98,
      explanation: [
        'Ingesting bleach is extremely dangerous and can be fatal.',
        'No medical authority recommends this as treatment for any condition.',
        'This claim has been widely debunked and is classified as dangerous misinformation.',
      ],
      riskScore: 95,
      clickbaitScore: 30,
      domainTrustScore: 50,
      contextRiskScore: 65,
      isFeatured: true,
      category: 'Health & Science',
      slug: 'bleach-cure-covid-false',
      flags: [
        { type: FlagType.HEALTH_MISINFO, description: 'Dangerous health misinformation', severity: 10 },
      ],
    },
    {
      input: 'WHO confirms new global health guidelines for 2025',
      inputType: InputType.HEADLINE,
      verdict: Verdict.TRUE,
      confidence: 85,
      explanation: [
        'WHO regularly updates health guidelines as part of its mandate.',
        'The source is a recognized, credible international organization.',
      ],
      riskScore: 10,
      clickbaitScore: 0,
      domainTrustScore: 92,
      contextRiskScore: 0,
      isFeatured: true,
      category: 'Health & Science',
      slug: 'who-guidelines-2025-true',
      flags: [],
    },
    {
      input: 'THIS photo PROVES aliens landed in Nevada!!! SHARE before they delete it!!!',
      inputType: InputType.HEADLINE,
      verdict: Verdict.MISLEADING,
      confidence: 78,
      explanation: [
        'This content uses clickbait language patterns commonly associated with misinformation.',
        'No verifiable evidence supports alien contact claims.',
        'The urgency to share before deletion is a manipulation tactic.',
      ],
      riskScore: 72,
      clickbaitScore: 65,
      domainTrustScore: 50,
      contextRiskScore: 30,
      isFeatured: true,
      category: 'Public News',
      slug: 'aliens-nevada-misleading',
      flags: [
        { type: FlagType.CLICKBAIT, description: 'Heavy clickbait language detected', severity: 8 },
        { type: FlagType.CAPS_ABUSE, description: 'Excessive ALL CAPS usage', severity: 5 },
        { type: FlagType.URGENCY_MANIPULATION, description: 'Urgency manipulation tactic', severity: 7 },
      ],
    },
    {
      input: 'The Babylon Bee reports: Scientists discover that water is indeed wet',
      inputType: InputType.HEADLINE,
      verdict: Verdict.SATIRE,
      confidence: 95,
      explanation: [
        'The Babylon Bee is a well-known satirical news publication.',
        'This content is intended as humor and not factual reporting.',
      ],
      riskScore: 5,
      clickbaitScore: 0,
      domainTrustScore: 50,
      contextRiskScore: 0,
      isFeatured: true,
      category: 'Public News',
      slug: 'water-wet-satire',
      flags: [],
    },
  ];

  for (const fc of factChecks) {
    const { flags, ...data } = fc;
    const created = await prisma.factCheck.create({
      data: {
        ...data,
        reviewedById: superAdmin.id,
      },
    });

    for (const flag of flags) {
      await prisma.flag.create({
        data: {
          ...flag,
          factCheckId: created.id,
        },
      });
    }
  }

  console.log('  ✓ Featured fact-checks created');

  // --- Submissions ---
  const submissions = [
    { claim: 'New cryptocurrency guaranteed 500% returns in 30 days', status: SubmissionStatus.PENDING, submitterName: 'anonymous', category: 'Technology' },
    { claim: 'Local water supply contaminated with industrial chemicals', status: SubmissionStatus.PENDING, submitterName: 'citizen_reporter', category: 'Health & Science' },
    { claim: 'Elections postponed indefinitely due to security concerns', status: SubmissionStatus.REVIEWING, submitterName: 'news_watcher', category: 'Politics' },
    { claim: 'Free visa program announced for all developing nations', status: SubmissionStatus.PENDING, submitterName: 'anonymous', category: 'Government' },
  ];

  for (const sub of submissions) {
    await prisma.submission.create({ data: sub });
  }

  console.log('  ✓ Submissions created');
  console.log('✅ Seeding complete!');
}

main()
  .catch((e) => {
    console.error('❌ Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
