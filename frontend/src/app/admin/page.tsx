'use client';

import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { motion } from 'framer-motion';
import Nav from '@/components/Nav';
import { adminApi, type DashboardStats, type Submission } from '@/lib/api';
import { loginSchema, type LoginFormData } from '@/lib/schemas';
import { useStore } from '@/lib/store';
import VerdictBadge from '@/components/VerdictBadge';

const STATUS_TABS = ['pending', 'reviewing', 'approved', 'rejected', 'all'];

export default function AdminPage() {
  const { adminUser, adminToken, setAdmin, logout, initAuth } = useStore();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [activeTab, setActiveTab] = useState('pending');
  const [loginError, setLoginError] = useState<string | null>(null);

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  });

  // Hydrate auth from localStorage on mount
  useEffect(() => {
    initAuth();
  }, [initAuth]);

  // Check auth on mount
  useEffect(() => {
    if (adminToken) {
      loadDashboard();
    }
  }, [adminToken]);

  useEffect(() => {
    if (adminToken) loadSubmissions(activeTab);
  }, [activeTab, adminToken]);

  const handleLogin = async (data: LoginFormData) => {
    setLoginError(null);
    try {
      const res = await adminApi.login(data.email, data.password);
      setAdmin(res.user, res.token);
    } catch (err: any) {
      setLoginError(err.message || 'Login failed');
    }
  };

  const loadDashboard = async () => {
    try {
      const data = await adminApi.getDashboard();
      setStats(data);
    } catch { logout(); }
  };

  const loadSubmissions = async (status: string) => {
    try {
      const res = await adminApi.getSubmissions(status);
      setSubmissions(res.data);
    } catch {}
  };

  const updateStatus = async (id: string, status: string) => {
    try {
      await adminApi.updateSubmission(id, status);
      loadSubmissions(activeTab);
      loadDashboard();
    } catch {}
  };

  // --- Login Screen ---
  if (!adminToken) {
    return (
      <>
        <Nav />
        <main className="flex-1 flex items-center justify-center px-6 py-20">
          <motion.div className="max-w-sm w-full text-center" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
            <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto mb-6 text-3xl">🔒</div>
            <h2 className="font-display text-3xl text-slate-900 mb-2">Admin access</h2>
            <p className="text-sm text-slate-500 mb-8">Enter credentials to access the reviewer dashboard.</p>

            <form onSubmit={handleSubmit(handleLogin)} className="flex flex-col gap-4">
              <input {...register('email')} type="email" placeholder="admin@factcheck.com" className="input-field text-center" />
              {errors.email && <p className="text-red-500 text-sm">{errors.email.message}</p>}
              <input {...register('password')} type="password" placeholder="Password" className="input-field text-center" />
              {errors.password && <p className="text-red-500 text-sm">{errors.password.message}</p>}
              {loginError && <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-2 text-red-700 text-sm">{loginError}</div>}
              <button type="submit" disabled={isSubmitting} className="btn-primary bg-slate-900 from-slate-900 to-slate-800 shadow-slate-900/20">
                {isSubmitting ? 'Signing in…' : 'Sign in'}
              </button>
            </form>
          </motion.div>
        </main>
      </>
    );
  }

  // --- Dashboard ---
  return (
    <>
      <Nav />
      <main className="flex-1 py-10 px-6">
        <div className="max-w-5xl mx-auto">
          <div className="flex justify-between items-start flex-wrap gap-4 mb-8">
            <div>
              <h1 className="font-display text-3xl text-slate-900">Reviewer dashboard</h1>
              <p className="text-sm text-slate-500 mt-1">Welcome back, {adminUser?.name || 'Admin'}</p>
            </div>
            <button onClick={logout} className="px-4 py-2 rounded-lg border border-slate-200 text-sm font-semibold text-slate-500 hover:bg-slate-50">
              Sign out
            </button>
          </div>

          {/* Stats */}
          {stats && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
              {[
                { label: 'Total checks', value: stats.totalChecks, color: 'text-blue-600' },
                { label: 'Pending review', value: stats.pendingSubmissions, color: 'text-amber-600' },
                { label: 'Today\'s checks', value: stats.checksToday, color: 'text-green-600' },
                { label: 'Total submissions', value: stats.totalSubmissions, color: 'text-slate-900' },
              ].map((s) => (
                <div key={s.label} className="card">
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">{s.label}</div>
                  <div className={`text-3xl font-extrabold ${s.color}`}>{s.value}</div>
                </div>
              ))}
            </div>
          )}

          {/* Verdict breakdown */}
          {stats?.verdictBreakdown && (
            <div className="card mb-8">
              <h3 className="text-sm font-bold text-slate-900 mb-4">Verdict breakdown</h3>
              <div className="flex gap-3 flex-wrap">
                {Object.entries(stats.verdictBreakdown).map(([verdict, count]) => (
                  <div key={verdict} className="flex items-center gap-2">
                    <VerdictBadge verdict={verdict as any} size="sm" />
                    <span className="text-sm font-bold text-slate-600">{count as number}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Recent checks */}
          {stats?.recentChecks && stats.recentChecks.length > 0 && (
            <div className="card mb-8">
              <h3 className="text-sm font-bold text-slate-900 mb-4">Recent checks</h3>
              <div className="divide-y divide-slate-100">
                {stats.recentChecks.map((fc) => (
                  <div key={fc.id} className="py-3 flex justify-between items-center gap-4">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-slate-900 truncate font-medium">{fc.input}</p>
                      <p className="text-xs text-slate-400">{new Date(fc.createdAt).toLocaleString()}</p>
                    </div>
                    <VerdictBadge verdict={fc.verdict as any} size="sm" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Submissions */}
          <div>
            <h3 className="text-sm font-bold text-slate-900 mb-4">Submissions</h3>
            <div className="flex gap-2 mb-4 flex-wrap">
              {STATUS_TABS.map((t) => (
                <button
                  key={t}
                  onClick={() => setActiveTab(t)}
                  className={`px-4 py-2 rounded-lg text-sm font-semibold transition capitalize ${
                    activeTab === t
                      ? 'bg-slate-900 text-white'
                      : 'border border-slate-200 text-slate-500 hover:bg-slate-50'
                  }`}
                >{t}</button>
              ))}
            </div>

            <div className="rounded-2xl border border-slate-200 overflow-hidden">
              {submissions.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-sm">No submissions in this category</div>
              ) : submissions.map((sub, i) => (
                <div key={sub.id} className={`flex items-center justify-between gap-4 px-6 py-4 bg-white flex-wrap ${i < submissions.length - 1 ? 'border-b border-slate-100' : ''}`}>
                  <div className="flex-1 min-w-[200px]">
                    <p className="text-sm font-semibold text-slate-900 leading-relaxed">"{sub.claim}"</p>
                    <div className="flex gap-3 mt-1 text-xs text-slate-400">
                      <span>By: {sub.submitterName}</span>
                      <span>{new Date(sub.createdAt).toLocaleDateString()}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold capitalize ${
                        sub.status === 'PENDING' ? 'bg-amber-100 text-amber-700' :
                        sub.status === 'APPROVED' ? 'bg-green-100 text-green-700' :
                        sub.status === 'REJECTED' ? 'bg-red-100 text-red-700' :
                        'bg-blue-100 text-blue-700'
                      }`}>{sub.status.toLowerCase()}</span>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => updateStatus(sub.id, 'APPROVED')} className="px-3 py-1.5 rounded-lg bg-green-100 text-green-800 text-xs font-bold hover:bg-green-200">Approve</button>
                    <button onClick={() => updateStatus(sub.id, 'REJECTED')} className="px-3 py-1.5 rounded-lg bg-red-100 text-red-800 text-xs font-bold hover:bg-red-200">Reject</button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
    </>
  );
}
