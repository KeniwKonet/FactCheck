'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import Nav from '@/components/Nav';
import Footer from '@/components/Footer';
import VerdictBadge from '@/components/VerdictBadge';
import { verificationApi, type FactCheckResult } from '@/lib/api';

const CATEGORIES = [
  { name: 'Public News', icon: '📰', desc: 'Breaking stories & headlines' },
  { name: 'Advertisements', icon: '📢', desc: 'Product & service claims' },
  { name: 'Government', icon: '🏛', desc: 'Policy & program claims' },
  { name: 'Politics', icon: '🗳', desc: 'Political statements' },
  { name: 'Health & Science', icon: '🔬', desc: 'Medical & scientific claims' },
  { name: 'Technology', icon: '💻', desc: 'Tech news & product claims' },
];

const EXAMPLES = [
  'COVID vaccine contains microchips that track your location',
  'Nigeria\'s GDP grew by 15% in Q3 2024',
  'Drinking warm lemon water cures cancer',
];

const VERDICT_FILTERS = ['ALL', 'TRUE', 'FALSE', 'MISLEADING', 'UNVERIFIED', 'SATIRE'] as const;

export default function HomePage() {
  const router = useRouter();
  const [featured, setFeatured] = useState<FactCheckResult[]>([]);
  const [filter, setFilter] = useState<string>('ALL');
  const [activeTab, setActiveTab] = useState<string>('headline');

  useEffect(() => {
    verificationApi.getFeatured(12, filter === 'ALL' ? undefined : filter)
      .then(setFeatured)
      .catch(() => {});
  }, [filter]);

  return (
    <>
      <Nav />
      <main className="flex-1">
        {/* Hero */}
        <section className="bg-gradient-to-b from-slate-50 to-white pt-20 pb-16 px-6 text-center">
          <motion.div
            className="max-w-2xl mx-auto"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-blue-50 text-blue-600 font-semibold text-sm mb-6">
              <span className="w-2 h-2 rounded-full bg-blue-600" />
              Heuristic-powered verification
            </div>

            <h1 className="font-display text-4xl md:text-6xl text-slate-900 leading-tight mb-4">
              Fight misinformation.<br />
              <span className="text-blue-600">Verify before you share.</span>
            </h1>

            <p className="font-sans text-lg text-slate-500 leading-relaxed mb-10 max-w-lg mx-auto">
              Paste any headline, claim, or URL and get an instant verdict backed by heuristic analysis, domain intelligence, and AI-assisted reasoning.
            </p>

            {/* Input Card */}
            <div className="bg-white rounded-2xl border-2 border-slate-200 p-6 max-w-xl mx-auto shadow-lg shadow-black/5">
              {/* Tabs */}
              <div className="flex gap-2 mb-4">
                {[
                  { key: 'headline', label: 'Headline', icon: '📰' },
                  { key: 'claim', label: 'Claim', icon: '💬' },
                  { key: 'url', label: 'URL', icon: '🔗' },
                ].map((t) => (
                  <button
                    key={t.key}
                    onClick={() => setActiveTab(t.key)}
                    className={`flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all border-2 ${
                      activeTab === t.key
                        ? 'border-blue-500 bg-blue-50 text-blue-600'
                        : 'border-slate-200 text-slate-500 hover:border-slate-300'
                    }`}
                  >
                    <span>{t.icon}</span>{t.label}
                  </button>
                ))}
              </div>

              <div
                onClick={() => router.push('/check')}
                className="w-full px-5 py-4 rounded-xl border-2 border-slate-200 bg-slate-50 text-slate-400 text-left cursor-text mb-4 text-base"
              >
                Paste a headline, claim or URL…
              </div>

              <button
                onClick={() => router.push('/check')}
                className="btn-primary w-full text-center"
              >
                Verify Now →
              </button>
            </div>

            {/* Examples */}
            <div className="mt-6 flex flex-wrap gap-2 justify-center items-center">
              <span className="text-sm text-slate-400">Try:</span>
              {EXAMPLES.map((ex, i) => (
                <button
                  key={i}
                  onClick={() => router.push(`/check?q=${encodeURIComponent(ex)}&type=CLAIM`)}
                  className="px-3 py-1.5 rounded-full border border-slate-200 bg-white text-xs text-slate-500 hover:border-blue-300 hover:text-blue-600 transition truncate max-w-[200px]"
                >
                  {ex}
                </button>
              ))}
            </div>
          </motion.div>
        </section>

        {/* What We Check */}
        <section className="py-16 px-6 max-w-5xl mx-auto">
          <h2 className="font-display text-3xl text-center text-slate-900 mb-10">What we check</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            {CATEGORIES.map((cat) => (
              <motion.div
                key={cat.name}
                className="card text-center cursor-default"
                whileHover={{ y: -4, borderColor: '#2563eb' }}
              >
                <div className="text-2xl mb-2">{cat.icon}</div>
                <div className="font-bold text-sm text-slate-900">{cat.name}</div>
                <div className="text-xs text-slate-400 mt-1">{cat.desc}</div>
              </motion.div>
            ))}
          </div>
        </section>

        {/* Featured Fact-Checks */}
        <section className="py-12 px-6 max-w-5xl mx-auto">
          <h2 className="font-display text-3xl text-center text-slate-900 mb-2">Featured fact-checks</h2>
          <p className="text-center text-slate-400 text-sm mb-8">Recent claims verified by our platform</p>

          {/* Filters */}
          <div className="flex gap-2 justify-center flex-wrap mb-8">
            {VERDICT_FILTERS.map((v) => (
              <button
                key={v}
                onClick={() => setFilter(v)}
                className={`px-4 py-2 rounded-full text-sm font-semibold transition-all border ${
                  filter === v
                    ? v === 'ALL' ? 'bg-slate-900 text-white border-slate-900' : 'bg-blue-50 text-blue-600 border-blue-300'
                    : 'border-slate-200 text-slate-500 hover:border-slate-300'
                }`}
              >
                {v === 'ALL' ? 'All' : v.charAt(0) + v.slice(1).toLowerCase()}
              </button>
            ))}
          </div>

          {/* Cards */}
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {featured.map((fc, i) => (
              <motion.div
                key={fc.id}
                className="card cursor-pointer"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                onClick={() => router.push(`/results/${fc.id}`)}
              >
                <div className="flex justify-between items-start mb-3">
                  <VerdictBadge verdict={fc.verdict} size="sm" />
                  <span className="text-xs text-slate-400">
                    {new Date(fc.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <p className="font-semibold text-sm text-slate-900 leading-relaxed mb-2">
                  "{fc.input.length > 120 ? fc.input.substring(0, 120) + '…' : fc.input}"
                </p>
                <p className="text-xs text-slate-500 leading-relaxed">
                  {fc.explanation[0]}
                </p>
              </motion.div>
            ))}
          </div>

          {featured.length === 0 && (
            <p className="text-center text-slate-400 py-12">No featured fact-checks found.</p>
          )}
        </section>

        {/* Disclaimer */}
        <section className="py-8 px-6 bg-slate-50 border-t border-slate-200">
          <p className="max-w-2xl mx-auto text-center text-xs text-slate-400 leading-relaxed">
            ⚖️ <strong>Disclaimer:</strong> FACTCHECK.COM is a heuristic-based verification aid, not legal or professional advice.
            Verdicts are generated through algorithmic analysis and should be used as one input in your own assessment.
          </p>
        </section>
      </main>
      <Footer />
    </>
  );
}
