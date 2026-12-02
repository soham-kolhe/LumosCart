export function normalizeApiBaseUrl(rawBaseUrl) {
  const trimmed = String(rawBaseUrl || 'http://localhost:5000/api')
    .trim()
    .replace(/\/+$/, '');

  if (!trimmed) {
    return 'http://localhost:5000/api';
  }

  return trimmed.endsWith('/api') ? trimmed : `${trimmed}/api`;
}

const API_BASE_URL = normalizeApiBaseUrl(import.meta.env?.VITE_API_URL);

export function buildUrl(path, baseUrl = API_BASE_URL) {
  const normalizedBase = normalizeApiBaseUrl(baseUrl);
  const normalizedPath = String(path || '')
    .trim()
    .replace(/^\/+/, '')
    .replace(/^api\/+/, '');

  return normalizedPath ? `${normalizedBase}/${normalizedPath}` : normalizedBase;
}

/**
 * Perform a JSON HTTP request against the LumosCart backend API.
 */
export async function apiRequest(path, { method = 'GET', body, token } = {}) {
  const headers = {};

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(buildUrl(path), {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || `Request failed with status ${response.status}`);
  }

  return data;
}
