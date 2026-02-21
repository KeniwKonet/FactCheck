'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { motion } from 'framer-motion';
import Nav from '@/components/Nav';
import Footer from '@/components/Footer';
import { submissionApi } from '@/lib/api';
import { submitSchema, type SubmitFormData } from '@/lib/schemas';

const CATEGORIES = ['Public News', 'Advertisements', 'Government', 'Politics', 'Health & Science', 'Technology'];

export default function SubmitPage() {
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const { register, handleSubmit, formState: { errors, isSubmitting }, reset } = useForm<SubmitFormData>({
    resolver: zodResolver(submitSchema),
  });

  const onSubmit = async (data: SubmitFormData) => {
    setSubmitError(null);
    try {
      await submissionApi.create({
        claim: data.claim,
        sourceUrl: data.sourceUrl || undefined,
        category: data.category || undefined,
        submitterEmail: data.submitterEmail || undefined,
        submitterName: data.submitterName || undefined,
      });
      setSubmitted(true);
    } catch (err: any) {
      setSubmitError(err.message || 'Submission failed. Please try again.');
    }
  };

  if (submitted) return (
    <>
      <Nav />
      <main className="flex-1 py-20 px-6">
        <motion.div className="max-w-md mx-auto text-center" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}>
          <div className="w-20 h-20 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-6 text-4xl text-green-600">✓</div>
          <h2 className="font-display text-3xl text-slate-900 mb-3">Claim submitted</h2>
          <p className="text-slate-500 leading-relaxed mb-8">
            Thank you for contributing to the fight against misinformation. Our team will review your submission and publish results if verified.
          </p>
          <button onClick={() => { setSubmitted(false); reset(); }} className="btn-primary">Submit another claim</button>
        </motion.div>
      </main>
      <Footer />
    </>
  );

  return (
    <>
      <Nav />
      <main className="flex-1 py-16 px-6">
        <div className="max-w-xl mx-auto">
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
            <h1 className="font-display text-4xl text-slate-900 mb-2">Submit a claim</h1>
            <p className="text-slate-500 mb-10 leading-relaxed">
              Seen something suspicious? Submit it for manual review by our fact-checking team.
            </p>

            <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">Claim or headline *</label>
                <textarea {...register('claim')} rows={4} placeholder="Describe the claim or paste the headline…" className="input-field resize-y" />
                {errors.claim && <p className="text-red-500 text-sm mt-1">{errors.claim.message}</p>}
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">Source URL (optional)</label>
                <input {...register('sourceUrl')} placeholder="https://…" className="input-field" />
                {errors.sourceUrl && <p className="text-red-500 text-sm mt-1">{errors.sourceUrl.message}</p>}
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">Category</label>
                <select {...register('category')} className="input-field cursor-pointer">
                  <option value="">Select a category…</option>
                  {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">Your email (optional)</label>
                <input {...register('submitterEmail')} type="email" placeholder="email@example.com" className="input-field" />
                {errors.submitterEmail && <p className="text-red-500 text-sm mt-1">{errors.submitterEmail.message}</p>}
              </div>

              {/* CAPTCHA placeholder */}
              <div className="flex items-center gap-3 px-5 py-4 rounded-xl bg-slate-50 border border-slate-200">
                <div className="w-6 h-6 rounded border-2 border-slate-300 bg-white flex items-center justify-center">
                  <span className="text-green-600 font-bold text-sm">✓</span>
                </div>
                <span className="text-sm text-slate-500">I'm not a robot</span>
                <span className="ml-auto text-[10px] text-slate-400">reCAPTCHA</span>
              </div>

              {submitError && (
                <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-red-700 text-sm">{submitError}</div>
              )}

              <button type="submit" disabled={isSubmitting} className="btn-primary">
                {isSubmitting ? 'Submitting…' : 'Submit for review'}
              </button>
            </form>
          </motion.div>
        </div>
      </main>
      <Footer />
    </>
  );
}
