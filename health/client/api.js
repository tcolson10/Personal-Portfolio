export class ApiError extends Error { constructor(m, status, code) { super(m); this.status = status; this.code = code; } }
export async function api(path, { method = 'GET', body } = {}) {
  let r;
  try { r = await fetch(`/api/health/${path}`, { method, credentials: 'same-origin', headers: method === 'GET' ? {} : { 'Content-Type': 'application/json', 'X-Trevs-Health': '1' }, body: method === 'GET' ? undefined : JSON.stringify(body || {}) }); } catch { throw new ApiError('You appear to be offline. Nothing was saved.', 0); }
  const data = await r.json().catch(() => ({}));
  if (r.status === 401) { window.location.assign('/health/signin'); throw new ApiError('Please sign in again.', 401); }
  if (!r.ok) throw new ApiError(data.error || 'Something went wrong. Please try again.', r.status, data.code);
  return data;
}
