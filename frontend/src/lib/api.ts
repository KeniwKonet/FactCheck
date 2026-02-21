// ============================================
// API Client — Frontend ↔ Backend integration
// ============================================

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '/api';

class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const url = `${API_BASE}${path}`;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  // Attach auth token if present
  if (typeof window !== 'undefined') {
    try {
      const token = localStorage.getItem('fc_admin_token');
      if (token) headers['Authorization'] = `Bearer ${token}`;
    } catch {}
  }

  const res = await fetch(url, { ...options, headers });

  if (!res.ok) {
    const body = await res.json().catch(() => ({ message: res.statusText }));
    throw new ApiError(body.message || 'Request failed', res.status);
  }

  return res.json();
}

// --- Verification API ---
export const verificationApi = {
  verify: (input: string, inputType: string, category?: string) =>
    request<FactCheckResult>('/verify', {
      method: 'POST',
      body: JSON.stringify({ input, inputType, category }),
    }),

  getById: (id: string) =>
    request<FactCheckResult>(`/verify/${id}`),

  getBySlug: (slug: string) =>
    request<FactCheckResult>(`/verify/slug/${slug}`),

  getFeatured: (limit = 10, verdict?: string) =>
    request<FactCheckResult[]>(`/verify/featured?limit=${limit}${verdict ? `&verdict=${verdict}` : ''}`),

  getRecent: (limit = 20, offset = 0) =>
    request<PaginatedResponse<FactCheckResult>>(`/verify/recent?limit=${limit}&offset=${offset}`),
};

// --- Submission API ---
export const submissionApi = {
  create: (data: SubmissionPayload) =>
    request<{ id: string; status: string; message: string }>('/submissions', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getStats: () =>
    request<SubmissionStats>('/submissions/stats'),
};

// --- Admin API ---
export const adminApi = {
  login: (email: string, password: string) =>
    request<{ token: string; user: AdminUser }>('/admin/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  getDashboard: () =>
    request<DashboardStats>('/admin/dashboard'),

  getSubmissions: (status?: string, limit = 50, offset = 0) =>
    request<PaginatedResponse<Submission>>(`/admin/submissions?status=${status || 'all'}&limit=${limit}&offset=${offset}`),

  updateSubmission: (id: string, status: string, reviewNotes?: string) =>
    request<Submission>(`/admin/submissions/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ status, reviewNotes }),
    }),

  updateVerdict: (id: string, data: VerdictUpdate) =>
    request<FactCheckResult>(`/admin/factchecks/${id}/verdict`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  toggleFeatured: (id: string) =>
    request<FactCheckResult>(`/admin/factchecks/${id}/featured`, { method: 'PATCH' }),

  getFlaggedDomains: (limit = 50) =>
    request<FlaggedDomain[]>(`/admin/domains/flagged?limit=${limit}`),

  getAuditLog: (limit = 100, offset = 0) =>
    request<AuditEntry[]>(`/admin/audit-log?limit=${limit}&offset=${offset}`),
};

// --- Analytics API ---
export const analyticsApi = {
  track: (event: string, factCheckId?: string, metadata?: any) =>
    request('/analytics/track', {
      method: 'POST',
      body: JSON.stringify({ event, factCheckId, metadata }),
    }).catch(() => {}), // Fire and forget

  getEvents: (days = 30) =>
    request<Record<string, number>>(`/analytics/events?days=${days}`),

  getDaily: (days = 30) =>
    request<DailyStats[]>(`/analytics/daily?days=${days}`),
};

// --- Types ---
export interface FactCheckResult {
  id: string;
  input: string;
  inputType: string;
  verdict: 'TRUE' | 'FALSE' | 'MISLEADING' | 'UNVERIFIED' | 'SATIRE';
  confidence: number;
  explanation: string[];
  flags: Array<{ type: string; description: string; severity: number }>;
  scores: {
    clickbait: number;
    domainTrust: number;
    contextRisk: number;
    aiConfidence: number | null;
    overallRisk: number;
  };
  domain: {
    hostname: string;
    trustScore: number;
    isKnownTrusted: boolean;
    isKnownFake: boolean;
    impersonates: string | null;
  } | null;
  aiSummary: string | null;
  slug: string | null;
  createdAt: string;
}

export interface SubmissionPayload {
  claim: string;
  sourceUrl?: string;
  category?: string;
  submitterEmail?: string;
  submitterName?: string;
  captchaToken?: string;
}

export interface SubmissionStats {
  total: number;
  pending: number;
  reviewing: number;
  approved: number;
  rejected: number;
}

export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: string;
}

export interface DashboardStats {
  totalChecks: number;
  totalSubmissions: number;
  pendingSubmissions: number;
  checksToday: number;
  verdictBreakdown: Record<string, number>;
  recentChecks: Array<{ id: string; input: string; verdict: string; confidence: number; createdAt: string }>;
}

export interface Submission {
  id: string;
  claim: string;
  sourceUrl?: string;
  category?: string;
  submitterName: string;
  status: string;
  reviewNotes?: string;
  createdAt: string;
}

export interface VerdictUpdate {
  verdict: string;
  confidence: number;
  explanation: string[];
  isFeatured?: boolean;
  category?: string;
}

export interface FlaggedDomain {
  id: string;
  hostname: string;
  trustScore: number;
  isKnownFake: boolean;
  impersonates?: string;
  flags: Array<{ type: string; description: string }>;
  _count: { factChecks: number };
}

export interface AuditEntry {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  oldValue: any;
  newValue: any;
  admin: { name: string; email: string };
  createdAt: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  limit: number;
  offset: number;
}

export interface DailyStats {
  date: string;
  total: number;
  byVerdict: Record<string, number>;
}
