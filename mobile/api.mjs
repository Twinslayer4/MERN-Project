const baseUrl = (process.env.EXPO_PUBLIC_API_URL ?? 'https://lamp.cop4331clampproject.com').trim().replace(/\/+$/, '');
export const hasApi = Boolean(baseUrl);
const invalidationListeners = new Set();

export function onSessionInvalidated(listener) {
  invalidationListeners.add(listener);
  return () => invalidationListeners.delete(listener);
}

export class ApiError extends Error {
  constructor(message, status = 0, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request(path, {
  body, token, method = body ? 'POST' : 'GET', upload, pdf = false, timeoutMs = upload ? 60000 : 12000,
} = {}) {
  if (!hasApi) throw new ApiError('Set EXPO_PUBLIC_API_URL to connect to your account.');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const headers = { Accept: pdf ? 'application/pdf' : 'application/json' };
    let payload;
    let send = fetch;
    if (upload) {
      const expo = await import('expo/fetch');
      send = expo.fetch;
      payload = new FormData();
      payload.append('originalName', upload.name);
      payload.append('resume', upload.file);
    } else if (body) {
      headers['Content-Type'] = 'application/json';
      payload = JSON.stringify(body);
    }
    if (token) headers.Authorization = `Bearer ${token}`;
    const response = await send(`${baseUrl}${path}`, {
      method,
      headers,
      body: payload,
      signal: controller.signal,
    });
    if (response.status === 204 && method === 'DELETE') return;
    if (pdf && response.ok && response.headers.get('content-type')?.toLowerCase().startsWith('application/pdf')) {
      return new Uint8Array(await response.arrayBuffer());
    }
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      if (response.status === 401 && token) invalidationListeners.forEach(listener => listener(token));
      const message = typeof data?.error === 'string' ? data.error : `The server returned ${response.status}.`;
      throw new ApiError(message, response.status, data?.code);
    }
    if (pdf) throw new ApiError('The server did not return a PDF.');
    if (!data || typeof data !== 'object') throw new ApiError('The server returned an unexpected response.');
    return data;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError('Could not reach Nextstep. Check the API address and your connection.');
  } finally {
    clearTimeout(timeout);
  }
}

export async function signIn(body) {
  const result = await request('/api/auth/login', { body });
  if (typeof result.token !== 'string' || !result.token || typeof result.user?._id !== 'string') {
    throw new ApiError('The server did not return a complete session.');
  }
  return { token: result.token, user: result.user };
}

export async function registerAccount(body) {
  const result = await request('/api/users', { body });
  if (typeof result.user?._id !== 'string') throw new ApiError('The server did not confirm account creation.');
  return { needsVerification: !result.token, delivery: result.delivery };
}

export function requestAccountEmail(mode, email) {
  if (mode === 'verify') {
    return request('/api/auth/resend-verification', { body: { email } });
  }
  return request('/api/auth/forgot-password', { body: { email, client: 'mobile' } });
}

export function verifyAccountEmail(token) {
  return request('/api/auth/verify-email', { body: { token } });
}

export function resetAccountPassword(token, password) {
  return request('/api/auth/reset-password', { body: { token, password } });
}

export function getProfile(userId, token) {
  return request(`/api/users/${encodeURIComponent(userId)}`, { token });
}

function resumesPath(userId) {
  return `/api/users/${encodeURIComponent(userId)}/resumes`;
}

export async function listResumes(userId, token) {
  const resumes = await request(resumesPath(userId), { token });
  if (!Array.isArray(resumes)) throw new ApiError('The server did not return your resume list.');
  return resumes;
}

export async function uploadResume(userId, token, name, file) {
  const resume = await request(resumesPath(userId), { token, method: 'POST', upload: { name, file } });
  if (typeof resume?._id !== 'string') throw new ApiError('The server did not confirm the upload.');
  return resume;
}

export function deleteResume(resumeId, token) {
  return request(`/api/resumes/${encodeURIComponent(resumeId)}`, { token, method: 'DELETE' });
}

export function downloadResume(resumeId, token) {
  return request(`/api/resumes/${encodeURIComponent(resumeId)}/file`, { token, pdf: true, timeoutMs: 60000 });
}

function applicationsPath(userId) {
  return `/api/users/${encodeURIComponent(userId)}/applications`;
}

function normalizeApplication(application) {
  const jobDescription = typeof application.jobDescription === 'string' ? application.jobDescription.trim() : '';
  return {
    _id: application._id,
    jobTitle: typeof application.jobTitle === 'string' && application.jobTitle.trim()
      ? application.jobTitle.trim()
      : 'Untitled application',
    company: typeof application.company === 'string' ? application.company : '',
    status: typeof application.status === 'string' ? application.status.trim().toLowerCase() : '',
    jobDescription,
    notes: typeof application.notes === 'string' ? application.notes : '',
    location: typeof application.location === 'string' ? application.location : '',
    jobUrl: typeof application.jobUrl === 'string' ? application.jobUrl : '',
    dateApplied: typeof application.dateApplied === 'string' ? application.dateApplied : '',
  };
}

export async function listApplications(userId, token) {
  const applications = await request(applicationsPath(userId), { token });
  if (!Array.isArray(applications) || applications.some(application => typeof application?._id !== 'string')) {
    throw new ApiError('The server did not return your saved applications.');
  }

  return applications.map(normalizeApplication);
}

export async function createApplication(userId, token, body) {
  const application = await request(applicationsPath(userId), { token, body });
  if (typeof application._id !== 'string') throw new ApiError('The server did not confirm the application.');
  return normalizeApplication(application);
}

export async function getApplication(id, token) {
  const application = await request(`/api/applications/${encodeURIComponent(id)}`, { token });
  if (application._id !== id) throw new ApiError('The server did not return the application.');
  return normalizeApplication(application);
}

export async function updateApplication(id, token, body) {
  const application = await request(`/api/applications/${encodeURIComponent(id)}`, { method: 'PATCH', token, body });
  if (application._id !== id) throw new ApiError('The server did not confirm the application update.');
  return normalizeApplication(application);
}

export function deleteApplication(id, token) {
  return request(`/api/applications/${encodeURIComponent(id)}`, { method: 'DELETE', token });
}

export function importJob(url, token) {
  return request('/api/lookup/job', { token, body: { url }, timeoutMs: 45000 });
}

export function getCompanyInsights(name, token) {
  return request(`/api/lookup/company?name=${encodeURIComponent(name)}`, { token });
}

function interviewsPath(userId) {
  return `/api/users/${encodeURIComponent(userId)}/interviews`;
}

function normalizeInterview(value) {
  const startsAt = `${value?.date}T${value?.time}:00`;
  if (typeof value?._id !== 'string' || !['company', 'role', 'type'].every(key => typeof value[key] === 'string')
    || !Number.isFinite(Date.parse(startsAt))) {
    throw new ApiError('The server returned an invalid interview.');
  }
  return { ...value, startsAt };
}

export async function listInterviews(userId, token) {
  const interviews = await request(interviewsPath(userId), { token });
  if (!Array.isArray(interviews)) {
    throw new ApiError('The server did not return your interviews.');
  }
  return interviews.map(normalizeInterview);
}

export async function saveInterview(userId, token, body, interviewId) {
  const path = interviewId ? `/api/interviews/${encodeURIComponent(interviewId)}` : interviewsPath(userId);
  const interview = await request(path, {
    token, body, method: interviewId ? 'PATCH' : 'POST',
  });
  return normalizeInterview(interview);
}

export function deleteInterview(interviewId, token) {
  return request(`/api/interviews/${encodeURIComponent(interviewId)}`, { token, method: 'DELETE' });
}

export async function loadAlerts(token) {
  const [notifications, alerts, { matchedJobs }] = await Promise.all([
    request('/api/alerts', { token }), request('/api/alerts/jobs', { token }), request('/api/job-matching', { token }),
  ]);
  return { notifications, alerts, matchedJobs };
}

export function createJobAlert(token, body) {
  return request('/api/alerts/jobs', { token, body });
}

export function deleteJobAlert(token, id) {
  return request(`/api/alerts/jobs/${encodeURIComponent(id)}`, { token, method: 'DELETE' });
}

export function markAlertRead(token, id) {
  return request(`/api/alerts/${encodeURIComponent(id)}/read`, { token, method: 'PATCH' });
}

export function searchJobMatches(token) {
  return request('/api/job-matching/search', { token, timeoutMs: 60000 });
}

export function deleteMatchedJob(token, id) {
  return request(`/api/job-matching/${encodeURIComponent(id)}`, { token, method: 'DELETE' });
}

export function listAdminUsers(token, { page, search }) {
  return request(`/api/admin/users?page=${page}&limit=20&search=${encodeURIComponent(search)}`, { token });
}

export function getAdminUser(token, id) {
  return request(`/api/admin/users/${encodeURIComponent(id)}`, { token });
}

export function setAdminUserRole(token, id, role) {
  return request(`/api/admin/users/${encodeURIComponent(id)}/role`, { token, method: 'PATCH', body: { role } });
}

export function deleteAdminUser(token, id) {
  return request(`/api/admin/users/${encodeURIComponent(id)}`, { token, method: 'DELETE' });
}

export async function getRecommendations(token, resumeId, applicationId) {
  const path = `/api/recommendations/${encodeURIComponent(resumeId)}?applicationId=${encodeURIComponent(applicationId)}`;
  try {
    const { recommendations } = await request(path, { token });
    return recommendations;
  } catch (error) {
    if (error.status === 404) return null;
    throw error;
  }
}

export async function generateRecommendations(token, resumeId, applicationId) {
  const { recommendations } = await request('/api/recommendations/analyze', {
    token, body: { resumeId, applicationId }, timeoutMs: 120000,
  });
  return recommendations;
}
