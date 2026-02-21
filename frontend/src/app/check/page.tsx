'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { motion } from 'framer-motion';
import Nav from '@/components/Nav';
import Footer from '@/components/Footer';
import { verificationApi } from '@/lib/api';
import { verifySchema, type VerifyFormData } from '@/lib/schemas';
import { useStore } from '@/lib/store';

const EXAMPLES = [
  'COVID vaccine contains microchips that track your location',
  'Nigeria\'s GDP grew by 15% in Q3 2024',
  'Drinking warm lemon water cures cancer',
  'NASA confirms asteroid will hit Earth in 2025',
  'New government portal offers free laptops to students',
];

const INPUT_TYPES = [
  { key: 'HEADLINE' as const, label: 'Headline', icon: '📰', placeholder: 'Paste a news headline here…' },
  { key: 'CLAIM' as const, label: 'Claim', icon: '💬', placeholder: 'Type or paste a claim to verify…' },
  { key: 'URL' as const, label: 'URL', icon: '🔗', placeholder: 'https://example.com/article…' },
];

// Wrapper to satisfy Next.js Suspense requirement for useSearchParams
export default function CheckPage() {
  return (
    <Suspense fallback={<><Nav /><main className="flex-1 flex items-center justify-center py-32"><div className="w-8 h-8 border-[3px] border-slate-200 border-t-blue-500 rounded-full animate-spin" /></main></>}>
      <CheckPageInner />
    </Suspense>
  );
}

function CheckPageInner() {
  const router = useRouter();
  const params = useSearchParams();
  const { setResult, setLoading, isLoading, setError, error } = useStore();
  const [activeType, setActiveType] = useState(0);

  const { register, handleSubmit, setValue, watch, formState: { errors } } = useForm<VerifyFormData>({
    resolver: zodResolver(verifySchema),
    defaultValues: {
      input: params.get('q') || '',
      inputType: (params.get('type') as any) || 'HEADLINE',
    },
  });

  const inputValue = watch('input');

  useEffect(() => {
    const q = params.get('q');
    const t = params.get('type');
    if (q) setValue('input', q);
    if (t) {
      setValue('inputType', t as any);
      setActiveType(INPUT_TYPES.findIndex(i => i.key === t));
    }
  }, [params, setValue]);

  const onSubmit = async (data: VerifyFormData) => {
    setLoading(true);
    setError(null);
    try {
      const result = await verificationApi.verify(data.input, data.inputType, undefined);
      setResult(result);
      router.push(`/results/${result.id}`);
    } catch (err: any) {
      setError(err.message || 'Verification failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Nav />
      <main className="flex-1 py-16 px-6">
        <div className="max-w-2xl mx-auto">
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
            <h1 className="font-display text-4xl text-slate-900 mb-2">Verify a claim</h1>
            <p className="text-slate-500 mb-8">
              Paste any headline, claim, or URL for instant heuristic analysis.
            </p>

            <form onSubmit={handleSubmit(onSubmit)}>
              {/* Tabs */}
              <div className="flex gap-2 mb-4">
                {INPUT_TYPES.map((t, i) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => { setActiveType(i); setValue('inputType', t.key); }}
                    className={`flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all border-2 ${
                      activeType === i
                        ? 'border-blue-500 bg-blue-50 text-blue-600'
                        : 'border-slate-200 text-slate-500 hover:border-slate-300'
                    }`}
                  >
                    <span>{t.icon}</span>{t.label}
                  </button>
                ))}
              </div>

              <textarea
                {...register('input')}
                rows={4}
                placeholder={INPUT_TYPES[activeType].placeholder}
                className="input-field resize-y mb-1"
              />
              {errors.input && (
                <p className="text-red-500 text-sm mb-2">{errors.input.message}</p>
              )}

              {error && (
                <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 mb-4 text-red-700 text-sm">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={!inputValue?.trim() || isLoading}
                className="btn-primary w-full mt-4"
              >
                {isLoading ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Analyzing…
                  </span>
                ) : 'Verify Now →'}
              </button>
            </form>

            {/* Examples */}
            <div className="mt-10">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3">
                Example claims to try
              </h3>
              <div className="flex flex-col gap-2">
                {EXAMPLES.map((ex, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => { setValue('input', ex); setValue('inputType', 'CLAIM'); setActiveType(1); }}
                    className="text-left px-4 py-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-600 hover:border-blue-300 hover:bg-slate-50 transition"
                  >
                    "{ex}"
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        </div>
      </main>
      <Footer />
    </>
  );
}
