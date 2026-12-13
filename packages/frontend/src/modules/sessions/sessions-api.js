// Calls to the sessions API (/api/sessions). Errors are thrown with the server's message (Albanian).
import { apiFetch } from '../../common/auth.js';

async function request(method, path) {
  let response;
  try {
    response = await apiFetch(`/api/sessions${path}`, { method });
  } catch {
    throw new Error('Nuk ka lidhje me serverin.');
  }
  if (response.status === 204) return null;
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(body.error ?? 'Kërkesa dështoi.');
    error.status = response.status; // e.g. 409 = the session is no longer open
    throw error;
  }
  return body;
}

/**
 * @param {string} date YYYY-MM-DD
 * @returns {Promise<Array<{id: string, courseCode: string, courseName: string, startTime: string, endTime: string, room: string, status: string}>>}
 */
export function getMySessions(date) {
  return request('GET', `/mine?date=${encodeURIComponent(date)}`);
}

export function openSession(sessionId) {
  return request('POST', `/${encodeURIComponent(sessionId)}/open`);
}

export function closeSession(sessionId) {
  return request('POST', `/${encodeURIComponent(sessionId)}/close`);
}

/**
 * The current QR token of an OPEN session (the server rotates it every 30 s).
 * @returns {Promise<{value: string, expiresAt: string}>}
 */
export function getCurrentQr(sessionId) {
  return request('GET', `/${encodeURIComponent(sessionId)}/qr`);
}
