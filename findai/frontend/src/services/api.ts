import axios from 'axios';

const api = axios.create({
  baseURL: '',
  // 90s: a free-tier backend (Render) can take ~1 minute to wake from sleep.
  timeout: 90000,
});

// Attach the JWT to every request from this instance.
// (AuthContext registers its interceptor on the global axios only,
// which does NOT cover instances created via axios.create().)
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('findai_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// ── Missing Persons ──────────────────────────────────────────
export const missingApi = {
  list: (status?: string) => api.get('/api/missing', { params: { status } }),
  get: (id: string) => api.get(`/api/missing/${id}`),
  create: (formData: FormData) =>
    api.post('/api/missing', formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  update: (id: string, data: any) => api.put(`/api/missing/${id}`, data),
  delete: (id: string) => api.delete(`/api/missing/${id}`),
};

// ── Found Persons ────────────────────────────────────────────
export const foundApi = {
  list: () => api.get('/api/found'),
  get: (id: string) => api.get(`/api/found/${id}`),
  create: (formData: FormData) =>
    api.post('/api/found', formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
};

// ── Matches ──────────────────────────────────────────────────
export const matchApi = {
  list: (status?: string) => api.get('/api/matches', { params: { status } }),
  get: (id: string) => api.get(`/api/matches/${id}`),
  verify: (id: string, data: { verified_by: string; notes?: string }) =>
    api.post(`/api/matches/${id}/verify`, data),
  reject: (id: string, data: { verified_by: string; notes?: string }) =>
    api.post(`/api/matches/${id}/reject`, data),
};

// ── Cameras ──────────────────────────────────────────────────
export const cameraApi = {
  list: () => api.get('/api/cameras'),
  get: (id: string) => api.get(`/api/cameras/${id}`),
  create: (data: any) => api.post('/api/cameras', data),
  start: (id: string) => api.post(`/api/cameras/${id}/start`),
  stop: (id: string) => api.post(`/api/cameras/${id}/stop`),
};

// ── Alerts ───────────────────────────────────────────────────
export const alertApi = {
  list: (status?: string) => api.get('/api/alerts', { params: { status } }),
  get: (id: string) => api.get(`/api/alerts/${id}`),
  dismiss: (id: string) => api.post(`/api/alerts/${id}/dismiss`),
  verify: (id: string) => api.post(`/api/alerts/${id}/verify`),
  reject: (id: string) => api.post(`/api/alerts/${id}/reject`),
};

// ── Dashboard ────────────────────────────────────────────────
export const dashboardApi = {
  stats: () => api.get('/api/dashboard/stats'),
};

// ── AI ───────────────────────────────────────────────────────
export const aiApi = {
  caseSummary: (caseId: string, requestType: string = 'summary') =>
    api.post('/api/ai/case-summary', { case_id: caseId, request_type: requestType }),
};

// ── Notifications ────────────────────────────────────────────
export const notificationApi = {
  list: (unreadOnly?: boolean) => api.get('/api/notifications', { params: { unread_only: unreadOnly } }),
  markRead: (id: string) => api.post(`/api/notifications/${id}/read`),
  markAllRead: () => api.post('/api/notifications/read-all'),
};

// ── Public complaints (no account needed — CNIC + phone) ─────
export const publicApi = {
  fileMissing: (fd: FormData) => api.post('/api/public/missing', fd),
  fileFound: (fd: FormData) => api.post('/api/public/found', fd),
  track: (payload: { tracking_id?: string; cnic?: string; phone?: string }) =>
    api.post('/api/public/track', payload),
  suggestCitizen: (cnic: string) => api.get('/api/public/citizen-suggest', { params: { cnic } }),
  liveScan: (frame: string) => api.post('/api/public/live-scan', { frame }),
};

// ── Admin account requests & super admin approvals ───────────
export const adminRequestApi = {
  request: (data: { name: string; email: string; password: string; phone?: string; cnic?: string }) =>
    api.post('/api/auth/request-admin', data),
  pending: () => api.get('/api/auth/pending-admins'),
  approve: (id: string) => api.post(`/api/auth/pending-admins/${id}/approve`),
  reject: (id: string) => api.post(`/api/auth/pending-admins/${id}/reject`),
};

// ── Password reset (emailed OTP via Gmail SMTP) ────────────────
export const passwordResetApi = {
  request: (email: string) => api.post('/api/auth/forgot-password', { email }),
  verifyOtp: (email: string, otp: string) => api.post('/api/auth/verify-reset-otp', { email, otp }),
  reset: (reset_token: string, new_password: string) =>
    api.post('/api/auth/reset-password', { reset_token, new_password }),
};

// ── My Reports (user's own reports) ─────────────────────────
export const myReportsApi = {
  missing: () => api.get('/api/missing/my-reports'),
  found: () => api.get('/api/found/my-reports'),
};

// ── Admin Analytics ──────────────────────────────────────────
export const adminApi = {
  stats: () => api.get('/api/admin/stats'),
  statusDistribution: () => api.get('/api/admin/analytics/status-distribution'),
  timeline: (days = 14) => api.get(`/api/admin/analytics/timeline?days=${days}`),
  genderDistribution: () => api.get('/api/admin/analytics/gender-distribution'),
  cityDistribution: (limit = 10) => api.get(`/api/admin/analytics/city-distribution?limit=${limit}`),
  ageDistribution: () => api.get('/api/admin/analytics/age-distribution'),
  matchScores: () => api.get('/api/admin/analytics/match-scores'),
  users: () => api.get('/api/auth/users'),
  updateRole: (id: string, role: string) => api.put(`/api/auth/users/${id}/role`, { role }),
  toggleActive: (id: string) => api.put(`/api/auth/users/${id}/toggle-active`),
};

// ── Live Camera ──────────────────────────────────────────────
export const liveCameraApi = {
  detect: (frame: string) => api.post('/api/live-camera/detect', { frame }),
  history: (limit = 20) => api.get(`/api/live-camera/history?limit=${limit}`),
};

// ── Health ───────────────────────────────────────────────────
export const healthApi = {
  check: () => api.get('/api/health'),
};

export default api;
