import type { FactCheckResult } from './api';

/**
 * Generate Schema.org ClaimReview structured data
 * @see https://schema.org/ClaimReview
 */
export function generateClaimReviewSchema(result: FactCheckResult) {
  const ratingMap: Record<string, number> = {
    TRUE: 5, FALSE: 1, MISLEADING: 2, UNVERIFIED: 3, SATIRE: 3,
  };

  return {
    '@context': 'https://schema.org',
    '@type': 'ClaimReview',
    url: `https://factcheck.com/results/${result.slug || result.id}`,
    claimReviewed: result.input,
    author: {
      '@type': 'Organization',
      name: 'FACTCHECK.COM',
      url: 'https://factcheck.com',
    },
    reviewRating: {
      '@type': 'Rating',
      ratingValue: ratingMap[result.verdict] ?? 3,
      bestRating: 5,
      worstRating: 1,
      alternateName: result.verdict,
    },
    datePublished: result.createdAt,
    itemReviewed: {
      '@type': 'Claim',
      name: result.input.substring(0, 200),
    },
  };
}

/**
 * Generate Open Graph metadata
 */
export function generateOGMeta(result: FactCheckResult) {
  return {
    title: `Fact Check: ${result.input.substring(0, 60)} — ${result.verdict}`,
    description: result.explanation[0] || `Verdict: ${result.verdict} (${result.confidence}% confidence)`,
    url: `https://factcheck.com/results/${result.slug || result.id}`,
  };
}
