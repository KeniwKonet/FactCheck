'use client';

import { motion } from 'framer-motion';
import Nav from '@/components/Nav';
import Footer from '@/components/Footer';
import VerdictBadge from '@/components/VerdictBadge';

const METHODOLOGY = [
  { title: '1. Heuristic Analysis', content: 'Every claim is first processed through a deterministic rules engine that checks for clickbait patterns, emotional manipulation language, ALL CAPS usage, miracle claims, urgency signals, and conspiracy theory markers. This layer operates without AI and produces a measurable risk score.' },
  { title: '2. Domain Intelligence', content: 'When a URL is provided, we analyze the domain for trust signals: HTTPS status, known trusted source matching, suspicious TLD detection, impersonation pattern matching, and structural anomalies like excessive hyphens or numeric sequences.' },
  { title: '3. Context Analysis', content: 'Claims are scanned for temporal inconsistencies (old events presented as current), unverifiable attribution patterns, health misinformation markers, and conspiracy language. Satire detection is also performed at this stage.' },
  { title: '4. AI-Assisted Reasoning', content: 'AI does NOT decide truth alone. AI is used only to summarize claims, explain inconsistencies, assess plausibility, and generate human-readable explanations. The final verdict is a weighted composite of heuristic score, domain trust score, and AI confidence.' },
  { title: '5. Weighted Verdict System', content: 'final_risk = (heuristic_risk × 0.35) + (domain_distrust × 0.30) + (ai_implausibility × 0.35). Verdict thresholds: risk ≥65 → False, risk ≥40 → Misleading, risk <20 & domain_trust ≥80 → True, satire_detected → Satire, else → Unverified.' },
];

const VERDICTS_DESC: Record<string, string> = {
  TRUE: 'Claim is supported by credible evidence',
  FALSE: 'Claim is contradicted by credible evidence',
  MISLEADING: 'Claim contains partial truth but is deceptive in context',
  UNVERIFIED: 'Insufficient evidence to confirm or deny',
  SATIRE: 'Content is intended as humor or parody',
};

export default function AboutPage() {
  return (
    <>
      <Nav />
      <main className="flex-1 py-16 px-6">
        <div className="max-w-3xl mx-auto">
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
            <h1 className="font-display text-4xl md:text-5xl text-slate-900 mb-2">Our methodology</h1>
            <p className="text-lg text-slate-500 mb-12 leading-relaxed">
              Understanding how we verify claims — transparently and responsibly.
            </p>

            {METHODOLOGY.map((s, i) => (
              <motion.div
                key={i}
                className="mb-8 p-7 rounded-2xl bg-slate-50 border border-slate-200"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.08 }}
              >
                <h2 className="font-sans text-lg font-extrabold text-slate-900 mb-3">{s.title}</h2>
                <p className="text-sm text-slate-600 leading-relaxed">{s.content}</p>
              </motion.div>
            ))}

            {/* Verdict Legend */}
            <div className="mt-12 p-8 rounded-2xl border border-slate-200 bg-white">
              <h2 className="font-sans text-lg font-extrabold text-slate-900 mb-5">Verdict legend</h2>
              <div className="flex flex-col gap-3">
                {Object.entries(VERDICTS_DESC).map(([key, desc]) => (
                  <div key={key} className="flex items-center gap-4">
                    <VerdictBadge verdict={key as any} size="sm" />
                    <span className="text-sm text-slate-500">— {desc}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Disclaimer */}
            <div className="mt-12 p-7 rounded-2xl bg-amber-50 border border-amber-200">
              <h3 className="font-bold text-amber-900 mb-2">⚖️ Important disclaimer</h3>
              <p className="text-sm text-amber-800 leading-relaxed">
                FACTCHECK.COM is a heuristic-based verification aid, not legal or professional advice.
                Our platform uses algorithmic analysis combining rule-based heuristics, domain intelligence, and AI-assisted reasoning.
                No automated system can guarantee 100% accuracy. Always cross-reference with multiple trusted sources.
              </p>
            </div>
          </motion.div>
        </div>
      </main>
      <Footer />
    </>
  );
}
