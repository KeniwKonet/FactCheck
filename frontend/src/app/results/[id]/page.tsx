'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import Nav from '@/components/Nav';
import Footer from '@/components/Footer';
import VerdictBadge from '@/components/VerdictBadge';
import ConfidenceMeter from '@/components/ConfidenceMeter';
import { verificationApi, analyticsApi, type FactCheckResult } from '@/lib/api';
import { useStore } from '@/lib/store';

const VERDICT_COLORS: Record<string, string> = {
  TRUE: '#16a34a', FALSE: '#dc2626', MISLEADING: '#d97706', UNVERIFIED: '#2563eb', SATIRE: '#7c3aed',
};
const VERDICT_ICONS: Record<string, string> = {
  TRUE: '✓', FALSE: '✗', MISLEADING: '⚠', UNVERIFIED: '?', SATIRE: '☺',
};

export default function ResultsPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { currentResult, setResult } = useStore();
  const [result, setLocalResult] = useState<FactCheckResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (currentResult?.id === id) {
      setLocalResult(currentResult);
      setLoading(false);
    } else if (id) {
      verificationApi.getById(id)
        .then((r) => { setLocalResult(r); setResult(r); })
        .catch(() => setLocalResult(null))
        .finally(() => setLoading(false));
    }
    if (id) analyticsApi.track('result.viewed', id);
  }, [id, currentResult, setResult]);

  if (loading) return (
    <div className="min-h-screen flex flex-col bg-white">
      <Nav />
      <main className="flex-1 flex items-center justify-center py-32">
        <div className="w-8 h-8 border-[3px] border-slate-200 border-t-blue-500 rounded-full animate-spin" />
      </main>
    </div>
  );

  if (!result) return (
    <div className="min-h-screen flex flex-col bg-white">
      <Nav />
      <main className="flex-1 py-20 text-center px-6">
        <p className="text-slate-400">Result not found. <button onClick={() => router.push('/check')} className="text-blue-600 underline">Verify a claim</button></p>
      </main>
      <Footer />
    </div>
  );

  const color = VERDICT_COLORS[result.verdict] || VERDICT_COLORS.UNVERIFIED;
  const icon = VERDICT_ICONS[result.verdict] || '?';
  const shareText = `FACTCHECK.COM verdict: ${result.verdict} (${result.confidence}%) — "${result.input.substring(0, 100)}"`;
  const shareUrl = typeof window !== 'undefined' ? window.location.href : `https://factcheck.com/results/${result.id}`;

  const handleShare = (platform: string) => {
    analyticsApi.track('result.shared', result.id, { platform });
    if (platform === 'whatsapp') window.open(`https://wa.me/?text=${encodeURIComponent(shareText + ' ' + shareUrl)}`);
    else if (platform === 'x') window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`);
    else { navigator.clipboard?.writeText(`${shareText}\n${shareUrl}`); setCopied(true); setTimeout(() => setCopied(false), 2000); }
  };

  return (
    <div className="min-h-screen flex flex-col bg-white">
      <Nav />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
        '@context': 'https://schema.org', '@type': 'ClaimReview', url: shareUrl,
        claimReviewed: result.input,
        author: { '@type': 'Organization', name: 'FACTCHECK.COM', url: 'https://factcheck.com' },
        reviewRating: { '@type': 'Rating', ratingValue: result.verdict === 'TRUE' ? 5 : result.verdict === 'FALSE' ? 1 : 3, bestRating: 5, worstRating: 1, alternateName: result.verdict },
        datePublished: result.createdAt, itemReviewed: { '@type': 'Claim', name: result.input.substring(0, 200) },
      }) }} />

      <main className="flex-1 py-12 px-6">
        <div className="max-w-2xl mx-auto">
          <button onClick={() => router.push('/check')} className="text-slate-500 text-sm mb-6 hover:text-blue-600 transition-colors">← Back to verify</button>

          <motion.div className="bg-white rounded-3xl border-2 p-8 md:p-10 shadow-lg" style={{ borderColor: `${color}30`, boxShadow: `0 8px 40px ${color}12` }} initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.4 }}>
            <div className="text-center mb-8">
              <div className="w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-5 text-4xl" style={{ backgroundColor: `${color}15`, color, border: `3px solid ${color}30` }}>{icon}</div>
              <VerdictBadge verdict={result.verdict} size="lg" />
            </div>

            <ConfidenceMeter confidence={result.confidence} color={color} />

            <div className="mt-7 p-5 rounded-2xl bg-slate-50 border border-slate-200">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">Claim analyzed</h3>
              <p className="text-base text-slate-900 italic leading-relaxed">&ldquo;{result.input}&rdquo;</p>
            </div>

            {result.aiSummary && (
              <div className="mt-6 p-5 rounded-2xl bg-blue-50 border border-blue-100">
                <h3 className="text-xs font-bold text-blue-400 uppercase tracking-widest mb-2">AI Analysis Summary</h3>
                <p className="text-sm text-blue-900 leading-relaxed">{result.aiSummary}</p>
              </div>
            )}

            <div className="mt-6">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3">Explanation</h3>
              {result.explanation.map((e, i) => (
                <div key={i} className="flex gap-2.5 mb-2 text-sm text-slate-700 leading-relaxed">
                  <span className="mt-0.5 flex-shrink-0" style={{ color }}>●</span>
                  <span>{e}</span>
                </div>
              ))}
            </div>

            {result.flags.length > 0 && (
              <div className="mt-6">
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3">Risk flags</h3>
                <div className="flex flex-col gap-2">
                  {result.flags.map((f, i) => (
                    <div key={i} className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">
                      <span>⚠️</span>
                      <span className="flex-1">{f.description}</span>
                      <span className="text-red-400 text-xs font-mono">sev:{f.severity}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {result.domain && (
              <div className="mt-6 p-5 rounded-2xl bg-slate-50 border border-slate-200">
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3">Domain analysis</h3>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div><span className="text-slate-400">Domain: </span><span className="font-mono font-semibold">{result.domain.hostname}</span></div>
                  <div><span className="text-slate-400">Trust: </span><span className="font-bold" style={{ color: result.domain.trustScore >= 60 ? '#16a34a' : '#dc2626' }}>{result.domain.trustScore}/100</span></div>
                  {result.domain.isKnownTrusted && <div className="col-span-2 text-green-700 font-semibold">✓ Recognized trusted source</div>}
                  {result.domain.isKnownFake && <div className="col-span-2 text-red-700 font-semibold">✗ Known fraudulent domain</div>}
                  {result.domain.impersonates && <div className="col-span-2 text-red-700">⚠ May impersonate: {result.domain.impersonates}</div>}
                </div>
              </div>
            )}

            <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { label: 'Clickbait', value: result.scores.clickbait, invert: false },
                { label: 'Domain Trust', value: result.scores.domainTrust, invert: true },
                { label: 'Context Risk', value: result.scores.contextRisk, invert: false },
                { label: 'Overall Risk', value: result.scores.overallRisk, invert: false },
              ].map((s) => (
                <div key={s.label} className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-center">
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">{s.label}</div>
                  <div className={`text-2xl font-extrabold ${s.invert ? (s.value >= 60 ? 'text-green-600' : s.value >= 30 ? 'text-amber-500' : 'text-red-500') : (s.value >= 60 ? 'text-red-500' : s.value >= 30 ? 'text-amber-500' : 'text-green-600')}`}>{s.value}</div>
                </div>
              ))}
            </div>

            <div className="mt-8">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3">Share this result</h3>
              <div className="flex gap-2 flex-wrap">
                <button onClick={() => handleShare('whatsapp')} className="px-5 py-2.5 rounded-xl bg-[#25D366] text-white font-semibold text-sm hover:opacity-90 transition-opacity">WhatsApp</button>
                <button onClick={() => handleShare('x')} className="px-5 py-2.5 rounded-xl bg-slate-900 text-white font-semibold text-sm hover:bg-slate-800 transition-colors">X (Twitter)</button>
                <button onClick={() => handleShare('copy')} className="px-5 py-2.5 rounded-xl bg-slate-100 text-slate-600 font-semibold text-sm hover:bg-slate-200 transition-colors">{copied ? '✓ Copied!' : 'Copy link'}</button>
              </div>
            </div>
          </motion.div>

          <p className="text-center text-xs text-slate-400 mt-6">⚖️ This is a heuristic-based verification aid, not legal or professional advice.</p>
        </div>
      </main>
      <Footer />
    </div>
  );
}
